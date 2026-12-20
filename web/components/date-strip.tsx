"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { addDays } from "@/lib/data";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

/** Last day of the month after the one `date` is in. */
function endOfNextMonth(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * A row of day pills with the month above and arrows to scroll. The selected day gets a
 * thick outline. Days are local dates (YYYY-MM-DD); noon UTC keeps the weekday right in WIB to WIT.
 */
export function DateStrip({
  days,
  value,
  onChange,
  label,
  timeZone = "Asia/Jakarta",
  fullCalendar = true,
}: {
  days: string[];
  value: string;
  onChange: (date: string) => void;
  label: string;
  timeZone?: string;
  /** Offer a two-month calendar under the strip; off where the allowed range is short. */
  fullCalendar?: boolean;
}) {
  const [calOpen, setCalOpen] = useState(false);
  // A day picked from the calendar beyond the strip extends the strip up to it.
  const stripDays = value > days[days.length - 1] ? daysBetween(days[0], value) : days;
  const { t, locale } = useI18n();
  const strip = useRef<HTMLDivElement>(null);
  const intl = locale === "id" ? "id-ID" : "en-GB";
  const at = (d: string) => new Date(`${d}T05:00:00Z`);
  const weekday = new Intl.DateTimeFormat(intl, { weekday: "short", timeZone });
  const monthYear = new Intl.DateTimeFormat(intl, { month: "long", year: "numeric", timeZone });
  const full = new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long", timeZone });

  // Keep the chosen day in view when it changes from outside (e.g. a link with ?date=).
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);

  const scroll = (dir: 1 | -1) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div className="date-strip">
      <div className="date-strip-head">
        <p className="date-strip-month">{monthYear.format(at(value))}</p>
        <div className="date-strip-arrows">
          <button type="button" className="icon-btn" aria-label={t("dateStrip.earlier")} onClick={() => scroll(-1)}>
            <Icon name="arrowLeft" />
          </button>
          <button type="button" className="icon-btn" aria-label={t("dateStrip.later")} onClick={() => scroll(1)}>
            <Icon name="arrowRight" />
          </button>
        </div>
      </div>
      <div className="date-strip-days" ref={strip} role="group" aria-label={label}>
        {stripDays.map((d) => (
          <button
            key={d}
            type="button"
            className="date-pill"
            aria-pressed={d === value}
            aria-label={full.format(at(d))}
            onClick={() => onChange(d)}
          >
            <span className="date-pill-wd" aria-hidden="true">
              {weekday.format(at(d)).replace(".", "")}
            </span>
            <span className="date-pill-day num" aria-hidden="true">
              {Number(d.slice(8))}
            </span>
          </button>
        ))}
      </div>
      {fullCalendar ? (
        <>
          <button type="button" className="btn btn-ghost btn-small date-strip-all" onClick={() => setCalOpen(true)}>
            <Icon name="calendar" />
            {t("dateStrip.allDates")}
          </button>
          <Dialog open={calOpen} onClose={() => setCalOpen(false)} title={t("dateStrip.pickDate")}>
            <MonthGrid
              min={days[0]}
              max={endOfNextMonth(days[0])}
              value={value}
              timeZone={timeZone}
              onPick={(d) => {
                onChange(d);
                setCalOpen(false);
              }}
            />
          </Dialog>
        </>
      ) : null}
    </div>
  );
}

/** This month and next as Monday-first grids; days before `min` or after `max` are disabled. */
function MonthGrid({
  min,
  max,
  value,
  timeZone,
  onPick,
}: {
  min: string;
  max: string;
  value: string;
  timeZone: string;
  onPick: (date: string) => void;
}) {
  const { locale } = useI18n();
  const intl = locale === "id" ? "id-ID" : "en-GB";
  const at = (d: string) => new Date(`${d}T05:00:00Z`);
  const monthYear = new Intl.DateTimeFormat(intl, { month: "long", year: "numeric", timeZone });
  const full = new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long", timeZone });
  const wdShort = new Intl.DateTimeFormat(intl, { weekday: "short", timeZone });
  // 2026-12-21 is a Monday: the header row starts there.
  const headers = Array.from({ length: 7 }, (_, i) => wdShort.format(at(addDays("2026-12-21", i))).replace(".", ""));
  const firsts = [`${min.slice(0, 7)}-01`, `${max.slice(0, 7)}-01`];

  return (
    <div className="month-grids">
      {firsts.map((first) => {
        const lead = (at(first).getUTCDay() + 6) % 7;
        const last = endOfNextMonth(addDays(first, -1));
        const cells = daysBetween(first, last);
        return (
          <section key={first} className="month-grid" aria-label={monthYear.format(at(first))}>
            <p className="date-strip-month">{monthYear.format(at(first))}</p>
            <div className="month-grid-days">
              {headers.map((h) => (
                <span key={h} className="month-grid-wd" aria-hidden="true">
                  {h}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`pad-${i}`} aria-hidden="true" />
              ))}
              {cells.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="month-day num"
                  aria-pressed={d === value}
                  aria-label={full.format(at(d))}
                  disabled={d < min || d > max}
                  onClick={() => onPick(d)}
                >
                  {Number(d.slice(8))}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
