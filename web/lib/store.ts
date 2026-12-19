"use client";

import { useMemo, useSyncExternalStore } from "react";
import { venueById, type Program, type ScheduleItem } from "./data";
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
