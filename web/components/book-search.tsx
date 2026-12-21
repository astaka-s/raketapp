"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMyArea } from "@/lib/store";
import { AreaNote } from "./area-note";
import { useI18n } from "@/i18n/client";
import { PhotoCover } from "./entity-photos";
import {
  PROTOTYPE_NOW,
  addMinutes,
  atLocal,
  courtsOf,
  isCourtFree,
  nextDays,
  venues,
  type CourtType,
} from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { EmptyState } from "./states";
import { DateStrip } from "./date-strip";
import { VenueRatingBadge } from "./venue-rating";
import { Segmented } from "./filters";

const DURATIONS = [60, 90, 120] as const;
const TYPES: CourtType[] = ["indoor", "outdoor", "panoramic"];
/** Start times shown on a venue card before "more". */
const MAX_TIMES = 7;

export function freeStarts(venueId: string, date: string, minutes: number, types: CourtType[]) {
  const venue = venues.find((v) => v.id === venueId)!;
  const out: Array<{ hour: number; courtIds: string[] }> = [];
  for (let h = venue.openHour; h + minutes / 60 <= venue.closeHour; h++) {
    const start = atLocal(date, h, venue.utcOffsetHours);
    if (start <= PROTOTYPE_NOW) continue;
    const end = addMinutes(start, minutes);
    const courtIds = courtsOf(venueId)
      .filter((c) => types.length === 0 || types.includes(c.type))
      .filter((c) => isCourtFree(c.id, start, end))
      .map((c) => c.id);
    if (courtIds.length) out.push({ hour: h, courtIds });
  }
  return out;
}

export function BookSearch() {
  const { t, locale } = useI18n();
  const days = nextDays(14);
  const [date, setDate] = useState(days[0]);
  const [minutes, setMinutes] = useState<number>(90);
  const [courtType, setCourtType] = useState<CourtType | "all">("all");
  const types = useMemo<CourtType[]>(() => (courtType === "all" ? [] : [courtType]), [courtType]);
  const { venueIds: nearIds, distance } = useMyArea();

  const results = useMemo(
    () =>
      // Only venues in the player's area (account setting), nearest first.
      nearIds
        .map((id) => venues.find((v) => v.id === id)!)
        .filter((v) => types.length === 0 || courtsOf(v.id).some((c) => types.includes(c.type)))
        .map((v) => ({ venue: v, starts: freeStarts(v.id, date, minutes, types) })),
    [date, minutes, types, nearIds],
  );

  const reset = () => setCourtType("all");

  const withSlots = results.filter((r) => r.starts.length).length;
  const dayLabel = formatDay(`${date}T05:00:00Z`, "Asia/Jakarta", locale);

  return (
    <div className="book-layout">
      <div className="stack-lg book-controls">
        <section className="panel stack" aria-labelledby="when-heading">
          <h2 id="when-heading" className="h3 step-title">
            <span className="step-num" aria-hidden="true">1</span>
            {t("book.whenTitle")}
          </h2>
          <DateStrip days={days} value={date} onChange={setDate} label={t("book.date")} />
          <Segmented
            full
            label={t("book.duration")}
            value={minutes}
            onChange={setMinutes}
            options={DURATIONS.map((d) => ({ value: d, label: t("common.minutes", { n: d }) }))}
          />
          {nearIds.length ? (
            <p className="book-live small" aria-live="polite">
              <span>{t("book.results", { count: withSlots })}</span>{" "}
              <a href="#results-heading">{t("book.seeResults")}</a>
            </p>
          ) : null}
        </section>

        <section className="panel stack" aria-labelledby="court-heading">
          <h2 id="court-heading" className="h3 step-title">
            <span className="step-num" aria-hidden="true">2</span>
            {t("book.courtType")}
          </h2>
          <Segmented
            full
            label={t("book.courtType")}
            value={courtType}
            onChange={setCourtType}
            options={(["all", ...TYPES] as const).map((x) => ({ value: x, label: x === "all" ? t("filters.all") : t(`courtTypes.${x}`) }))}
          />
        </section>
      </div>

      <section className="stack" aria-labelledby="results-heading">
        <div className="stack-sm">
          <h2 id="results-heading" className="h3 step-title">
            <span className="step-num" aria-hidden="true">3</span>
            {t("book.resultsTitle", { date: dayLabel })}
          </h2>
          <p className="small muted">
            {t("common.minutes", { n: minutes })} · <AreaNote inline />
          </p>
        </div>
        {nearIds.length === 0 ? (
          <EmptyState
            title={t("account.noAreaTitle")}
            body={t("account.noAreaBody")}
            action={
              <Link href={`/${locale}/player/account`} className="btn btn-ghost btn-small">
                {t("account.changeLocation")}
              </Link>
            }
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={t("book.noVenuesTitle")}
            body={t("book.noVenuesBody")}
            action={
              <button type="button" className="btn btn-ghost btn-small" onClick={reset}>
                {t("book.resetFilters")}
              </button>
            }
          />
        ) : (
          // Keyed by the search so the list fades in again and the change is visible.
          <ul key={`${date}-${minutes}-${courtType}`} className="venue-results">
            {results.map(({ venue, starts }) => {
              const shown = starts.slice(0, MAX_TIMES);
              const href = `/${locale}/player/book/${venue.id}?date=${date}&minutes=${minutes}`;
              return (
                <li key={venue.id} className="venue-card" data-full={starts.length === 0 || undefined}>
                  <PhotoCover kind="venue" refId={venue.id} alt={venue.name} />
                  <div className="venue-card-body stack-sm">
                  <div className="row-between">
                    <div>
                      <h3 className="h3">{venue.name}</h3>
                      <p className="small muted">
                        {venue.area} · {t("account.kmAway", { km: Math.max(1, Math.round(distance[venue.id])) })}
                      </p>
                      <VenueRatingBadge venueId={venue.id} />
                    </div>
                    <p className="num">{t("book.fromPerHour", { amount: formatIdr(venue.offPeakPerHour, locale) })}</p>
                  </div>
                  {starts.length ? (
                    <div className="stack-sm">
                      <p className="small">
                        {t("book.freeOn", { count: starts.length, tz: formatTzName(venue.timezone, locale) })}
                      </p>
                      <ul className="time-chips" aria-label={t("book.freeTimesLabel", { venue: venue.name })}>
                        {shown.map((s) => (
                          <li key={s.hour}>
                            <Link href={`${href}&hour=${s.hour}`} className="chip">
                              {formatTime(atLocal(date, s.hour, venue.utcOffsetHours), venue.timezone, locale)}
                            </Link>
                          </li>
                        ))}
                        <li>
                          <Link href={href} className="chip chip-quiet">
                            {starts.length > MAX_TIMES ? t("book.moreTimes", { n: starts.length - MAX_TIMES }) : t("book.seeSlots")}
                          </Link>
                        </li>
                      </ul>
                    </div>
                  ) : (
                    <p className="small muted">{t("book.fullThatDay")}</p>
                  )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
