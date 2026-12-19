"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMyArea } from "@/lib/store";
import { AreaNote } from "./area-note";
import { useI18n } from "@/i18n/client";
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
import { formatDay, formatIdr, formatTzName } from "@/lib/format";
import { EmptyState } from "./states";

const DURATIONS = [60, 90, 120] as const;
const TYPES: CourtType[] = ["indoor", "outdoor", "panoramic"];
const PRICE_CAPS = [0, 300_000, 400_000] as const;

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
  const days = nextDays(7);
  const [date, setDate] = useState(days[0]);
  const [minutes, setMinutes] = useState<number>(90);
  const [types, setTypes] = useState<CourtType[]>([]);
  const [cap, setCap] = useState<number>(0);
  const { venueIds: nearIds, distance } = useMyArea();

  const results = useMemo(
    () =>
      // Only venues in the player's area (account setting), nearest first.
      nearIds
        .map((id) => venues.find((v) => v.id === id)!)
        .filter((v) => cap === 0 || v.offPeakPerHour <= cap)
        .filter((v) => types.length === 0 || courtsOf(v.id).some((c) => types.includes(c.type)))
        .map((v) => ({ venue: v, starts: freeStarts(v.id, date, minutes, types) })),
    [date, minutes, types, cap, nearIds],
  );

  const toggleType = (type: CourtType) =>
    setTypes((cur) => (cur.includes(type) ? cur.filter((x) => x !== type) : [...cur, type]));

  const reset = () => {
    setTypes([]);
    setCap(0);
  };

  return (
    <div className="split split-rev">
      <form className="stack-lg" aria-label={t("book.filters")} onSubmit={(e) => e.preventDefault()}>
        <fieldset className="stack-sm">
          <legend>{t("book.date")}</legend>
          <div className="chips">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                className="chip chip-day"
                aria-pressed={d === date}
                onClick={() => setDate(d)}
              >
                {formatDay(`${d}T05:00:00Z`, "Asia/Jakarta", locale)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="stack-sm">
          <legend>{t("book.duration")}</legend>
          <div className="chips">
            {DURATIONS.map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={d === minutes} onClick={() => setMinutes(d)}>
                {t("common.minutes", { n: d })}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="stack-sm">
          <legend>{t("book.courtType")}</legend>
          <div className="chips">
            {TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className="chip"
                aria-pressed={types.includes(type)}
                onClick={() => toggleType(type)}
              >
                {t(`courtTypes.${type}`)}
              </button>
            ))}
          </div>
          <p className="hint">{t("book.courtTypeHint")}</p>
        </fieldset>
        <div className="field">
          <label htmlFor="price-cap">{t("book.priceCap")}</label>
          <select id="price-cap" className="select" value={cap} onChange={(e) => setCap(Number(e.target.value))}>
            {PRICE_CAPS.map((c) => (
              <option key={c} value={c}>
                {c === 0 ? t("book.anyPrice") : t("book.upTo", { amount: formatIdr(c, locale) })}
              </option>
            ))}
          </select>
        </div>
      </form>

      <section className="stack" aria-labelledby="results-heading" aria-live="polite">
        <h2 id="results-heading" className="h2">
          {t("book.results", { count: results.filter((r) => r.starts.length).length })}
        </h2>
        <AreaNote />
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
          <ul className="list">
            {results.map(({ venue, starts }) => (
              <li key={venue.id} className="stack-sm">
                <div className="row-between">
                  <div>
                    <h3 className="h2">{venue.name}</h3>
                    <p className="muted">
                      {venue.area} · {formatTzName(venue.timezone, locale)} ·{" "}
                      {t("account.kmAway", { km: Math.max(1, Math.round(distance[venue.id])) })}
                    </p>
                  </div>
                  <p className="num" style={{ fontSize: "1.2rem" }}>
                    {t("book.fromPerHour", { amount: formatIdr(venue.offPeakPerHour, locale) })}
                  </p>
                </div>
                <p className="small">
                  {courtsOf(venue.id)
                    .map((c) => `${t("common.court")} ${c.name}: ${t(`courtTypes.${c.type}`)}`)
                    .join(" · ")}
                </p>
                {starts.length ? (
                  <div className="row-between">
                    <p>
                      {t("book.freeStarts", {
                        count: starts.length,
                        first: `${String(starts[0].hour).padStart(2, "0")}.00`,
                      })}
                    </p>
                    <Link
                      href={`/${locale}/player/book/${venue.id}?date=${date}&minutes=${minutes}`}
                      className="btn btn-secondary btn-small"
                    >
                      {t("book.seeSlots")}
                    </Link>
                  </div>
                ) : (
                  <p className="muted">{t("book.fullThatDay")}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
