/**
 * Sample data for the web prototype. Nothing here is real: the app shows a
 * "sample data" notice on every screen. Replace with calls to the API in
 * `clients/` once the backend exists.
 *
 * Money is integer rupiah, ratings are integer hundredths, instants are UTC.
 */

import type { CancellationTier, VenuePaymentSettings } from "./policy";

export type LevelId = "foundation" | "bronze" | "silver" | "gold" | "elite";
export type CourtType = "indoor" | "outdoor" | "panoramic";
export type ReservationKind = "booking" | "lesson" | "program" | "competition" | "block";
export type Side = "left" | "right" | "both";
export type CourtFeeRule = "athlete_pays_both" | "coach_pays_court" | "revenue_share";

/** The prototype runs on a fixed clock so every screen agrees: Monday 21 Dec 2026, 10:00 WIB. */
export const PROTOTYPE_NOW = "2026-12-21T03:00:00Z";
export const TODAY = "2026-12-21";

export interface Venue {
  id: string;
  name: string;
  area: string;
  /** Location, for filtering venues near the player's city. */
  lat: number;
  lng: number;
  timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
  utcOffsetHours: number;
  openHour: number;
  closeHour: number;
  offPeakPerHour: number;
  peakPerHour: number;
  courtFeeRule: CourtFeeRule;
  /** Basis points: 2000 = 20%. Only used by the revenue_share rule. */
  revenueShareBp: number;
  /** Platform commission on court bookings, basis points. */
  commissionBp: number;
  /** The venue's own payment rules; anything left out uses DEFAULT_VENUE_SETTINGS. */
  paymentSettings?: Partial<VenuePaymentSettings>;
}

export interface Court {
  id: string;
  venueId: string;
  name: string;
  type: CourtType;
}

export interface Reservation {
  id: string;
  courtId: string;
  start: string;
  end: string;
  kind: ReservationKind;
  label?: string;
  coachId?: string;
}

export interface Player {
  id: string;
  name: string;
  rating: number;
  reliability: number;
  side: Side;
  /** Local hours the player said they can usually play. */
  playWindows: Array<"morning" | "afternoon" | "evening">;
  homeVenueIds: string[];
}

export interface Coach {
  id: string;
  name: string;
  specialities: string[];
  rates: { one: number; two: number; group: number };
  employment: "in_house" | "freelance";
  travelBufferMin: number;
  venueIds: string[];
  /** Weekly availability per venue, local hours. Weekday 1 = Monday. */
  availability: Array<{ venueId: string; weekday: number; startHour: number; endHour: number }>;
}

/** Who opened an activity: a player, coach, the academy (club manager) or a venue owner. */
export interface Host {
  role: "player" | "coach" | "academy" | "venue";
  id: string;
}

/** Practical answers players ask before joining. Every field is optional: unset means the host did not say. */
export const RACKET_INFO = ["provided", "rent", "bring"] as const;
export const BALL_INFO = ["provided", "bring"] as const;
export const RAIN_PLANS = ["indoor", "reschedule", "refund", "credit"] as const;
export const ARRIVE_MINUTES = [10, 15, 30] as const;
export interface PracticalInfo {
  rackets?: (typeof RACKET_INFO)[number];
  balls?: (typeof BALL_INFO)[number];
  /** What happens if it rains before the start. */
  rain?: (typeof RAIN_PLANS)[number];
  /** Anything else about rain, such as rain during play. */
  rainNote?: string;
  parking?: string;
  /** Minutes before the start that players should arrive. */
  arriveMinutes?: number;
  bring?: string;
}

/** What the host writes about a class, clinic, mabar or sparring. Photos live in the photo store. */
export interface ListingInfo {
  title?: string;
  description?: string;
  terms?: string;
  host?: Host;
  details?: PracticalInfo;
}

export interface Program extends ListingInfo {
  id: string;
  name: string;
  level: LevelId;
  ageGroup: "junior" | "adult";
  venueId: string;
  courtId: string;
  coachIds: string[];
  schedule: Array<{ weekday: number; startHour: number; minutes: number }>;
  termStart: string;
  termEnd: string;
  totalSessions: number;
  sessionsHeld: number;
  capacity: number;
  enrolled: number;
  waitlist: number;
  fee: number;
}

export const LEVELS: Array<{ id: LevelId; min: number; max: number }> = [
  { id: "foundation", min: 0, max: 100 },
  { id: "bronze", min: 100, max: 200 },
  { id: "silver", min: 200, max: 300 },
  { id: "gold", min: 300, max: 400 },
  { id: "elite", min: 400, max: 501 },
];

export const SKILLS = ["serve", "volley", "bandeja", "vibora", "lob", "wall", "positioning"] as const;
export type Skill = (typeof SKILLS)[number];

/** Cities a player can pick in account settings, with a central point for distance. */
export const cities = [
  { id: "jakarta-selatan", name: "Jakarta Selatan", lat: -6.2615, lng: 106.8106 },
  { id: "jakarta-pusat", name: "Jakarta Pusat", lat: -6.1805, lng: 106.8284 },
  { id: "tangerang-selatan", name: "Tangerang Selatan", lat: -6.2886, lng: 106.7179 },
  { id: "depok", name: "Depok", lat: -6.4025, lng: 106.7942 },
  { id: "bekasi", name: "Bekasi", lat: -6.2383, lng: 106.9756 },
  { id: "bogor", name: "Bogor", lat: -6.5971, lng: 106.806 },
  { id: "denpasar", name: "Denpasar", lat: -8.6705, lng: 115.2126 },
  { id: "badung", name: "Badung", lat: -8.5819, lng: 115.1771 },
  { id: "surabaya", name: "Surabaya", lat: -7.2575, lng: 112.7521 },
] as const;
export type CityId = (typeof cities)[number]["id"];

/** Straight-line distance in km (haversine); road distance comes from a maps API later. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The venues the sample owner manages (Venue C belongs to someone else). */
export const OWNED_VENUE_IDS = ["a", "b"];
/** The one academy this app runs; photos and settings hang off this id. */
export const ACADEMY_ID = "main";

export const venues: Venue[] = [
  {
    id: "a",
    name: "Venue A",
    area: "Kemang, Jakarta Selatan",
    lat: -6.2607,
    lng: 106.8137,
    timezone: "Asia/Jakarta",
    utcOffsetHours: 7,
    openHour: 7,
    closeHour: 23,
    offPeakPerHour: 300_000,
    peakPerHour: 450_000,
    courtFeeRule: "athlete_pays_both",
    revenueShareBp: 0,
    commissionBp: 1000,
  },
  {
    id: "b",
    name: "Venue B",
    area: "BSD, Tangerang Selatan",
    lat: -6.3016,
    lng: 106.6522,
    timezone: "Asia/Jakarta",
    utcOffsetHours: 7,
    openHour: 7,
    closeHour: 22,
    offPeakPerHour: 250_000,
    peakPerHour: 380_000,
    courtFeeRule: "coach_pays_court",
    revenueShareBp: 0,
    commissionBp: 1000,
    paymentSettings: {
      splitDueMinutesBefore: 60,
      cancellationTiers: [
        { hoursBefore: 48, refundBp: 10_000 },
        { hoursBefore: 12, refundBp: 5_000 },
        { hoursBefore: 0, refundBp: 0 },
      ],
    },
  },
  {
    id: "c",
    name: "Venue C",
    area: "Canggu, Bali",
    lat: -8.6478,
    lng: 115.1385,
    timezone: "Asia/Makassar",
    utcOffsetHours: 8,
    openHour: 7,
    closeHour: 22,
    offPeakPerHour: 280_000,
    peakPerHour: 400_000,
    courtFeeRule: "revenue_share",
    revenueShareBp: 2000,
    commissionBp: 1000,
  },
];

export const courts: Court[] = [
  { id: "a1", venueId: "a", name: "1", type: "panoramic" },
  { id: "a2", venueId: "a", name: "2", type: "indoor" },
  { id: "a3", venueId: "a", name: "3", type: "outdoor" },
  { id: "b1", venueId: "b", name: "1", type: "indoor" },
  { id: "b2", venueId: "b", name: "2", type: "outdoor" },
  { id: "c1", venueId: "c", name: "1", type: "outdoor" },
  { id: "c2", venueId: "c", name: "2", type: "outdoor" },
];

export const ME = "daniel";

export const players: Player[] = [
  { id: "daniel", name: "Daniel", rating: 262, reliability: 64, side: "right", playWindows: ["evening", "morning"], homeVenueIds: ["a", "b"] },
  { id: "dimas", name: "Dimas", rating: 270, reliability: 80, side: "left", playWindows: ["evening"], homeVenueIds: ["a"] },
  { id: "bayu", name: "Bayu", rating: 251, reliability: 72, side: "left", playWindows: ["evening", "afternoon"], homeVenueIds: ["a", "b"] },
  { id: "sari", name: "Sari", rating: 240, reliability: 55, side: "right", playWindows: ["morning"], homeVenueIds: ["b"] },
  { id: "adit", name: "Adit", rating: 302, reliability: 90, side: "left", playWindows: ["evening"], homeVenueIds: ["b"] },
  { id: "putri", name: "Putri", rating: 300, reliability: 85, side: "right", playWindows: ["evening"], homeVenueIds: ["a"] },
  { id: "nadia", name: "Nadia", rating: 255, reliability: 61, side: "right", playWindows: ["evening", "morning"], homeVenueIds: ["a"] },
  { id: "yoga", name: "Yoga", rating: 268, reliability: 77, side: "both", playWindows: ["evening"], homeVenueIds: ["a", "b"] },
  { id: "intan", name: "Intan", rating: 245, reliability: 49, side: "left", playWindows: ["morning", "afternoon"], homeVenueIds: ["a"] },
  { id: "gilang", name: "Gilang", rating: 310, reliability: 88, side: "left", playWindows: ["morning"], homeVenueIds: ["b"] },
  { id: "tara", name: "Tara", rating: 205, reliability: 40, side: "right", playWindows: ["morning", "evening"], homeVenueIds: ["a", "b"] },
  { id: "fajar", name: "Fajar", rating: 228, reliability: 66, side: "both", playWindows: ["afternoon"], homeVenueIds: ["b"] },
];

export const coaches: Coach[] = [
  {
    id: "arif",
    name: "Coach Arif",
    specialities: ["bandeja", "wall"],
    rates: { one: 450_000, two: 600_000, group: 800_000 },
    employment: "in_house",
    travelBufferMin: 0,
    venueIds: ["a"],
    availability: [
      { venueId: "a", weekday: 1, startHour: 7, endHour: 12 },
      { venueId: "a", weekday: 2, startHour: 16, endHour: 22 },
      { venueId: "a", weekday: 3, startHour: 7, endHour: 12 },
      { venueId: "a", weekday: 4, startHour: 16, endHour: 22 },
      { venueId: "a", weekday: 6, startHour: 7, endHour: 13 },
    ],
  },
  {
    id: "maya",
    name: "Coach Maya",
    specialities: ["vibora", "positioning", "lob"],
    rates: { one: 500_000, two: 650_000, group: 900_000 },
    employment: "freelance",
    travelBufferMin: 45,
    venueIds: ["a", "b"],
    availability: [
      { venueId: "a", weekday: 1, startHour: 16, endHour: 21 },
      { venueId: "b", weekday: 2, startHour: 7, endHour: 12 },
      { venueId: "a", weekday: 3, startHour: 17, endHour: 22 },
      { venueId: "b", weekday: 4, startHour: 16, endHour: 21 },
      { venueId: "b", weekday: 6, startHour: 8, endHour: 14 },
    ],
  },
  {
    id: "rendy",
    name: "Coach Rendy",
    specialities: ["serve", "volley"],
    rates: { one: 400_000, two: 550_000, group: 750_000 },
    employment: "in_house",
    travelBufferMin: 0,
    venueIds: ["c"],
    availability: [
      { venueId: "c", weekday: 1, startHour: 7, endHour: 12 },
      { venueId: "c", weekday: 3, startHour: 7, endHour: 12 },
      { venueId: "c", weekday: 5, startHour: 15, endHour: 21 },
    ],
  },
];

export const programs: Program[] = [
  {
    id: "silver-evening",
    name: "Silver Selasa & Kamis",
    details: { rackets: "rent", balls: "provided", rain: "indoor", parking: "Parkir mobil di basement Venue A.", arriveMinutes: 10 },
    level: "silver",
    ageGroup: "adult",
    venueId: "a",
    courtId: "a2",
    coachIds: ["arif"],
    schedule: [
      { weekday: 2, startHour: 19, minutes: 90 },
      { weekday: 4, startHour: 19, minutes: 90 },
    ],
    termStart: "2027-01-05",
    termEnd: "2027-03-25",
    totalSessions: 24,
    sessionsHeld: 0,
    capacity: 8,
    enrolled: 6,
    waitlist: 0,
    fee: 3_600_000,
  },
  {
    id: "bronze-saturday",
    name: "Bronze Sabtu Pagi",
    level: "bronze",
    ageGroup: "adult",
    venueId: "b",
    courtId: "b1",
    coachIds: ["maya"],
    schedule: [{ weekday: 6, startHour: 8, minutes: 120 }],
    termStart: "2026-11-07",
    termEnd: "2027-01-23",
    totalSessions: 12,
    sessionsHeld: 7,
    capacity: 8,
    enrolled: 5,
    waitlist: 0,
    fee: 1_800_000,
  },
  {
    id: "gold-monday",
    name: "Gold Senin Malam",
    level: "gold",
    ageGroup: "adult",
    venueId: "a",
    courtId: "a1",
    coachIds: ["maya"],
    schedule: [{ weekday: 1, startHour: 19, minutes: 90 }],
    termStart: "2026-11-02",
    termEnd: "2027-01-25",
    totalSessions: 12,
    sessionsHeld: 7,
    capacity: 6,
    enrolled: 6,
    waitlist: 2,
    fee: 2_400_000,
  },
  {
    id: "junior-foundation",
    name: "Junior Foundation 8 sampai 12 tahun",
    level: "foundation",
    ageGroup: "junior",
    venueId: "a",
    courtId: "a3",
    coachIds: ["arif"],
    schedule: [
      { weekday: 3, startHour: 8, minutes: 60 },
      { weekday: 6, startHour: 9, minutes: 60 },
    ],
    termStart: "2027-01-06",
    termEnd: "2027-03-27",
    totalSessions: 24,
    sessionsHeld: 0,
    capacity: 10,
    enrolled: 3,
    waitlist: 0,
    fee: 2_880_000,
  },
  {
    id: "silver-canggu",
    name: "Silver Jumat Sore",
    level: "silver",
    ageGroup: "adult",
    venueId: "c",
    courtId: "c1",
    coachIds: ["rendy"],
    schedule: [{ weekday: 5, startHour: 16, minutes: 90 }],
    termStart: "2026-10-30",
    termEnd: "2027-01-22",
    totalSessions: 12,
    sessionsHeld: 8,
    capacity: 8,
    enrolled: 4,
    waitlist: 0,
    fee: 2_160_000,
  },
];

/** Lessons and other fixed reservations. Random walk-in bookings are generated around them. */
const fixedReservations: Reservation[] = [
  { id: "l-1", courtId: "a2", start: "2026-12-21T10:00:00Z", end: "2026-12-21T11:00:00Z", kind: "lesson", coachId: "maya", label: "Coach Maya" },
  { id: "l-2", courtId: "b1", start: "2026-12-22T02:00:00Z", end: "2026-12-22T03:00:00Z", kind: "lesson", coachId: "maya", label: "Coach Maya" },
  { id: "l-3", courtId: "a1", start: "2026-12-23T12:00:00Z", end: "2026-12-23T13:00:00Z", kind: "lesson", coachId: "maya", label: "Coach Maya" },
  { id: "l-4", courtId: "a2", start: "2026-12-21T02:00:00Z", end: "2026-12-21T03:00:00Z", kind: "lesson", coachId: "arif", label: "Coach Arif" },
  { id: "l-5", courtId: "a2", start: "2026-12-23T01:00:00Z", end: "2026-12-23T02:00:00Z", kind: "lesson", coachId: "arif", label: "Coach Arif" },
  { id: "x-1", courtId: "a3", start: "2026-12-22T00:00:00Z", end: "2026-12-22T02:00:00Z", kind: "block" },
  { id: "k-1", courtId: "a1", start: "2026-12-26T01:00:00Z", end: "2026-12-26T05:00:00Z", kind: "competition", label: "Americano" },
  { id: "k-2", courtId: "a2", start: "2026-12-26T01:00:00Z", end: "2026-12-26T05:00:00Z", kind: "competition", label: "Americano" },
  { id: "m-daniel", courtId: "a3", start: "2026-12-23T12:00:00Z", end: "2026-12-23T13:30:00Z", kind: "booking", label: "Daniel" },
];

/**
 * A coaching clinic: a group session a coach books first (which takes a court),
 * then fills by inviting players or letting them join. Different from mabar,
 * which players host. The coach sets the seat count when creating it.
 */
export interface Clinic extends ListingInfo {
  id: string;
  coachId: string;
  venueId: string;
  courtId: string;
  start: string;
  end: string;
  seats: number;
  /** The coach's fee per player, whole rupiah. */
  feePerPlayer: number;
  /** Who it is pitched at; undefined means any level. */
  level?: LevelId;
  focus: Skill;
  /** Player ids already in the clinic. */
  joined: string[];
}

export const clinics: Clinic[] = [
  { id: "c-1", coachId: "arif", venueId: "a", courtId: "a1", start: "2026-12-24T11:00:00Z", end: "2026-12-24T12:30:00Z", seats: 4, feePerPlayer: 200_000, level: "bronze", focus: "bandeja", joined: ["bayu", "tara"],
    description: "Latihan bandeja dari posisi net: footwork, titik pukul, lalu drill berpasangan.",
    details: { rackets: "provided", balls: "provided", rain: "indoor", arriveMinutes: 15, bring: "Sepatu padel dan air minum" },
  },
  { id: "c-2", coachId: "maya", venueId: "b", courtId: "b2", start: "2026-12-24T09:00:00Z", end: "2026-12-24T10:30:00Z", seats: 6, feePerPlayer: 175_000, level: "silver", focus: "vibora", joined: ["sari", "adit", "fajar", "gilang", "yoga", "dimas"] },
  { id: "c-3", coachId: "maya", venueId: "a", courtId: "a3", start: "2026-12-23T10:00:00Z", end: "2026-12-23T11:30:00Z", seats: 4, feePerPlayer: 225_000, level: "silver", focus: "positioning", joined: ["nadia"] },
  { id: "c-4", coachId: "rendy", venueId: "c", courtId: "c1", start: "2026-12-26T00:00:00Z", end: "2026-12-26T01:30:00Z", seats: 8, feePerPlayer: 150_000, focus: "serve", joined: ["intan", "putri", "tara"] },
  { id: "c-5", coachId: "arif", venueId: "a", courtId: "a3", start: "2026-12-26T00:00:00Z", end: "2026-12-26T01:00:00Z", seats: 1, feePerPlayer: 450_000, focus: "wall", joined: [] },
  { id: "c-6", coachId: "maya", venueId: "a", courtId: "a3", start: "2026-12-28T02:00:00Z", end: "2026-12-28T03:30:00Z", seats: 4, feePerPlayer: 200_000, level: "silver", focus: "vibora", joined: ["nadia"] },
];

export function clinicReservation(c: Clinic): Reservation {
  return { id: c.id, courtId: c.courtId, start: c.start, end: c.end, kind: "lesson", coachId: c.coachId, label: "Coaching clinic" };
}

export function venueById(id: string): Venue | undefined {
  return venues.find((v) => v.id === id);
}
export function courtById(id: string): Court | undefined {
  return courts.find((c) => c.id === id);
}
export function coachById(id: string): Coach | undefined {
  return coaches.find((c) => c.id === id);
}
export function playerById(id: string): Player | undefined {
  return players.find((p) => p.id === id);
}
export function programById(id: string): Program | undefined {
  return programs.find((p) => p.id === id);
}
export function courtsOf(venueId: string): Court[] {
  return courts.filter((c) => c.venueId === venueId);
}

/** UTC instant for a local wall-clock time at a venue. Indonesia has no daylight saving. */
export function atLocal(date: string, hour: number, utcOffsetHours: number, minute = 0): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour - utcOffsetHours, minute)).toISOString();
}

export function addMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

/** ISO weekday (1 = Monday) of a calendar date. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function nextDays(count: number, from = TODAY): string[] {
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}

/** Local calendar date and fractional hour of an instant at a venue. */
export function localParts(iso: string, utcOffsetHours: number): { date: string; hour: number } {
  const shifted = new Date(new Date(iso).getTime() + utcOffsetHours * 3_600_000);
  return {
    date: shifted.toISOString().slice(0, 10),
    hour: shifted.getUTCHours() + shifted.getUTCMinutes() / 60,
  };
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  // Half-open ranges [start, end): back-to-back slots do not clash.
  return aStart < bEnd && bStart < aEnd;
}

function seeded(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

function programReservations(venue: Venue, date: string): Reservation[] {
  const out: Reservation[] = [];
  for (const p of programs.filter((x) => x.venueId === venue.id)) {
    if (date < p.termStart || date > p.termEnd) continue;
    for (const s of p.schedule) {
      if (s.weekday !== weekdayOf(date)) continue;
      const start = atLocal(date, s.startHour, venue.utcOffsetHours);
      out.push({
        id: `p-${p.id}-${date}-${s.startHour}`,
        courtId: p.courtId,
        start,
        end: addMinutes(start, s.minutes),
        kind: "program",
        label: p.name,
        coachId: p.coachIds[0],
      });
    }
  }
  return out;
}

const reservationCache = new Map<string, Reservation[]>();

/** Every reservation on a venue's courts for one local date. */
export function reservationsFor(venueId: string, date: string): Reservation[] {
  const key = `${venueId}:${date}`;
  const cached = reservationCache.get(key);
  if (cached) return cached;
  const venue = venueById(venueId);
  if (!venue) return [];
  const venueCourts = courtsOf(venueId).map((c) => c.id);
  const dayStart = atLocal(date, 0, venue.utcOffsetHours);
  const dayEnd = atLocal(addDays(date, 1), 0, venue.utcOffsetHours);
  const list: Reservation[] = [
    ...[...fixedReservations, ...clinics.map(clinicReservation)].filter(
      (r) => venueCourts.includes(r.courtId) && overlaps(r.start, r.end, dayStart, dayEnd),
    ),
    ...programReservations(venue, date),
  ];
  // Sample walk-in bookings only fill the next two weeks; further out courts are mostly free,
  // so a routine class for next term can still find a court every week.
  const fillerCourts = date <= addDays(TODAY, 14) ? venueCourts : [];
  for (const courtId of fillerCourts) {
    for (let h = venue.openHour; h < venue.closeHour - 1; h++) {
      const busyChance = h >= 17 ? 0.55 : 0.25;
      if (seeded(`${courtId}${date}${h}`) >= busyChance) continue;
      const minutes = seeded(`${date}${courtId}${h}len`) < 0.5 ? 60 : 90;
      const start = atLocal(date, h, venue.utcOffsetHours);
      const end = addMinutes(start, minutes);
      if (list.some((r) => r.courtId === courtId && overlaps(r.start, r.end, start, end))) continue;
      list.push({ id: `g-${courtId}-${date}-${h}`, courtId, start, end, kind: "booking" });
    }
  }
  list.sort((a, b) => a.start.localeCompare(b.start));
  reservationCache.set(key, list);
  return list;
}

export function isCourtFree(courtId: string, start: string, end: string, extra: Reservation[] = []): boolean {
  const court = courtById(courtId);
  if (!court) return false;
  const venue = venueById(court.venueId);
  if (!venue) return false;
  const { date } = localParts(start, venue.utcOffsetHours);
  const all = [...reservationsFor(court.venueId, date), ...extra];
  return !all.some((r) => r.courtId === courtId && overlaps(r.start, r.end, start, end));
}

/** Everything a coach is already teaching across all venues on a date. */
export function coachCommitments(coachId: string, date: string): Reservation[] {
  return venues.flatMap((v) => reservationsFor(v.id, date).filter((r) => r.coachId === coachId));
}

export interface Assessment {
  date: string;
  coachId: string;
  scores: Record<Skill, number>;
  note: string;
}

/** Daniel's record: the logged-in player in the prototype. */
export const myRecord = {
  playerId: ME,
  level: "silver" as LevelId,
  ratingHistory: [228, 231, 236, 233, 241, 246, 244, 248, 251, 262],
  attendance: { attended: 18, scheduled: 20 },
  checklist: [
    { id: "bandeja-cross", done: true },
    { id: "bandeja-depth", done: true },
    { id: "lob-defence", done: true },
    { id: "net-position", done: true },
    { id: "transition", done: true },
    { id: "back-wall-exit", done: true },
    { id: "serve-depth", done: true },
    { id: "side-wall", done: false },
    { id: "pair-communication", done: false },
    { id: "match-play", done: false },
  ],
  assessments: [
    {
      date: "2026-11-24",
      coachId: "arif",
      scores: { serve: 3, volley: 3, bandeja: 2, vibora: 1, lob: 3, wall: 2, positioning: 3 },
      note: "assessmentNote1",
    },
    {
      date: "2026-12-15",
      coachId: "arif",
      scores: { serve: 4, volley: 3, bandeja: 3, vibora: 2, lob: 3, wall: 3, positioning: 3 },
      note: "assessmentNote2",
    },
  ] as Assessment[],
};

export interface ScheduleItem {
  id: string;
  kind: "court" | "lesson" | "clinic" | "program" | "match";
  title: string;
  venueId: string;
  courtId?: string;
  start: string;
  end: string;
  amount: number;
  /** Shown on the e-ticket. */
  code: string;
  /** Paid with a clinic pass: the pass gets the session back on a full refund. */
  passId?: string;
  /**
   * The cancellation tiers in force when it was paid. A venue changing its
   * rules later does not change bookings already made.
   */
  cancellationTiers?: CancellationTier[];
}

export const mySchedule: ScheduleItem[] = [
  { id: "s-1", kind: "match", title: "Daniel, Dimas, Bayu, Sari", venueId: "a", courtId: "a3", start: "2026-12-23T12:00:00Z", end: "2026-12-23T13:30:00Z", amount: 168_750, code: "RA-7Q4K" },
  { id: "s-2", kind: "lesson", title: "Coach Arif, 1:1", venueId: "a", courtId: "a2", start: "2026-12-23T01:00:00Z", end: "2026-12-23T02:00:00Z", amount: 750_000, code: "RA-2M8D" },
  { id: "s-3", kind: "court", title: "Main bareng Dimas", venueId: "a", courtId: "a1", start: "2026-12-27T00:00:00Z", end: "2026-12-27T01:30:00Z", amount: 675_000, code: "RA-9F3T" },
  { id: "s-4", kind: "match", title: "Daniel, Yoga, Adit, Nadia", venueId: "b", courtId: "b1", start: "2026-12-29T12:00:00Z", end: "2026-12-29T13:30:00Z", amount: 142_500, code: "RA-4H7W" },
  { id: "s-5", kind: "lesson", title: "Coach Arif, 1:1", venueId: "a", courtId: "a2", start: "2026-12-30T01:00:00Z", end: "2026-12-30T02:00:00Z", amount: 750_000, code: "RA-6K2P" },
];

export interface PastMatch {
  id: string;
  venueId: string;
  courtId: string;
  start: string;
  type: "friendly" | "competitive";
  teamA: [string, string];
  teamB: [string, string];
  status: "needs_score" | "confirmed";
  sets?: Array<[number, number]>;
  ratingChange?: number;
}

export const myMatches: PastMatch[] = [
  { id: "m-1220", venueId: "a", courtId: "a1", start: "2026-12-20T12:00:00Z", type: "friendly", teamA: ["daniel", "dimas"], teamB: ["bayu", "sari"], status: "needs_score" },
  { id: "m-1213", venueId: "b", courtId: "b2", start: "2026-12-13T11:00:00Z", type: "competitive", teamA: ["daniel", "yoga"], teamB: ["adit", "nadia"], status: "confirmed", sets: [[6, 4], [3, 6], [7, 5]], ratingChange: 7 },
  { id: "m-1206", venueId: "a", courtId: "a2", start: "2026-12-06T12:30:00Z", type: "friendly", teamA: ["daniel", "intan"], teamB: ["putri", "dimas"], status: "confirmed", sets: [[2, 6], [4, 6]], ratingChange: -2 },
];

export interface OpenMatch {
  id: string;
  venueId: string;
  courtId: string;
  start: string;
  minutes: number;
  ratingMin: number;
  ratingMax: number;
  type: "friendly" | "competitive";
  playerIds: string[];
  pricePerPlayer: number;
}

export const openMatches: OpenMatch[] = [
  { id: "o-1", venueId: "a", courtId: "a1", start: "2026-12-22T12:00:00Z", minutes: 90, ratingMin: 225, ratingMax: 300, type: "friendly", playerIds: ["dimas", "nadia"], pricePerPlayer: 168_750 },
  { id: "o-2", venueId: "b", courtId: "b2", start: "2026-12-22T13:00:00Z", minutes: 90, ratingMin: 250, ratingMax: 325, type: "competitive", playerIds: ["adit", "yoga", "gilang"], pricePerPlayer: 142_500 },
  { id: "o-3", venueId: "a", courtId: "a2", start: "2026-12-24T01:00:00Z", minutes: 60, ratingMin: 100, ratingMax: 200, type: "friendly", playerIds: ["tara"], pricePerPlayer: 75_000 },
  { id: "o-4", venueId: "c", courtId: "c2", start: "2026-12-27T10:00:00Z", minutes: 90, ratingMin: 300, ratingMax: 400, type: "competitive", playerIds: ["gilang", "putri"], pricePerPlayer: 150_000 },
];

/** Athletes placed by a coach but not yet in a class, for smart scheduling (AC-5). */
export interface WaitingAthlete {
  id: string;
  name: string;
  level: LevelId;
  ageGroup: "junior" | "adult";
  windows: Array<{ weekday: number; startHour: number; endHour: number }>;
}

const eveningsTueThu = [
  { weekday: 2, startHour: 18, endHour: 22 },
  { weekday: 4, startHour: 18, endHour: 22 },
];
const weekendMornings = [
  { weekday: 6, startHour: 7, endHour: 12 },
  { weekday: 7, startHour: 7, endHour: 12 },
];

export const waitingAthletes: WaitingAthlete[] = [
  { id: "w1", name: "Atlet 1", level: "bronze", ageGroup: "adult", windows: eveningsTueThu },
  { id: "w2", name: "Atlet 2", level: "bronze", ageGroup: "adult", windows: [...eveningsTueThu, ...weekendMornings] },
  { id: "w3", name: "Atlet 3", level: "bronze", ageGroup: "adult", windows: eveningsTueThu },
  { id: "w4", name: "Atlet 4", level: "bronze", ageGroup: "adult", windows: [{ weekday: 2, startHour: 19, endHour: 22 }] },
  { id: "w5", name: "Atlet 5", level: "foundation", ageGroup: "junior", windows: weekendMornings },
  { id: "w6", name: "Atlet 6", level: "foundation", ageGroup: "junior", windows: weekendMornings },
  { id: "w7", name: "Atlet 7", level: "foundation", ageGroup: "junior", windows: [{ weekday: 7, startHour: 8, endHour: 11 }] },
  { id: "w8", name: "Atlet 8", level: "gold", ageGroup: "adult", windows: [{ weekday: 3, startHour: 20, endHour: 22 }] },
];

export interface RosterEntry {
  id: string;
  coachName: string;
  type: "in_house" | "freelance";
  status: "invited" | "requested" | "approved" | "removed";
  allowedCourtIds: string[];
  courtFeeRule: CourtFeeRule;
  revenueShareBp: number;
}

/** Venue A's coach roster, as the owner sees it (VN-8). */
export const venueARoster: RosterEntry[] = [
  { id: "cv-1", coachName: "Coach Arif", type: "in_house", status: "approved", allowedCourtIds: ["a1", "a2", "a3"], courtFeeRule: "athlete_pays_both", revenueShareBp: 0 },
  { id: "cv-2", coachName: "Coach Maya", type: "freelance", status: "approved", allowedCourtIds: ["a1", "a2"], courtFeeRule: "athlete_pays_both", revenueShareBp: 0 },
  { id: "cv-3", coachName: "Coach Dewi", type: "freelance", status: "requested", allowedCourtIds: [], courtFeeRule: "revenue_share", revenueShareBp: 2000 },
  { id: "cv-4", coachName: "Coach Rendy", type: "freelance", status: "invited", allowedCourtIds: ["a3"], courtFeeRule: "coach_pays_court", revenueShareBp: 0 },
];

export interface PayoutWeek {
  id: string;
  weekStart: string;
  bookings: number;
  gross: number;
  status: "paid" | "scheduled";
}

export const venueAPayouts: PayoutWeek[] = [
  { id: "pw-1", weekStart: "2026-11-23", bookings: 84, gross: 31_650_000, status: "paid" },
  { id: "pw-2", weekStart: "2026-11-30", bookings: 91, gross: 34_200_000, status: "paid" },
  { id: "pw-3", weekStart: "2026-12-07", bookings: 77, gross: 28_875_000, status: "paid" },
  { id: "pw-4", weekStart: "2026-12-14", bookings: 88, gross: 33_300_000, status: "scheduled" },
];

/** Coach Maya's day: she is the logged-in coach in the prototype. */
export const COACH_ME = "maya";

export interface ClassRosterAthlete {
  id: string;
  name: string;
  rating: number;
  level: LevelId;
  lastAssessed: string;
  checklistDone: number;
  checklistTotal: number;
}

/** Athletes Coach Maya teaches today: the Gold class plus a 1:1 lesson. */
export const coachAthletes: ClassRosterAthlete[] = [
  { id: "putri", name: "Putri", rating: 300, level: "gold", lastAssessed: "2026-12-07", checklistDone: 6, checklistTotal: 10 },
  { id: "gilang", name: "Gilang", rating: 334, level: "gold", lastAssessed: "2026-11-02", checklistDone: 4, checklistTotal: 10 },
  { id: "hendra", name: "Hendra", rating: 318, level: "gold", lastAssessed: "2026-11-10", checklistDone: 5, checklistTotal: 10 },
  { id: "laras", name: "Laras", rating: 341, level: "gold", lastAssessed: "2026-12-14", checklistDone: 9, checklistTotal: 10 },
  { id: "bima", name: "Bima", rating: 305, level: "gold", lastAssessed: "2026-12-01", checklistDone: 3, checklistTotal: 10 },
  { id: "wulan", name: "Wulan", rating: 362, level: "gold", lastAssessed: "2026-12-12", checklistDone: 7, checklistTotal: 10 },
  { id: "adit", name: "Adit", rating: 302, level: "silver", lastAssessed: "2026-12-14", checklistDone: 10, checklistTotal: 10 },
];

export interface CoachSession {
  id: string;
  kind: "lesson" | "program";
  title: string;
  venueId: string;
  courtId: string;
  start: string;
  end: string;
  athleteIds: string[];
}

export const coachToday: CoachSession[] = [
  { id: "l-1", kind: "lesson", title: "1:1", venueId: "a", courtId: "a2", start: "2026-12-21T10:00:00Z", end: "2026-12-21T11:00:00Z", athleteIds: ["adit"] },
  { id: "gold-monday-2026-12-21", kind: "program", title: "Gold Senin Malam", venueId: "a", courtId: "a1", start: "2026-12-21T12:00:00Z", end: "2026-12-21T13:30:00Z", athleteIds: ["putri", "gilang", "hendra", "laras", "bima", "wulan"] },
];

export function coachAthleteById(id: string): ClassRosterAthlete | undefined {
  return coachAthletes.find((a) => a.id === id);
}

/** Skill checklist items per level (AC-2). Only the levels the prototype shows are filled in. */
export const CHECKLISTS: Partial<Record<LevelId, string[]>> = {
  silver: [
    "bandeja-cross",
    "bandeja-depth",
    "lob-defence",
    "net-position",
    "transition",
    "back-wall-exit",
    "serve-depth",
    "side-wall",
    "pair-communication",
    "match-play",
  ],
  gold: [
    "vibora-control",
    "side-wall-defence",
    "back-wall-defence",
    "x3-smash",
    "pair-tactics",
    "lob-attack",
    "chiquita",
    "serve-variation",
    "net-pressure",
    "match-strategy",
  ],
};
