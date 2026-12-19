import type { CancellationTier, PaymentPolicy } from "@/lib/policy";

type T = (key: string, vars?: Record<string, string | number>) => string;

export function hoursText(t: T, n: number): string {
  return t(n === 1 ? "policy.hoursOne" : "policy.hoursMany", { n });
}

/** "24 hours or more before play", "6 to 24 hours before play", "Under 6 hours before play". */
export function tierLabel(t: T, tiers: CancellationTier[], i: number): string {
  const tier = tiers[i];
  if (tiers.length === 1) return t("policy.tierAny");
  if (i === 0) return t("policy.tierEarly", { hours: hoursText(t, tier.hoursBefore) });
  const upper = tiers[i - 1].hoursBefore;
  if (tier.hoursBefore === 0) return t("policy.tierLate", { hours: hoursText(t, upper) });
  return t("policy.tierMid", { from: tier.hoursBefore, to: hoursText(t, upper) });
}

/** The latest point before play that still gives some money back, or null if no tier refunds. */
export function lastRefundHours(tiers: CancellationTier[]): number | null {
  const refunding = tiers.filter((x) => x.refundBp > 0);
  return refunding.length ? refunding[refunding.length - 1].hoursBefore : null;
}

/** "until play starts" or "until 3 hours before play". */
export function dueText(t: T, minutesBefore: number): string {
  return minutesBefore === 0 ? t("policy.dueAtStart") : t("policy.dueBefore", { hours: hoursText(t, minutesBefore / 60) });
}

/** Shown under a split payment: when the other shares are due and what happens if one is not paid. */
export function splitTerms(t: T, policy: PaymentPolicy): string {
  return `${t("policy.othersPay", { due: dueText(t, policy.splitDueMinutesBefore) })} ${t(`policy.unpaid.${policy.unpaidShare}`)}`;
}
