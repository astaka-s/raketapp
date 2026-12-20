"use client";

import { sampleFollows, type Follow } from "./social";
import { sampleTournaments } from "./tournament-samples";
import type { Tournament } from "./tournament";
import { useMemo, useSyncExternalStore, type CSSProperties } from "react";
import { ME, PROTOTYPE_NOW, cities, clinics as sampleClinics, distanceKm, venueById, venues, type CityId, type Clinic, type LevelId, type ListingInfo, type Program, type ScheduleItem } from "./data";
import { resolvePolicy, type PaymentPolicy, type VenuePaymentSettings } from "./policy";
import { venueReviews as sampleReviews, type PassProduct, type VenueReview } from "./features";

/**
 * Things made in the prototype (bookings, enrolments, new programs) live in
 * localStorage so other screens can show them. The real app gets them from the API.
 */
function createListStore<T extends { id: string }>(key: string) {
  const listeners = new Set<() => void>();
  const empty: T[] = [];
  let cache: { raw: string | null; items: T[] } = { raw: null, items: empty };

  const read = (): T[] => {
    const raw = window.localStorage.getItem(key);
    if (raw === cache.raw) return cache.items;
    let items: T[] = empty;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) items = parsed as T[];
    } catch {
      items = empty;
    }
    cache = { raw, items };
    return items;
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => e.key === key && listener();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  const write = (items: T[]) => {
    window.localStorage.setItem(key, JSON.stringify(items));
    listeners.forEach((l) => l());
  };

  return {
    use: () => useSyncExternalStore(subscribe, read, () => empty),
    add: (item: T) => write([...read(), item]),
    remove: (id: string) => write(read().filter((i) => i.id !== id)),
    put: (item: T) => write([...read().filter((i) => i.id !== item.id), item]),
  };
}

const scheduleStore = createListStore<ScheduleItem>("ra-prototype-schedule");
const programStore = createListStore<Program>("ra-prototype-programs");

export const useAddedSchedule = scheduleStore.use;
export const addScheduleItem = scheduleStore.add;
export const removeScheduleItem = scheduleStore.remove;
export const useAddedPrograms = programStore.use;
export const addProgram = programStore.add;

type StoredSettings = { id: string } & Partial<VenuePaymentSettings>;
const settingsStore = createListStore<StoredSettings>("ra-prototype-venue-settings");

function toSettings(stored: StoredSettings): Partial<VenuePaymentSettings> {
  const out: Partial<VenuePaymentSettings> = {};
  if (stored.splitDueMinutesBefore !== undefined) out.splitDueMinutesBefore = stored.splitDueMinutesBefore;
  if (stored.unpaidShare !== undefined) out.unpaidShare = stored.unpaidShare;
  if (stored.cancellationTiers !== undefined) out.cancellationTiers = stored.cancellationTiers;
  return out;
}

/** Saves a venue's payment rules (the real app sends them to the API). */
export function saveVenueSettings(venueId: string, settings: VenuePaymentSettings) {
  settingsStore.put({ id: venueId, ...settings });
}
export function resetVenueSettings(venueId: string) {
  settingsStore.remove(venueId);
}

/** Platform rules, then the venue's own, then any edits made on the settings screen. */
export function usePaymentPolicy(venueId: string): PaymentPolicy {
  const stored = settingsStore.use();
  return useMemo(() => {
    const local = stored.find((s) => s.id === venueId);
    return resolvePolicy(venueById(venueId)?.paymentSettings, local && toSettings(local));
  }, [stored, venueId]);
}

const clinicStore = createListStore<Clinic>("ra-prototype-clinics");
const clinicJoinStore = createListStore<{ id: string }>("ra-prototype-clinic-joins");
const inviteStore = createListStore<{ id: string; playerIds: string[] }>("ra-prototype-clinic-invites");

export const addClinic = clinicStore.add;
export const useCreatedClinics = clinicStore.use;
export const joinClinic = (clinicId: string) => clinicJoinStore.put({ id: clinicId });
export const leaveClinic = clinicJoinStore.remove;
export const useInvites = inviteStore.use;
export const saveInvites = (clinicId: string, playerIds: string[]) => inviteStore.put({ id: clinicId, playerIds });

/** Sample clinics plus ones made on the coach screens, with the player's own joins applied. */
export function useClinics(): Clinic[] {
  const created = clinicStore.use();
  const joins = clinicJoinStore.use();
  return useMemo(() => {
    const mine = new Set(joins.map((j) => j.id));
    return [...sampleClinics, ...created]
      .map((c) => (mine.has(c.id) && !c.joined.includes(ME) ? { ...c, joined: [...c.joined, ME] } : c))
      .sort((a, b) => a.start.localeCompare(b.start));
  }, [created, joins]);
}

export interface Roadmap {
  id: "me";
  target: LevelId;
  months: number;
}
const roadmapStore = createListStore<Roadmap>("ra-prototype-roadmap");
export const useRoadmap = (): Roadmap | undefined => roadmapStore.use()[0];
export const saveRoadmap = (r: Omit<Roadmap, "id">) => roadmapStore.put({ id: "me", ...r });
export const clearRoadmap = () => roadmapStore.remove("me");

export interface AreaSetting {
  id: "me";
  city: CityId;
  /** 0 = venues in the city's own area only (within 10 km of its centre). */
  radiusKm: number;
}
export const RADIUS_CHOICES = [0, 10, 25, 50];
const CITY_ONLY_KM = 10;
const DEFAULT_AREA: AreaSetting = { id: "me", city: "jakarta-selatan", radiusKm: 25 };
const areaStore = createListStore<AreaSetting>("ra-prototype-area");
export const saveArea = (a: Omit<AreaSetting, "id">) => areaStore.put({ id: "me", ...a });

/** The player's city and travel radius, and the venues inside it, nearest first. */
export function useMyArea() {
  const stored = areaStore.use()[0];
  return useMemo(() => {
    const area = stored ?? DEFAULT_AREA;
    const city = cities.find((c) => c.id === area.city) ?? cities[0];
    const limit = area.radiusKm || CITY_ONLY_KM;
    const near = venues
      .map((v) => ({ v, km: distanceKm(city, v) }))
      .filter((x) => x.km <= limit)
      .sort((a, b) => a.km - b.km);
    return {
      area,
      city,
      venueIds: near.map((x) => x.v.id),
      distance: Object.fromEntries(near.map((x) => [x.v.id, x.km])) as Record<string, number>,
    };
  }, [stored]);
}

/**
 * Where the photo sits inside a frame. x and y move the photo by a share of the frame
 * (percent, -100 to 100), zoom scales it (PHOTO_MIN_ZOOM to PHOTO_MAX_ZOOM). The photo first
 * covers the frame, then moves and scales freely, so a face can go anywhere in the frame.
 */
export interface PhotoCrop {
  x: number;
  y: number;
  zoom: number;
}
export interface ProfilePhoto {
  id: "me";
  dataUrl: string;
  /** The big photo behind Beranda. */
  hero: PhotoCrop;
  /** The small round photo used on other pages. */
  avatar: PhotoCrop;
}
export const PHOTO_MIN_ZOOM = 0.5;
export const PHOTO_MAX_ZOOM = 4;
export const DEFAULT_CROP: PhotoCrop = { x: 0, y: 0, zoom: 1 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export function normaliseCrop(c: Partial<PhotoCrop> | undefined): PhotoCrop {
  return {
    x: clamp(typeof c?.x === "number" ? c.x : 0, -100, 100),
    y: clamp(typeof c?.y === "number" ? c.y : 0, -100, 100),
    zoom: clamp(typeof c?.zoom === "number" ? c.zoom : 1, PHOTO_MIN_ZOOM, PHOTO_MAX_ZOOM),
  };
}

type StoredPhoto = { id: "me"; dataUrl: string; hero?: PhotoCrop; avatar?: PhotoCrop; zoom?: number };
const profilePhotoStore = createListStore<StoredPhoto>("ra-prototype-profile-photo");
export function useProfilePhoto(): ProfilePhoto | undefined {
  const raw = profilePhotoStore.use()[0];
  return useMemo(() => {
    if (!raw?.dataUrl) return undefined;
    // Photos saved before the two crops existed only had one zoom.
    const legacy = { zoom: raw.zoom };
    return {
      id: "me",
      dataUrl: raw.dataUrl,
      hero: normaliseCrop(raw.hero ?? legacy),
      avatar: normaliseCrop(raw.avatar ?? legacy),
    };
  }, [raw]);
}
export const saveProfilePhoto = (dataUrl: string, hero: PhotoCrop, avatar: PhotoCrop) =>
  profilePhotoStore.put({ id: "me", dataUrl, hero: normaliseCrop(hero), avatar: normaliseCrop(avatar) });
export const clearProfilePhoto = () => profilePhotoStore.remove("me");

/** The same crop everywhere: cover the frame, then move and zoom around its centre. */
export function photoCropStyle(crop: PhotoCrop): CSSProperties {
  return {
    objectPosition: "50% 50%",
    transform: `translate(${crop.x}%, ${crop.y}%) scale(${crop.zoom})`,
    transformOrigin: "50% 50%",
  };
}

export function bookingCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "RA-";
  for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

/** A ticking clock for countdowns; the server snapshot is stable. */
function subscribeClock(listener: () => void) {
  const id = window.setInterval(listener, 1000);
  return () => window.clearInterval(id);
}
export function useNowSeconds(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
}

/* ---------- Sparring ---------- */

export interface StoredSparring extends ListingInfo {
  id: string;
  venueId: string;
  courtId: string;
  start: string;
  end: string;
  team: [string, string];
}
const mySparringStore = createListStore<StoredSparring>("ra-prototype-sparring");
export const useMySparring = mySparringStore.use;
export const addSparring = mySparringStore.add;
export const removeSparring = mySparringStore.remove;

/** Sample posts this player has accepted, with the partner they brought. */
const sparringTakenStore = createListStore<{ id: string; partnerId: string }>("ra-prototype-sparring-taken");
export const useSparringTaken = sparringTakenStore.use;
export const takeSparring = (postId: string, partnerId: string) => sparringTakenStore.put({ id: postId, partnerId });
export const releaseSparring = sparringTakenStore.remove;

/* ---------- Venue reviews ---------- */

const reviewStore = createListStore<VenueReview>("ra-prototype-reviews");
export const useMyReviews = reviewStore.use;
export const saveReview = reviewStore.put;
export function useVenueReviews(): VenueReview[] {
  const mine = reviewStore.use();
  return useMemo(() => [...sampleReviews, ...mine], [mine]);
}

/* ---------- Reschedule ---------- */

export interface Reschedule {
  /** The schedule item id. */
  id: string;
  start: string;
  end: string;
  courtId: string;
  /** New full price minus the old one; positive is paid now, negative is refunded. */
  priceDelta: number;
}
const rescheduleStore = createListStore<Reschedule>("ra-prototype-reschedules");
export const useReschedules = rescheduleStore.use;
export const saveReschedule = rescheduleStore.put;

/* ---------- Clinic passes ---------- */

export interface OwnedPass {
  id: string;
  productId: string;
  sessions: number;
  used: number;
  expires: string;
}
const passStore = createListStore<OwnedPass>("ra-prototype-passes");
export const useMyPasses = passStore.use;
export function buyPass(product: PassProduct, code: string): OwnedPass {
  const expires = new Date(new Date(PROTOTYPE_NOW).getTime() + product.validDays * 86_400_000).toISOString();
  const pass = { id: `pass-${code}`, productId: product.id, sessions: product.sessions, used: 0, expires };
  passStore.add(pass);
  return pass;
}
export const updatePass = passStore.put;

/** The pass with sessions left that runs out first. */
export function activePass(passes: OwnedPass[]): OwnedPass | undefined {
  return passes
    .filter((p) => p.used < p.sessions && p.expires > PROTOTYPE_NOW)
    .sort((a, b) => a.expires.localeCompare(b.expires))[0];
}

/* ---------- Waitlists ---------- */

export interface WaitlistEntry {
  id: string;
  kind: "clinic" | "court";
  /** Clinic id, or venue:start:minutes for a court slot. */
  refId: string;
  venueId: string;
  start: string;
  end: string;
  title: string;
  position: number;
}
const waitlistStore = createListStore<WaitlistEntry>("ra-prototype-waitlist");
export const useWaitlist = waitlistStore.use;
export const joinWaitlist = waitlistStore.put;
export const leaveWaitlist = waitlistStore.remove;

/* ---------- Coach payout account ---------- */

export interface PayoutAccount {
  id: "me";
  bank: string;
  holder: string;
  /** Only the last four digits are kept on the device. */
  last4: string;
}
const payoutAccountStore = createListStore<PayoutAccount>("ra-prototype-payout-account");
export const usePayoutAccount = (): PayoutAccount | undefined => payoutAccountStore.use()[0];
export const savePayoutAccount = (a: Omit<PayoutAccount, "id">) => payoutAccountStore.put({ id: "me", ...a });

/* ---------- Photos for venues, courts, clinics, classes, the academy, mabar and sparring ---------- */

export type PhotoKind = "venue" | "court" | "clinic" | "program" | "academy" | "mabar" | "sparring" | "competition";
/** Photos of one thing; the first is the cover. */
export interface PhotoSet {
  id: string;
  photos: string[];
}
export const MAX_PHOTOS = 6;

const photoStore = createListStore<PhotoSet>("ra-prototype-photos");
const photoKey = (kind: PhotoKind, refId: string) => `${kind}:${refId}`;
const NO_PHOTOS: string[] = [];

export const usePhotoSets = photoStore.use;

export function usePhotos(kind: PhotoKind, refId: string): string[] {
  const sets = photoStore.use();
  const key = photoKey(kind, refId);
  return sets.find((s) => s.id === key)?.photos ?? NO_PHOTOS;
}

/** False when the device storage is full; nothing is changed then. */
export function savePhotos(kind: PhotoKind, refId: string, photos: string[]): boolean {
  const id = photoKey(kind, refId);
  try {
    if (photos.length === 0) photoStore.remove(id);
    else photoStore.put({ id, photos: photos.slice(0, MAX_PHOTOS) });
    return true;
  } catch {
    return false;
  }
}

/* ---------- Mabar the player hosts ---------- */

export interface HostedMabar extends ListingInfo {
  id: string;
  venueId: string;
  courtId: string;
  start: string;
  end: string;
  type: "friendly" | "competitive";
  ratingMin: number;
  ratingMax: number;
  pricePerPlayer: number;
}
const hostedStore = createListStore<HostedMabar>("ra-prototype-hosted-mabar");
export const useHostedMabar = hostedStore.use;
export const addHostedMabar = hostedStore.add;
export const removeHostedMabar = hostedStore.remove;

/* ---------- Competitions people organise (sample ones can be edited too) ---------- */

const tournamentStore = createListStore<Tournament>("ra-prototype-tournaments");

export function useTournaments(): Tournament[] {
  const stored = tournamentStore.use();
  return useMemo(
    () => [...sampleTournaments.filter((x) => !stored.some((s) => s.id === x.id)), ...stored],
    [stored],
  );
}
export function useTournament(id: string | null): Tournament | undefined {
  return useTournaments().find((x) => x.id === id);
}
export const saveTournament = tournamentStore.put;
/** Removes a competition the user created. For a sample it only drops local changes. */
export function deleteTournament(id: string) {
  tournamentStore.remove(id);
}

/* ---------- Following people ---------- */

/** Changes on top of the sample follows: on = follow, off = unfollow. */
interface FollowChange {
  id: string;
  on: boolean;
}
const followStore = createListStore<FollowChange>("ra-prototype-follows");

export function useFollows(): Follow[] {
  const changes = followStore.use();
  return useMemo(() => {
    const map = new Map(sampleFollows.map((f) => [`${f.from}>${f.to}`, f]));
    for (const c of changes) {
      const [from, to] = c.id.split(">");
      if (c.on) map.set(c.id, { from, to });
      else map.delete(c.id);
    }
    return [...map.values()];
  }, [changes]);
}

export function setFollow(from: string, to: string, on: boolean) {
  if (from === to) return;
  followStore.put({ id: `${from}>${to}`, on });
}

/* ---------- Venue locations and new venue registrations ---------- */

export interface VenueLocation {
  /** Venue id. */
  id: string;
  address: string;
  lat: number;
  lng: number;
}
const venueLocationStore = createListStore<VenueLocation>("ra-prototype-venue-locations");
export const saveVenueLocation = venueLocationStore.put;

/** The owner's saved pin and address, or the venue's own coordinates and area. */
export function useVenueLocation(venueId: string): VenueLocation | null {
  const saved = venueLocationStore.use().find((l) => l.id === venueId);
  const v = venueById(venueId);
  if (saved) return saved;
  return v ? { id: v.id, address: v.area, lat: v.lat, lng: v.lng } : null;
}

export interface VenueApplication {
  id: string;
  name: string;
  address: string;
  cityId: string;
  lat: number;
  lng: number;
  courts: number;
  courtType: "indoor" | "outdoor" | "panoramic";
  openHour: number;
  closeHour: number;
  offPeakPerHour: number;
  peakPerHour: number;
  submittedAt: string;
}
const applicationStore = createListStore<VenueApplication>("ra-prototype-venue-applications");
export const useVenueApplications = applicationStore.use;
export const addVenueApplication = applicationStore.add;
export const removeVenueApplication = applicationStore.remove;

/** Players who joined a hosted mabar. */
interface MabarJoin {
  id: string;
  mabarId: string;
  playerId: string;
}
const mabarJoinStore = createListStore<MabarJoin>("ra-prototype-mabar-joins");
export const useMabarJoins = mabarJoinStore.use;
export function joinHostedMabar(mabarId: string, playerId: string) {
  mabarJoinStore.put({ id: `${mabarId}:${playerId}`, mabarId, playerId });
}

/* ---------- Start button position ---------- */

/** Where the player dragged the floating Start button: the screen edge it snapped to and its height as a share of the viewport. */
export interface FabPosition {
  id: "start";
  side: "left" | "right";
  top: number;
}
const fabStore = createListStore<FabPosition>("raket.fabPosition");
export function useFabPosition(): FabPosition | undefined {
  return fabStore.use()[0];
}
export function saveFabPosition(side: FabPosition["side"], top: number) {
  fabStore.put({ id: "start", side, top: Math.min(1, Math.max(0, top)) });
}
export function resetFabPosition() {
  fabStore.remove("start");
}
