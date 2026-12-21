import { intlLocale, type Locale } from "@/i18n/config";

/** Amounts are integer rupiah (AGENTS.md: money is integers). */
/**
 * "Rp 300.000" in Indonesian, "Rp 300,000" in English. Built by hand rather than with the
 * currency style, because engines disagree on the space after "Rp" (Safari drops it), and
 * a server/browser difference breaks hydration.
 */
export function formatIdr(amount: number, locale: Locale): string {
  const n = new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 0 }).format(Math.abs(amount));
  return `${amount < 0 ? "−" : ""}Rp\u00a0${n}`;
}

/** Ratings are stored in hundredths (262 = 2.62) and shown with one decimal. */
export function formatRating(hundredths: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(hundredths / 100);
}

export function formatPercent(value: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], { style: "percent", maximumFractionDigits: 0 }).format(
    value,
  );
}

/** Times are UTC instants; every venue shows them in its own time zone. */
export function formatTime(iso: string, timeZone: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}

export function formatDay(iso: string, timeZone: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone,
  }).format(new Date(iso));
}

export function formatLongDate(iso: string, timeZone: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(new Date(iso));
}

export function formatTzName(timeZone: string, locale: Locale): string {
  const parts = new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone,
    timeZoneName: "short",
  }).formatToParts(new Date("2026-12-21T00:00:00Z"));
  return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

export function initials(name: string): string {
  return name
    .replace(/^Coach\s+/, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
