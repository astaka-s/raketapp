/**
 * Sparring, venue ratings, reschedule, competition standings, clinic passes, waitlists
 * and coach payouts: sample data and the pure rules behind them. Money stays in whole
 * rupiah; anything that leaves a payment goes through shareBp so rounding is one rule.
 */
import {
  PROTOTYPE_NOW,
  addMinutes,
  localParts,
  playerById,
  venueById,
  type Clinic,
  type LevelId,
  type ListingInfo,
} from "./data";
import { PLATFORM_POLICY, type CancellationTier } from "./policy";
import { clinicPrice, courtPrice, shareBp, splitEvenly, matchWinner, type SetScore } from "./rules";

/* ---------- Sparring: a pair posts a booked court, another pair takes the challenge ---------- */

export interface SparringPost extends ListingInfo {
  id: string;
  venueId: string;
  courtId: string;
  start: string;
  end: string;
  team: [string, string];
  /** Filled once another pair accepts. */
  opponents?: [string, string];
}

export const sparringPosts: SparringPost[] = [
  { id: "sp-1", venueId: "b", courtId: "b1", start: "2026-12-24T12:00:00Z", end: "2026-12-24T13:30:00Z", team: ["adit", "yoga"] },
  {
    id: "sp-2",
    venueId: "a",
    courtId: "a2",
    start: "2026-12-26T01:00:00Z",
    end: "2026-12-26T02:30:00Z",
    team: ["nadia", "bayu"],
    title: "Sparring Sabtu pagi, main 2 set",
    description: "Cari pasangan level 2,5 ke atas. Main 2 set, kalau imbang lanjut tie-break.",
    details: { rackets: "bring", balls: "provided", rain: "reschedule", arriveMinutes: 15, bring: "Sepatu padel dan air minum" },
  },
  { id: "sp-3", venueId: "a", courtId: "a1", start: "2026-12-28T12:00:00Z", end: "2026-12-28T13:30:00Z", team: ["gilang", "putri"] },
  {
    id: "sp-4",
    venueId: "c",
    courtId: "c1",
    start: "2026-12-27T01:00:00Z",
    end: "2026-12-27T02:30:00Z",
    team: ["intan", "tara"],
    description: "Main santai tapi serius. Bola baru dari kami.",
    details: {
      rackets: "rent",
      balls: "provided",
      rain: "credit",
      rainNote: "Kalau hujan di tengah main, sisa waktu jadi saldo dan dibagi rata.",
      parking: "Parkir mobil di depan venue, motor di samping gedung.",
      arriveMinutes: 10,
    },
  },
];

/** Team rating in hundredths: the average of both players, as RT-2 uses for teams. */
export function teamRating(ids: readonly string[]): number {
  const r = ids.map((id) => playerById(id)?.rating ?? 0);
  return Math.round(r.reduce((a, b) => a + b, 0) / Math.max(r.length, 1));
}

/** The court is split over the four players; the organiser's share takes any leftover rupiah. */
export function sparringShare(venueId: string, start: string, end: string): number {
  const venue = venueById(venueId);
  if (!venue) return 0;
  const { date, hour } = localParts(start, venue.utcOffsetHours);
  const minutes = (new Date(end).getTime() - new Date(start).getTime()) / 60_000;
  return splitEvenly(courtPrice(venue, date, hour, minutes), 4)[3];
}

/* ---------- Venue ratings: only players who played there can rate ---------- */

export const REVIEW_TAGS = ["clean", "lighting", "staff", "parking", "onTime"] as const;
export type ReviewTag = (typeof REVIEW_TAGS)[number];

export interface VenueReview {
  id: string;
  venueId: string;
  playerId: string;
  /** 1 to 5. */
  stars: number;
  tags: ReviewTag[];
  date: string;
}

export const venueReviews: VenueReview[] = [
  { id: "vr-1", venueId: "a", playerId: "dimas", stars: 5, tags: ["clean", "lighting"], date: "2026-12-12" },
  { id: "vr-2", venueId: "a", playerId: "nadia", stars: 4, tags: ["staff", "onTime"], date: "2026-12-14" },
  { id: "vr-3", venueId: "a", playerId: "bayu", stars: 4, tags: ["lighting"], date: "2026-12-17" },
  { id: "vr-4", venueId: "b", playerId: "adit", stars: 4, tags: ["parking"], date: "2026-12-10" },
  { id: "vr-5", venueId: "b", playerId: "gilang", stars: 3, tags: ["onTime"], date: "2026-12-15" },
];

export interface RatingSummary {
  /** Average stars in tenths (43 = 4.3); null when nobody has rated yet. */
  avgTenths: number | null;
  count: number;
  topTags: ReviewTag[];
}

export function ratingSummary(reviews: VenueReview[], venueId: string): RatingSummary {
  const mine = reviews.filter((r) => r.venueId === venueId);
  if (mine.length === 0) return { avgTenths: null, count: 0, topTags: [] };
  const sum = mine.reduce((a, r) => a + r.stars, 0);
  const counts = new Map<ReviewTag, number>();
  mine.forEach((r) => r.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
  const topTags = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tag]) => tag);
  return { avgTenths: Math.round((sum * 10) / mine.length), count: mine.length, topTags };
}

/* ---------- Reschedule: one free move while the booking still has a full refund ---------- */

/** Hours before start until which the venue refunds in full; null when it never does. */
export function freeRescheduleHours(tiers: CancellationTier[]): number | null {
  const full = tiers.filter((t) => t.refundBp === 10_000);
  return full.length ? Math.min(...full.map((t) => t.hoursBefore)) : null;
}

export type RescheduleBlock = "not_court" | "already_moved" | "too_late" | "no_free_tier" | null;

export function canReschedule(
  kind: string,
  start: string,
  tiers: CancellationTier[],
  alreadyMoved: boolean,
  now = PROTOTYPE_NOW,
): RescheduleBlock {
  if (kind !== "court") return "not_court";
  if (alreadyMoved) return "already_moved";
  const limit = freeRescheduleHours(tiers);
  if (limit === null) return "no_free_tier";
  const hoursLeft = (new Date(start).getTime() - new Date(now).getTime()) / 3_600_000;
  return hoursLeft >= limit ? null : "too_late";
}

/* ---------- Competitions: a round-robin league table from results ---------- */

export interface CompetitionTeam {
  id: string;
  players: [string, string];
}

export interface CompetitionResult {
  a: string;
  b: string;
  sets: SetScore[];
}

export interface Fixture {
  a: string;
  b: string;
  start: string;
  courtId: string;
}

export interface Competition {
  id: string;
  name: string;
  venueId: string;
  level: LevelId;
  start: string;
  end: string;
  teams: CompetitionTeam[];
  results: CompetitionResult[];
  fixtures: Fixture[];
}

const s = (a: number, b: number): SetScore => ({ a, b });

export const competitions: Competition[] = [
  {
    id: "liga-silver-des",
    name: "Liga Silver Desember",
    venueId: "a",
    level: "silver",
    start: "2026-12-01",
    end: "2027-01-10",
    teams: [
      { id: "t1", players: ["daniel", "dimas"] },
      { id: "t2", players: ["adit", "yoga"] },
      { id: "t3", players: ["nadia", "bayu"] },
      { id: "t4", players: ["gilang", "putri"] },
      { id: "t5", players: ["sari", "fajar"] },
      { id: "t6", players: ["intan", "tara"] },
    ],
    results: [
      { a: "t1", b: "t5", sets: [s(6, 3), s(6, 4)] },
      { a: "t2", b: "t6", sets: [s(6, 1), s(6, 2)] },
      { a: "t3", b: "t4", sets: [s(4, 6), s(6, 4), s(7, 5)] },
      { a: "t1", b: "t3", sets: [s(6, 4), s(3, 6), s(6, 3)] },
      { a: "t2", b: "t4", sets: [s(7, 5), s(6, 4)] },
      { a: "t5", b: "t6", sets: [s(6, 4), s(6, 4)] },
      { a: "t1", b: "t2", sets: [s(4, 6), s(5, 7)] },
      { a: "t4", b: "t6", sets: [s(6, 2), s(6, 3)] },
      { a: "t3", b: "t5", sets: [s(6, 2), s(4, 6), s(6, 4)] },
    ],
    fixtures: [
      { a: "t1", b: "t4", start: "2026-12-31T12:00:00Z", courtId: "a2" },
      { a: "t2", b: "t3", start: "2026-12-31T12:00:00Z", courtId: "a3" },
      { a: "t1", b: "t6", start: "2027-01-07T12:00:00Z", courtId: "a2" },
    ],
  },
];

export const WIN_POINTS = 3;

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  lost: number;
  setsFor: number;
  setsAgainst: number;
  gamesFor: number;
  gamesAgainst: number;
  points: number;
}

/** CP-4: points first, then set difference, then game difference, then the team id for a stable order. */
export function standings(comp: Competition): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    comp.teams.map((t) => [
      t.id,
      { teamId: t.id, played: 0, won: 0, lost: 0, setsFor: 0, setsAgainst: 0, gamesFor: 0, gamesAgainst: 0, points: 0 },
    ]),
  );
  for (const r of comp.results) {
    const a = rows.get(r.a);
    const b = rows.get(r.b);
    const winner = matchWinner(r.sets);
    if (!a || !b || !winner) continue;
    a.played++;
    b.played++;
    for (const set of r.sets) {
      a.gamesFor += set.a;
      a.gamesAgainst += set.b;
      b.gamesFor += set.b;
      b.gamesAgainst += set.a;
      if (set.a > set.b) {
        a.setsFor++;
        b.setsAgainst++;
      } else {
        b.setsFor++;
        a.setsAgainst++;
      }
    }
    const [w, l] = winner === "a" ? [a, b] : [b, a];
    w.won++;
    w.points += WIN_POINTS;
    l.lost++;
  }
  return [...rows.values()].sort(
    (x, y) =>
      y.points - x.points ||
      y.setsFor - y.setsAgainst - (x.setsFor - x.setsAgainst) ||
      y.gamesFor - y.gamesAgainst - (x.gamesFor - x.gamesAgainst) ||
      x.teamId.localeCompare(y.teamId),
  );
}

/* ---------- Clinic passes: prepaid sessions for coaching clinics ---------- */

export interface PassProduct {
  id: "p4" | "p8";
  sessions: number;
  price: number;
  validDays: number;
}

/** One session covers a clinic seat up to this price; a dearer seat pays the difference. */
export const PASS_SESSION_CAP = 400_000;

export const PASS_PRODUCTS: PassProduct[] = [
  { id: "p4", sessions: 4, price: 1_200_000, validDays: 60 },
  { id: "p8", sessions: 8, price: 2_240_000, validDays: 90 },
];

export function passTopUp(seatPrice: number): number {
  return Math.max(seatPrice - PASS_SESSION_CAP, 0);
}

/* ---------- Waitlists ---------- */

/** People already queued for full sample clinics, so a new entry knows its place. */
export const sampleWaitlistCounts: Record<string, number> = { "c-2": 2 };

/* ---------- Coach payouts for clinics they host ---------- */

/** Clinics Coach Maya already ran, for her payout history. */
export const pastClinics: Clinic[] = [
  { id: "pc-1", coachId: "maya", venueId: "a", courtId: "a3", start: "2026-11-26T10:00:00Z", end: "2026-11-26T11:30:00Z", seats: 4, feePerPlayer: 200_000, level: "silver", focus: "lob", joined: ["nadia", "bayu", "sari", "dimas"] },
  { id: "pc-2", coachId: "maya", venueId: "b", courtId: "b1", start: "2026-12-03T09:00:00Z", end: "2026-12-03T10:30:00Z", seats: 6, feePerPlayer: 175_000, level: "silver", focus: "volley", joined: ["adit", "yoga", "fajar", "gilang", "sari"] },
  { id: "pc-3", coachId: "maya", venueId: "a", courtId: "a2", start: "2026-12-10T10:00:00Z", end: "2026-12-10T11:30:00Z", seats: 4, feePerPlayer: 225_000, level: "silver", focus: "positioning", joined: ["nadia", "putri", "intan"] },
  { id: "pc-4", coachId: "maya", venueId: "b", courtId: "b2", start: "2026-12-17T09:00:00Z", end: "2026-12-17T10:30:00Z", seats: 6, feePerPlayer: 175_000, level: "silver", focus: "vibora", joined: ["sari", "adit", "fajar", "gilang", "yoga", "dimas"] },
];

export interface ClinicEarning {
  clinicId: string;
  filled: number;
  /** Coach fees from the seats taken. */
  gross: number;
  /** Platform commission on those fees. */
  commission: number;
  /** Court the coach covers: the whole court, or the shares of empty seats. */
  courtCost: number;
  net: number;
}

/**
 * CO-6 / CO-10: what the coach takes home from one clinic. The coach's part of a seat
 * depends on the venue's court-fee rule; the platform keeps coachCommissionBp of it.
 */
export function clinicEarning(c: Clinic, commissionBp = PLATFORM_POLICY.coachCommissionBp): ClinicEarning | null {
  const venue = venueById(c.venueId);
  if (!venue) return null;
  const { date, hour } = localParts(c.start, venue.utcOffsetHours);
  const minutes = (new Date(c.end).getTime() - new Date(c.start).getTime()) / 60_000;
  const price = clinicPrice(venue, date, hour, minutes, c.seats, c.feePerPlayer);
  const filled = Math.min(c.joined.length, c.seats);
  const coachPerSeat = venue.courtFeeRule === "revenue_share" ? price.perPlayer - price.venuePerSeat : c.feePerPlayer;
  const gross = coachPerSeat * filled;
  const commission = shareBp(gross, commissionBp);
  const courtCost =
    venue.courtFeeRule === "coach_pays_court"
      ? price.coachPaysNow
      : venue.courtFeeRule === "athlete_pays_both"
        ? price.venuePerSeat * (c.seats - filled)
        : 0;
  return { clinicId: c.id, filled, gross, commission, courtCost, net: gross - commission - courtCost };
}

/** Payouts go out on the Monday after the week a clinic ran (weeks start on Monday). */
export function payoutWeekOf(start: string): string {
  const d = new Date(addMinutes(start, 7 * 60));
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 7);
  return d.toISOString().slice(0, 10);
}
