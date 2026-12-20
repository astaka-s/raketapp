/**
 * Payment policy: every money rule that may change lives here as data, not in
 * the screens. Two layers, matching how the real app should store them:
 *
 * 1. PLATFORM_POLICY: set by the platform (Super Admin). Venues cannot change it.
 * 2. Venue settings: each venue overrides the fields in VenuePaymentSettings
 *    (stored per venue on the server later; localStorage in the prototype).
 *
 * The backend should keep the same shape so the web and Android apps only
 * render what the API returns.
 */

export interface CancellationTier {
  /** Applies when the player cancels at least this many hours before start. */
  hoursBefore: number;
  /** Basis points of the amount paid: 10000 = 100%. */
  refundBp: number;
}

/** How a basis-point share is rounded to whole rupiah. The rest goes to the venue. */
export type RoundingMode = "floor" | "nearest" | "ceil";

/** What happens when a split share is still unpaid at the deadline. */
export type UnpaidShareRule = "organiser_pays" | "booking_cancelled";

export interface PlatformPolicy {
  /** BK-2: how long a slot is held while the player pays. */
  holdMinutes: number;
  /** BK-3: number of shares in a split payment. */
  splitPlayers: number;
  rounding: RoundingMode;
  /** CO-6: the platform's share of a coach's clinic fees, in basis points. */
  coachCommissionBp: number;
  /** BK-6: how long the first person on a waitlist has to take a freed place. */
  waitlistOfferMinutes: number;
}

export interface VenuePaymentSettings {
  /** Other players can pay their share until this many minutes before start; 0 = until the game starts. */
  splitDueMinutesBefore: number;
  unpaidShare: UnpaidShareRule;
  /** Sorted from the most hours before start to the least; the last tier is 0 hours. */
  cancellationTiers: CancellationTier[];
}

export type PaymentPolicy = PlatformPolicy & VenuePaymentSettings;

export const PLATFORM_POLICY: PlatformPolicy = {
  holdMinutes: 5,
  splitPlayers: 4,
  rounding: "floor",
  coachCommissionBp: 1_000,
  waitlistOfferMinutes: 120,
};

/** Used for any venue that has not set its own rules. */
export const DEFAULT_VENUE_SETTINGS: VenuePaymentSettings = {
  splitDueMinutesBefore: 0,
  unpaidShare: "organiser_pays",
  cancellationTiers: [
    { hoursBefore: 24, refundBp: 10_000 },
    { hoursBefore: 6, refundBp: 5_000 },
    { hoursBefore: 0, refundBp: 0 },
  ],
};

/** Choices offered on the venue settings screen. */
export const SPLIT_DUE_OPTIONS = [0, 60, 180, 1440] as const;
export const UNPAID_SHARE_RULES: UnpaidShareRule[] = ["organiser_pays", "booking_cancelled"];

export function resolvePolicy(...layers: Array<Partial<VenuePaymentSettings> | undefined>): PaymentPolicy {
  const settings = Object.assign({}, DEFAULT_VENUE_SETTINGS, ...layers.filter(Boolean)) as VenuePaymentSettings;
  return { ...PLATFORM_POLICY, ...settings };
}

export type TierError = "empty" | "last_not_zero" | "hours_order" | "refund_range" | "refund_order";

/**
 * A tier list is valid when hours strictly decrease to a final 0-hour tier and
 * the refund never grows as the game gets closer.
 */
export function validateTiers(tiers: CancellationTier[]): TierError | null {
  if (tiers.length === 0) return "empty";
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    if (!Number.isInteger(t.refundBp) || t.refundBp < 0 || t.refundBp > 10_000) return "refund_range";
    if (!Number.isInteger(t.hoursBefore) || t.hoursBefore < 0) return "hours_order";
    if (i > 0 && t.hoursBefore >= tiers[i - 1].hoursBefore) return "hours_order";
    if (i > 0 && t.refundBp > tiers[i - 1].refundBp) return "refund_order";
  }
  if (tiers.at(-1)!.hoursBefore !== 0) return "last_not_zero";
  return null;
}
