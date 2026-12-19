"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ME, cities, clinics as sampleClinics, distanceKm, venueById, venues, type CityId, type Clinic, type LevelId, type Program, type ScheduleItem } from "./data";
import { resolvePolicy, type PaymentPolicy, type VenuePaymentSettings } from "./policy";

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

export interface ProfilePhoto {
  id: "me";
  dataUrl: string;
}
const profilePhotoStore = createListStore<ProfilePhoto>("ra-prototype-profile-photo");
export const useProfilePhoto = (): string | undefined => profilePhotoStore.use()[0]?.dataUrl;
export const saveProfilePhoto = (dataUrl: string) => profilePhotoStore.put({ id: "me", dataUrl });
export const clearProfilePhoto = () => profilePhotoStore.remove("me");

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
