/**
 * Competition manager: entries, draw, groups, knockout bracket, schedule and results.
 * Pure functions over a Tournament value; the UI stores the value and calls these.
 */
import { addDays, addMinutes, atLocal, venueById, type Reservation } from "./data";
import { WIN_POINTS } from "./features";
import { assignCourt, courtPrice, matchWinner, validateSet, type SetScore } from "./rules";

export type Format = "league" | "knockout" | "groups";
/** Teams register as a pair, or players register alone and are paired at the draw. */
export type EntryMode = "team" | "individual";
/** Best of three sets, or a single set for short events. */
export type SetsFormat = "best3" | "one";
export type TournamentStatus = "registration" | "running" | "finished";

export interface EntrantPlayer {
  playerId?: string;
  name: string;
  /** Hundredths; null for a guest without a rating. */
  rating: number | null;
}

export interface Entry {
  id: string;
  players: EntrantPlayer[];
  /** Entry fee paid through the app. */
  paid: boolean;
}

export interface Team {
  id: string;
  players: EntrantPlayer[];
  seed: number;
}

export type Source =
  | { kind: "seed"; seed: number }
  | { kind: "group"; group: number; place: number }
  | { kind: "winner"; match: string }
  | { kind: "loser"; match: string };

export type Stage = "league" | "group" | "ko";

export interface TMatch {
  id: string;
  stage: Stage;
  group?: number;
  /** League/group: the round. Knockout: rounds left until the final (0 = final). */
  round: number;
  third?: boolean;
  a: string | null;
  b: string | null;
  srcA?: Source;
  srcB?: Source;
  sets?: SetScore[];
  walkover?: "a" | "b";
  start?: string;
  courtId?: string;
}

export interface Tournament {
  id: string;
  name: string;
  organiser: { role: "player" | "coach"; id: string };
  venueId: string;
  format: Format;
  entryMode: EntryMode;
  setsFormat: SetsFormat;
  groupCount: number;
  advancePerGroup: number;
  thirdPlace: boolean;
  ratingMin: number | null;
  ratingMax: number | null;
  maxEntries: number;
  /** Per entry (a pair in team mode, a player in individual mode), whole rupiah. */
  entryFee: number;
  startDate: string;
  startHour: number;
  minutes: number;
  courtsToUse: number;
  status: TournamentStatus;
  entries: Entry[];
  teams: Team[];
  matches: TMatch[];
}

export const BYE = "BYE";

/* ---------- Teams and seeding ---------- */

export function averageRating(players: EntrantPlayer[]): number | null {
  const rated = players.map((p) => p.rating).filter((r): r is number => r !== null);
  return rated.length ? Math.round(rated.reduce((s, r) => s + r, 0) / rated.length) : null;
}

/** Strongest first; guests without a rating go last, in entry order. */
function byRating<T extends { players: EntrantPlayer[] }>(list: T[]): T[] {
  return list
    .map((x, i) => ({ x, i, r: averageRating(x.players) }))
    .sort((p, q) => (q.r ?? -1) - (p.r ?? -1) || p.i - q.i)
    .map((p) => p.x);
}

/** Individual mode: strongest with weakest, second with second-weakest, so pairs come out even. */
export function pairIndividuals(entries: Entry[]): EntrantPlayer[][] {
  const sorted = byRating(entries).map((e) => e.players[0]);
  const pairs: EntrantPlayer[][] = [];
  for (let i = 0; i < sorted.length / 2; i++) pairs.push([sorted[i], sorted[sorted.length - 1 - i]]);
  return pairs;
}

export function makeTeams(t: Pick<Tournament, "entryMode" | "entries">): Team[] {
  const groups = t.entryMode === "team" ? t.entries.map((e) => e.players) : pairIndividuals(t.entries);
  return byRating(groups.map((players) => ({ players }))).map((g, i) => ({ id: `tm${i + 1}`, players: g.players, seed: i + 1 }));
}

/** Snake seeding: A B C D D C B A … so each group gets an even spread of seeds. */
export function snakeGroups<T>(seeded: T[], groupCount: number): T[][] {
  const groups: T[][] = Array.from({ length: groupCount }, () => []);
  seeded.forEach((item, i) => {
    const lap = Math.floor(i / groupCount);
    const pos = i % groupCount;
    groups[lap % 2 === 0 ? pos : groupCount - 1 - pos].push(item);
  });
  return groups;
}

/** Circle method: every team meets every other once; with an odd count one team rests each round. */
export function roundRobin(ids: string[]): Array<Array<[string, string]>> {
  const list = ids.length % 2 ? [...ids, BYE] : [...ids];
  const n = list.length;
  const rounds: Array<Array<[string, string]>> = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== BYE && b !== BYE) pairs.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

/** Standard bracket order, so seeds 1 and 2 can only meet in the final: 8 → 1 8 4 5 2 7 3 6. */
export function bracketOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Knockout from a list of sources in seed order; missing seeds are byes. */
export function buildKnockout(sources: Source[], thirdPlace: boolean): TMatch[] {
  const size = nextPowerOfTwo(Math.max(2, sources.length));
  const rounds = Math.log2(size);
  const order = bracketOrder(size);
  const matches: TMatch[] = [];
  let prev: string[] = [];
  for (let r = rounds - 1; r >= 0; r--) {
    const ids: string[] = [];
    const count = 2 ** r;
    for (let i = 0; i < count; i++) {
      const id = `ko${r}-${i + 1}`;
      ids.push(id);
      const m: TMatch = { id, stage: "ko", round: r, a: null, b: null };
      if (prev.length === 0) {
        const sa = order[i * 2];
        const sb = order[i * 2 + 1];
        m.srcA = sa <= sources.length ? sources[sa - 1] : { kind: "seed", seed: 0 };
        m.srcB = sb <= sources.length ? sources[sb - 1] : { kind: "seed", seed: 0 };
      } else {
        m.srcA = { kind: "winner", match: prev[i * 2] };
        m.srcB = { kind: "winner", match: prev[i * 2 + 1] };
      }
      matches.push(m);
    }
    prev = ids;
  }
  if (thirdPlace && rounds >= 2) {
    matches.push({
      id: "ko0-3rd",
      stage: "ko",
      round: 0,
      third: true,
      a: null,
      b: null,
      srcA: { kind: "loser", match: "ko1-1" },
      srcB: { kind: "loser", match: "ko1-2" },
    });
  }
  return matches;
}

export type DrawError = "too_few" | "odd_players" | "groups_too_small" | "too_many";

export function minEntries(t: Pick<Tournament, "format" | "groupCount" | "entryMode">): number {
  const teams = t.format === "groups" ? t.groupCount * 3 : t.format === "league" ? 3 : 4;
  return t.entryMode === "individual" ? teams * 2 : teams;
}

export function canDraw(t: Tournament): DrawError | null {
  if (t.entries.length > t.maxEntries) return "too_many";
  if (t.entryMode === "individual" && t.entries.length % 2) return "odd_players";
  if (t.entries.length < minEntries(t)) return t.format === "groups" ? "groups_too_small" : "too_few";
  return null;
}

/** Closes registration: builds teams, groups or bracket, and every match without times yet. */
export function draw(t: Tournament): Pick<Tournament, "teams" | "matches"> {
  const teams = makeTeams(t);
  const ids = teams.map((x) => x.id);
  const matches: TMatch[] = [];
  if (t.format === "league") {
    roundRobin(ids).forEach((pairs, r) =>
      pairs.forEach(([a, b], i) => matches.push({ id: `l${r + 1}-${i + 1}`, stage: "league", round: r + 1, a, b })),
    );
  } else if (t.format === "groups") {
    snakeGroups(ids, t.groupCount).forEach((g, gi) =>
      roundRobin(g).forEach((pairs, r) =>
        pairs.forEach(([a, b], i) =>
          matches.push({ id: `g${gi + 1}-${r + 1}-${i + 1}`, stage: "group", group: gi, round: r + 1, a, b }),
        ),
      ),
    );
    const sources: Source[] = [];
    for (let place = 1; place <= t.advancePerGroup; place++)
      for (let g = 0; g < t.groupCount; g++) sources.push({ kind: "group", group: g, place });
    matches.push(...buildKnockout(sources, t.thirdPlace));
  } else {
    matches.push(...buildKnockout(ids.map((_, i) => ({ kind: "seed", seed: i + 1 })), t.thirdPlace));
  }
  return { teams, matches };
}

/* ---------- Results ---------- */

export type ScoreError = "incomplete" | "not_finished" | "needs_tiebreak" | "invalid_tiebreak" | "too_many_games" | "no_winner" | "extra_set";

/** Checks every set and that the sets produce exactly one winner for the format. */
export function validateScore(sets: SetScore[], format: SetsFormat): ScoreError | null {
  if (sets.length === 0) return "incomplete";
  for (const s of sets) {
    const e = validateSet(s);
    if (e) return e;
  }
  if (format === "one") return sets.length === 1 ? null : "extra_set";
  const w = matchWinner(sets);
  if (!w) return "no_winner";
  // A best-of-3 ends as soon as one side has two sets.
  const decidedAfter = matchWinner(sets.slice(0, 2)) ? 2 : 3;
  return sets.length === decidedAfter ? null : "extra_set";
}

export function winnerOf(m: TMatch, format: SetsFormat): "a" | "b" | null {
  if (m.walkover) return m.walkover;
  if (!m.sets?.length) return null;
  if (format === "one") return m.sets[0].a > m.sets[0].b ? "a" : "b";
  return matchWinner(m.sets);
}

export interface TableRow {
  teamId: string;
  played: number;
  won: number;
  lost: number;
  setDiff: number;
  gameDiff: number;
  points: number;
}

/** Group and league table: points, then set difference, then game difference, then head-to-head, then seed. */
export function table(teamIds: string[], matches: TMatch[], format: SetsFormat, teams: Team[]): TableRow[] {
  const rows = new Map(teamIds.map((id) => [id, { teamId: id, played: 0, won: 0, lost: 0, setDiff: 0, gameDiff: 0, points: 0 }]));
  for (const m of matches) {
    const w = winnerOf(m, format);
    if (!w || !m.a || !m.b) continue;
    const a = rows.get(m.a);
    const b = rows.get(m.b);
    if (!a || !b) continue;
    a.played++;
    b.played++;
    for (const s of m.sets ?? []) {
      const d = s.a > s.b ? 1 : -1;
      a.setDiff += d;
      b.setDiff -= d;
      a.gameDiff += s.a - s.b;
      b.gameDiff += s.b - s.a;
    }
    const [win, lose] = w === "a" ? [a, b] : [b, a];
    win.won++;
    win.points += WIN_POINTS;
    lose.lost++;
  }
  const seedOf = (id: string) => teams.find((x) => x.id === id)?.seed ?? 99;
  const headToHead = (x: string, y: string) => {
    const m = matches.find((mm) => (mm.a === x && mm.b === y) || (mm.a === y && mm.b === x));
    const w = m ? winnerOf(m, format) : null;
    if (!m || !w) return 0;
    const winnerId = w === "a" ? m.a : m.b;
    return winnerId === x ? -1 : 1;
  };
  return [...rows.values()].sort(
    (x, y) =>
      y.points - x.points ||
      y.setDiff - x.setDiff ||
      y.gameDiff - x.gameDiff ||
      headToHead(x.teamId, y.teamId) ||
      seedOf(x.teamId) - seedOf(y.teamId),
  );
}

export function groupTeamIds(t: Tournament, group: number): string[] {
  const ids = new Set<string>();
  for (const m of t.matches) if (m.stage === "group" && m.group === group) [m.a, m.b].forEach((x) => x && ids.add(x));
  return t.teams.filter((x) => ids.has(x.id)).map((x) => x.id);
}

/**
 * Fills every knockout slot that can be known now: group places once a group is complete,
 * winners and losers of decided matches, and byes, which advance the other side.
 */
export function resolve(t: Tournament): TMatch[] {
  const out = t.matches.map((m) => ({ ...m }));
  const byId = new Map(out.map((m) => [m.id, m]));
  const groupDone = (g: number) => out.filter((m) => m.stage === "group" && m.group === g).every((m) => winnerOf(m, t.setsFormat));
  const side = (src: Source | undefined): string | null => {
    if (!src) return null;
    if (src.kind === "seed") return src.seed === 0 ? BYE : (t.teams.find((x) => x.seed === src.seed)?.id ?? BYE);
    if (src.kind === "group") {
      if (!groupDone(src.group)) return null;
      const rows = table(groupTeamIds(t, src.group), out.filter((m) => m.stage === "group" && m.group === src.group), t.setsFormat, t.teams);
      return rows[src.place - 1]?.teamId ?? BYE;
    }
    const m = byId.get(src.match);
    if (!m || !m.a || !m.b) return null;
    if (m.a === BYE || m.b === BYE) {
      const real = m.a === BYE ? m.b : m.a;
      return src.kind === "winner" ? real : BYE;
    }
    const w = winnerOf(m, t.setsFormat);
    if (!w) return null;
    const winId = w === "a" ? m.a : m.b;
    const loseId = w === "a" ? m.b : m.a;
    return src.kind === "winner" ? winId : loseId;
  };
  // Earlier rounds first (higher round number), the third-place match after the semis.
  const ko = out.filter((m) => m.stage === "ko").sort((x, y) => y.round - x.round || Number(Boolean(x.third)) - Number(Boolean(y.third)));
  for (const m of ko) {
    m.a = side(m.srcA);
    m.b = side(m.srcB);
  }
  return out;
}

export function isBye(m: TMatch): boolean {
  return m.a === BYE || m.b === BYE;
}

/** A match that is played: both sides known, neither a bye. */
export function isPlayable(m: TMatch): boolean {
  return Boolean(m.a && m.b) && !isBye(m);
}

export function champion(t: Tournament): string | null {
  const resolved = resolve(t);
  if (t.format === "league") {
    const all = resolved.filter((m) => m.stage === "league");
    if (!all.every((m) => winnerOf(m, t.setsFormat))) return null;
    return table(t.teams.map((x) => x.id), all, t.setsFormat, t.teams)[0]?.teamId ?? null;
  }
  const final = resolved.find((m) => m.stage === "ko" && m.round === 0 && !m.third);
  if (!final) return null;
  if (isBye(final)) return final.a === BYE ? final.b : final.a;
  const w = final && winnerOf(final, t.setsFormat);
  return w ? (w === "a" ? final.a : final.b) : null;
}

export function isFinished(t: Tournament): boolean {
  if (!champion(t)) return false;
  const third = resolve(t).find((m) => m.third);
  return !third || !isPlayable(third) || Boolean(winnerOf(third, t.setsFormat));
}

/* ---------- Schedule ---------- */

/** Which earlier matches must be over before this one can start. */
function prerequisites(m: TMatch, all: TMatch[]): string[] {
  const from = (src?: Source): string[] => {
    if (!src) return [];
    if (src.kind === "winner" || src.kind === "loser") return [src.match];
    if (src.kind === "group") return all.filter((x) => x.stage === "group" && x.group === src.group).map((x) => x.id);
    return [];
  };
  return [...from(m.srcA), ...from(m.srcB)];
}

export interface ScheduleResult {
  matches: TMatch[];
  /** Matches that found no free court within the search window. */
  unscheduled: number;
}

/**
 * Packs matches into slots of `minutes` from the start date and hour, up to `courtsToUse` at once.
 * A team plays at most once per slot; a knockout match waits for the matches it depends on.
 * Courts come from the venue's real free courts, so nothing is double booked.
 */
export function schedule(t: Tournament, existing: Reservation[] = []): ScheduleResult {
  const venue = venueById(t.venueId);
  if (!venue) return { matches: t.matches, unscheduled: t.matches.length };
  // Byes are known at the draw and need no court.
  const order = resolve(t).filter((m) => !isBye(m)).sort((x, y) => {
    const rank = (m: TMatch) => (m.stage === "ko" ? 1000 - m.round * 10 + (m.third ? 0 : 1) : m.round);
    return rank(x) - rank(y);
  });
  const placed = new Map<string, { start: string; end: string; courtId: string }>();
  const reservations: Reservation[] = [...existing];
  const teamBusy = new Map<string, Set<string>>();
  let unscheduled = 0;

  for (const m of order) {
    const deps = prerequisites(m, t.matches);
    const earliest = deps.reduce((acc, id) => {
      const p = placed.get(id);
      return p && p.end > acc ? p.end : acc;
    }, "");
    let found = false;
    // Up to 30 days of slots.
    for (let day = 0; day < 30 && !found; day++) {
      const date = addDays(t.startDate, day);
      const firstHour = day === 0 ? t.startHour : Math.max(venue.openHour, t.startHour);
      for (let mins = firstHour * 60; mins + t.minutes <= venue.closeHour * 60 && !found; mins += t.minutes) {
        const start = atLocal(date, Math.floor(mins / 60), venue.utcOffsetHours, mins % 60);
        const end = addMinutes(start, t.minutes);
        if (earliest && start < earliest) continue;
        const inSlot = [...placed.values()].filter((p) => p.start === start).length;
        if (inSlot >= t.courtsToUse) continue;
        const busy = teamBusy.get(start) ?? new Set<string>();
        if ((m.a && busy.has(m.a)) || (m.b && busy.has(m.b))) continue;
        const court = assignCourt(t.venueId, start, end, reservations);
        if (!court) continue;
        placed.set(m.id, { start, end, courtId: court.id });
        reservations.push({ id: `${t.id}-${m.id}`, courtId: court.id, start, end, kind: "competition", label: t.name });
        [m.a, m.b].forEach((x) => x && busy.add(x));
        teamBusy.set(start, busy);
        found = true;
      }
    }
    if (!found) unscheduled++;
  }
  return {
    matches: t.matches.map((m) => {
      const p = placed.get(m.id);
      return p ? { ...m, start: p.start, courtId: p.courtId } : { ...m, start: undefined, courtId: undefined };
    }),
    unscheduled,
  };
}

/** Court hire for every scheduled match, at the venue's peak and off-peak prices. */
export function courtCost(t: Tournament): number {
  const venue = venueById(t.venueId);
  if (!venue) return 0;
  return t.matches.reduce((sum, m) => {
    if (!m.start) return sum;
    const local = new Date(new Date(m.start).getTime() + venue.utcOffsetHours * 3_600_000);
    const date = local.toISOString().slice(0, 10);
    const hour = local.getUTCHours() + local.getUTCMinutes() / 60;
    return sum + courtPrice(venue, date, hour, t.minutes);
  }, 0);
}

export function entryIncome(t: Tournament): number {
  return t.entries.filter((e) => e.paid).length * t.entryFee;
}

/** Who can enter: everyone when no range is set; guests without a rating only through the organiser. */
export function eligible(t: Pick<Tournament, "ratingMin" | "ratingMax">, rating: number | null): boolean {
  if (t.ratingMin === null && t.ratingMax === null) return true;
  if (rating === null) return false;
  return (t.ratingMin === null || rating >= t.ratingMin) && (t.ratingMax === null || rating <= t.ratingMax);
}
