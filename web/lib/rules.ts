/**
 * Prototype stand-ins for the business rules that belong in the Rust
 * `crates/domain` crate (AGENTS.md). They exist so the prototype's controls do
 * real work. When the API exists, these calls move to the server and this file
 * is deleted; do not grow it into a second source of truth.
 */
import {
  LEVELS,
  PROTOTYPE_NOW,
  addDays,
  addMinutes,
  atLocal,
  coachById,
  coachCommitments,
  courtsOf,
  isCourtFree,
  nextDays,
  overlaps,
  players,
  venueById,
  weekdayOf,
  type LevelId,
  localParts,
  type Clinic,
  type Player,
  type Reservation,
  type Venue,
  type WaitingAthlete,
} from "./data";
import { PLATFORM_POLICY, type CancellationTier, type RoundingMode } from "./policy";

export function levelOf(rating: number): LevelId {
  return (LEVELS.find((l) => rating >= l.min && rating < l.max) ?? LEVELS[0]).id;
}

export function nextLevel(level: LevelId): (typeof LEVELS)[number] | undefined {
  const i = LEVELS.findIndex((l) => l.id === level);
  return LEVELS[i + 1];
}

/**
 * Splits an amount into `parts` integer shares that sum exactly to the total.
 * The first shares absorb the remainder one rupiah each (organiser first).
 */
export function splitEvenly(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const remainder = total - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Basis-point share in whole rupiah, rounded by the platform policy. Callers
 * pass the share that leaves the venue (commission, refund, coach payout), so
 * whatever rounding leaves over stays with the venue.
 */
export function shareBp(amount: number, bp: number, rounding: RoundingMode = PLATFORM_POLICY.rounding): number {
  return roundRupiah((amount * bp) / 10_000, rounding);
}

function roundRupiah(exact: number, rounding: RoundingMode): number {
  if (rounding === "ceil") return Math.ceil(exact);
  if (rounding === "nearest") return Math.round(exact);
  return Math.floor(exact);
}

/** Court price: each 30-minute block is charged at its own peak or off-peak rate. */
export function courtPrice(venue: Venue, date: string, startHour: number, minutes: number): number {
  const weekday = weekdayOf(date);
  let total = 0;
  for (let m = 0; m < minutes; m += 30) {
    const hour = startHour + m / 60;
    const peak = weekday >= 6 || hour >= 17;
    total += (peak ? venue.peakPerHour : venue.offPeakPerHour) / 2;
  }
  return total;
}

/**
 * BK-2: players book a time at a venue, not a court. The court is assigned
 * when they pay: the lowest-numbered court free for the whole slot. Anyone
 * who joins the game later plays on that same court.
 */
export function assignCourt(venueId: string, start: string, end: string, extra: Reservation[] = []) {
  return courtsOf(venueId).find((c) => isCourtFree(c.id, start, end, extra));
}

/**
 * AC-4 for routine classes: the court must be free at the class time every week.
 * The prototype checks the first four weeks of the term; the real reservation
 * job checks every week before confirming.
 */
export function pickRoutineCourt(
  venueId: string,
  weekday: number,
  startHour: number,
  minutes: number,
  termStart: string,
): string | null {
  const venue = venueById(venueId);
  if (!venue) return null;
  let first = termStart;
  while (weekdayOf(first) !== weekday) first = addDays(first, 1);
  const weeks = [0, 7, 14, 21].map((d) => addDays(first, d));
  const court = courtsOf(venueId).find((c) =>
    weeks.every((date) => {
      const start = atLocal(date, startHour, venue.utcOffsetHours);
      return isCourtFree(c.id, start, addMinutes(start, minutes));
    }),
  );
  return court?.id ?? null;
}

export function freeCourtCount(venueId: string, start: string, end: string, extra: Reservation[] = []): number {
  return courtsOf(venueId).filter((c) => isCourtFree(c.id, start, end, extra)).length;
}

/** Whether a slot is all peak, all off-peak, or crosses into peak. */
export function peakKind(date: string, startHour: number, minutes: number): "peak" | "offPeak" | "partPeak" {
  let peak = 0;
  const blocks = minutes / 30;
  for (let m = 0; m < minutes; m += 30) {
    if (weekdayOf(date) >= 6 || startHour + m / 60 >= 17) peak++;
  }
  return peak === 0 ? "offPeak" : peak === blocks ? "peak" : "partPeak";
}

/** The tier that applies when cancelling `hours` before start (BK-5). */
export function tierAt(tiers: CancellationTier[], hours: number): CancellationTier {
  return tiers.find((t) => hours >= t.hoursBefore) ?? tiers[tiers.length - 1];
}

export function refundIfCancelledNow(
  amount: number,
  startIso: string,
  tiers: CancellationTier[],
  rounding: RoundingMode = PLATFORM_POLICY.rounding,
  nowIso = PROTOTYPE_NOW,
): number {
  const hours = (new Date(startIso).getTime() - new Date(nowIso).getTime()) / 3_600_000;
  return shareBp(amount, tierAt(tiers, hours).refundBp, rounding);
}

/** Mid-term enrolment pays only for the sessions left (AC-6), rounded by the platform policy. */
export function proRataFee(
  fee: number,
  totalSessions: number,
  sessionsHeld: number,
  rounding: RoundingMode = PLATFORM_POLICY.rounding,
): number {
  const remaining = Math.max(totalSessions - sessionsHeld, 0);
  return roundRupiah((fee * remaining) / totalSessions, rounding);
}

export type SetError = "incomplete" | "not_finished" | "needs_tiebreak" | "invalid_tiebreak" | "too_many_games";

export interface SetScore {
  a: number;
  b: number;
  tiebreakA?: number;
  tiebreakB?: number;
}

/** SC-3: 6-5 is rejected, 7-6 needs the tiebreak score. */
export function validateSet(set: SetScore): SetError | null {
  const { a, b } = set;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return "incomplete";
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi > 7) return "too_many_games";
  if (hi === 6 && lo <= 4) return null;
  if (hi === 7 && lo === 5) return null;
  if (hi === 7 && lo === 6) {
    const ta = set.tiebreakA;
    const tb = set.tiebreakB;
    if (ta === undefined || tb === undefined || Number.isNaN(ta) || Number.isNaN(tb)) return "needs_tiebreak";
    const winnerIsA = a > b;
    const w = winnerIsA ? ta : tb;
    const l = winnerIsA ? tb : ta;
    if (w >= 7 && w - l >= 2 && (w === 7 || w - l === 2)) return null;
    return "invalid_tiebreak";
  }
  return "not_finished";
}

/** Best of three: a third set is only played at one set all. */
export function matchWinner(sets: SetScore[]): "a" | "b" | null {
  let a = 0;
  let b = 0;
  for (const s of sets) {
    if (s.a > s.b) a++;
    else b++;
    if (a === 2) return "a";
    if (b === 2) return "b";
  }
  return null;
}

export interface Pairing {
  teamA: [Player, Player];
  teamB: [Player, Player];
  diff: number;
}

function sidesFit(team: [Player, Player]): boolean {
  const [x, y] = team;
  return x.side === "both" || y.side === "both" || x.side !== y.side;
}

/** MM-2: the pairing with the closest team averages, preferring left/right pairs. */
export function balanceTeams(four: Player[]): Pairing {
  const [p, q, r, s] = four;
  const options: Array<[[Player, Player], [Player, Player]]> = [
    [[p, q], [r, s]],
    [[p, r], [q, s]],
    [[p, s], [q, r]],
  ];
  const scored = options.map(([ta, tb]) => ({
    teamA: ta,
    teamB: tb,
    diff: Math.abs(ta[0].rating + ta[1].rating - tb[0].rating - tb[1].rating) / 2,
    sides: Number(sidesFit(ta)) + Number(sidesFit(tb)),
  }));
  scored.sort((x, y) => x.diff - y.diff || y.sides - x.sides);
  const best = scored[0];
  return { teamA: best.teamA, teamB: best.teamB, diff: best.diff };
}

export type TimeWindow = "morning" | "afternoon" | "evening";
export const WINDOW_HOURS: Record<TimeWindow, [number, number]> = {
  morning: [7, 12],
  afternoon: [12, 17],
  evening: [17, 22],
};

export interface AutoMatchResult {
  range: number;
  widened: boolean;
  pairing: Pairing;
  venue: Venue;
  courtId: string;
  start: string;
  end: string;
  price: number;
  shares: number[];
}

/** MM-1 and MM-3: three others within ±0.25 (then ±0.5), then a free court. */
export function findAutoMatch(
  me: Player,
  venueIds: string[],
  date: string,
  window: TimeWindow,
): AutoMatchResult | { error: "no_players" | "no_court" } {
  const candidatesWithin = (range: number) =>
    players
      .filter((p) => p.id !== me.id)
      .filter((p) => Math.abs(p.rating - me.rating) <= range)
      .filter((p) => p.playWindows.includes(window))
      .filter((p) => p.homeVenueIds.some((v) => venueIds.includes(v)))
      .sort((x, y) => Math.abs(x.rating - me.rating) - Math.abs(y.rating - me.rating));

  let range = 25;
  let pool = candidatesWithin(range);
  if (pool.length < 3) {
    range = 50;
    pool = candidatesWithin(range);
  }
  if (pool.length < 3) return { error: "no_players" };
  const four = [me, ...pool.slice(0, 3)];
  const pairing = balanceTeams(four);

  const [from, to] = WINDOW_HOURS[window];
  for (const venueId of venueIds) {
    const venue = venueById(venueId);
    if (!venue) continue;
    for (let h = Math.max(from, venue.openHour); h + 1.5 <= Math.min(to, venue.closeHour); h++) {
      const start = atLocal(date, h, venue.utcOffsetHours);
      const end = addMinutes(start, 90);
      if (start <= PROTOTYPE_NOW) continue;
      const court = courtsOf(venueId).find((c) => isCourtFree(c.id, start, end));
      if (!court) continue;
      const price = courtPrice(venue, date, h, 90);
      return {
        range,
        widened: range > 25,
        pairing,
        venue,
        courtId: court.id,
        start,
        end,
        price,
        shares: splitEvenly(price, PLATFORM_POLICY.splitPlayers),
      };
    }
  }
  return { error: "no_court" };
}

export interface ClinicPrice {
  /** What each player pays to join. */
  perPlayer: number;
  /** The court's price for the clinic's slot. */
  courtFee: number;
  /** The part of each seat that goes to the venue. */
  venuePerSeat: number;
  /** What the coach pays when booking the clinic. */
  coachPaysNow: number;
}

/**
 * CO-10 for coaching clinics: the venue's court-fee rule decides who pays the court.
 * - athlete_pays_both: the court fee is shared over the seats, rounded up so the
 *   leftover goes to the venue; unfilled seats' shares are the coach's to cover.
 * - coach_pays_court: the coach pays the court when booking; players pay the coach fee.
 * - revenue_share: no court fee; the venue keeps its share of every seat.
 */
export function clinicPrice(
  venue: Venue,
  date: string,
  startHour: number,
  minutes: number,
  seats: number,
  feePerPlayer: number,
): ClinicPrice {
  const courtFee = courtPrice(venue, date, startHour, minutes);
  switch (venue.courtFeeRule) {
    case "athlete_pays_both": {
      const share = Math.ceil(courtFee / seats);
      return { perPlayer: feePerPlayer + share, courtFee, venuePerSeat: share, coachPaysNow: 0 };
    }
    case "coach_pays_court":
      return { perPlayer: feePerPlayer, courtFee, venuePerSeat: 0, coachPaysNow: courtFee };
    case "revenue_share": {
      const coachGets = shareBp(feePerPlayer, 10_000 - venue.revenueShareBp);
      return { perPlayer: feePerPlayer, courtFee: 0, venuePerSeat: feePerPlayer - coachGets, coachPaysNow: 0 };
    }
  }
}

export function priceOfClinic(clinic: Clinic): ClinicPrice | null {
  const venue = venueById(clinic.venueId);
  if (!venue) return null;
  const { date, hour } = localParts(clinic.start, venue.utcOffsetHours);
  const minutes = (new Date(clinic.end).getTime() - new Date(clinic.start).getTime()) / 60_000;
  return clinicPrice(venue, date, hour, minutes, clinic.seats, clinic.feePerPlayer);
}

export type ClinicError = "past" | "outside_hours" | "coach_busy" | "no_court";

/**
 * A coach books a clinic before inviting anyone: the coach must be free (with the
 * travel buffer when the other commitment is at another venue) and a court must be free.
 */
export function bookClinic(
  coachId: string,
  venueId: string,
  date: string,
  startHour: number,
  minutes: number,
  extra: Reservation[] = [],
): { courtId: string; start: string; end: string } | { error: ClinicError } {
  const coach = coachById(coachId);
  const venue = venueById(venueId);
  if (!coach || !venue) return { error: "no_court" };
  if (startHour < venue.openHour || startHour + minutes / 60 > venue.closeHour) return { error: "outside_hours" };
  const start = atLocal(date, startHour, venue.utcOffsetHours);
  const end = addMinutes(start, minutes);
  if (start <= PROTOTYPE_NOW) return { error: "past" };
  const busy = [...coachCommitments(coachId, date), ...extra.filter((r) => r.coachId === coachId)].some((r) => {
    const otherVenue = courtsOf(venueId).every((c) => c.id !== r.courtId);
    const pad = otherVenue ? coach.travelBufferMin : 0;
    return overlaps(addMinutes(r.start, -pad), addMinutes(r.end, pad), start, end);
  });
  if (busy) return { error: "coach_busy" };
  const court = assignCourt(venueId, start, end, extra);
  if (!court) return { error: "no_court" };
  return { courtId: court.id, start, end };
}

export interface ClassProposal {
  id: string;
  level: LevelId;
  ageGroup: "junior" | "adult";
  athletes: WaitingAthlete[];
  slot?: { date: string; weekday: number; startHour: number; coachId: string; courtId: string; venueId: string };
  clash?: "no_common_time" | "no_coach" | "no_court";
}

/**
 * AC-5: group athletes by level and age, then find a weekly slot where every
 * athlete is free, a coach at the venue is available and not booked, and a court is free.
 */
export function proposeClasses(athletes: WaitingAthlete[], venueId: string, groupSize = 4): ClassProposal[] {
  const venue = venueById(venueId);
  if (!venue) return [];
  const groups = new Map<string, WaitingAthlete[]>();
  for (const a of athletes) {
    const key = `${a.level}:${a.ageGroup}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  const proposals: ClassProposal[] = [];
  const days = nextDays(14).slice(7);
  const taken: Reservation[] = [];
  for (const [key, members] of groups) {
    for (let i = 0; i < members.length; i += groupSize) {
      const chunk = members.slice(i, i + groupSize);
      const [level, ageGroup] = key.split(":") as [LevelId, "junior" | "adult"];
      const proposal: ClassProposal = { id: `${key}:${i}`, level, ageGroup, athletes: chunk };
      let reason: ClassProposal["clash"] = "no_common_time";
      search: for (const date of days) {
        const weekday = weekdayOf(date);
        for (let h = venue.openHour; h + 1 <= venue.closeHour; h++) {
          const everyoneFree = chunk.every((a) =>
            a.windows.some((w) => w.weekday === weekday && h >= w.startHour && h + 1 <= w.endHour),
          );
          if (!everyoneFree) continue;
          reason = "no_coach";
          const start = atLocal(date, h, venue.utcOffsetHours);
          const end = addMinutes(start, 60);
          const coach = venue
            ? ["arif", "maya", "rendy"]
                .map((id) => coachById(id)!)
                .find(
                  (c) =>
                    c.availability.some(
                      (b) => b.venueId === venueId && b.weekday === weekday && h >= b.startHour && h + 1 <= b.endHour,
                    ) &&
                    !coachCommitments(c.id, date).some((r) => overlaps(r.start, r.end, start, end)) &&
                    !taken.some((r) => r.coachId === c.id && overlaps(r.start, r.end, start, end)),
                )
            : undefined;
          if (!coach) continue;
          reason = "no_court";
          const court = courtsOf(venueId).find((c) => isCourtFree(c.id, start, end, taken));
          if (!court) continue;
          taken.push({ id: proposal.id, courtId: court.id, start, end, kind: "program", coachId: coach.id });
          proposal.slot = { date, weekday, startHour: h, coachId: coach.id, courtId: court.id, venueId };
          break search;
        }
      }
      if (!proposal.slot) proposal.clash = reason;
      proposals.push(proposal);
    }
  }
  return proposals;
}

export interface AvailabilityBlock {
  id: string;
  venueId: string;
  weekday: number;
  startHour: number;
  endHour: number;
}

/** CO-8: blocks at different venues on the same day need the travel buffer between them. */
export function availabilityClashes(blocks: AvailabilityBlock[], travelBufferMin: number): Set<string> {
  const clashes = new Set<string>();
  for (const a of blocks) {
    for (const b of blocks) {
      if (a.id >= b.id || a.weekday !== b.weekday) continue;
      const pad = a.venueId === b.venueId ? 0 : travelBufferMin / 60;
      if (a.startHour < b.endHour + pad && b.startHour < a.endHour + pad) {
        clashes.add(a.id);
        clashes.add(b.id);
      }
    }
  }
  return clashes;
}
