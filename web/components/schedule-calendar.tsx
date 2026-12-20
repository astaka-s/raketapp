"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { TODAY, atLocal, nextDays } from "@/lib/data";
import { formatLongDate } from "@/lib/format";
import { Dialog } from "./dialog";
import { GAME_KINDS, TRAINING_KINDS, UpcomingList, itemDate, useSchedule } from "./upcoming";

const DAYS = 14;
const TZ = "Asia/Jakarta";

/** Games and training for the next 14 days. A date with something on it opens its details. */
export function ScheduleCalendar() {
  const { t, locale } = useI18n();
  const items = useSchedule();
  const [openDate, setOpenDate] = useState<string | null>(null);
  const days = nextDays(DAYS);
  const intl = locale === "id" ? "id-ID" : "en-GB";
  // Noon local time keeps the date the same in every Indonesian time zone.
  const noon = (d: string) => atLocal(d, 12, 7);
  const weekday = new Intl.DateTimeFormat(intl, { weekday: "short", timeZone: TZ });
  const month = new Intl.DateTimeFormat(intl, { month: "short", timeZone: TZ });

  const counts = (d: string) => {
    const onDay = items.filter((i) => itemDate(i) === d);
    return {
      games: onDay.filter((i) => GAME_KINDS.includes(i.kind)).length,
      training: onDay.filter((i) => TRAINING_KINDS.includes(i.kind)).length,
    };
  };

  return (
    <>
      <ol className="mcal" aria-label={t("calendar14.label")}>
        {days.map((d, i) => {
          const { games, training } = counts(d);
          const day = Number(d.slice(8));
          const showMonth = i === 0 || day === 1;
          const parts = [
            games ? t("calendar14.games", { n: games }) : "",
            training ? t("calendar14.training", { n: training }) : "",
          ].filter(Boolean);
          const content = (
            <>
              <span className="mcal-wd">{weekday.format(new Date(noon(d)))}</span>
              <span className="mcal-day num">{day}</span>
              <span className="mcal-month">{showMonth ? month.format(new Date(noon(d))) : " "}</span>
              <span className="mcal-marks" aria-hidden="true">
                {games ? <span className="mcal-mark mcal-mark-game" /> : null}
                {training ? <span className="mcal-mark mcal-mark-training" /> : null}
              </span>
            </>
          );
          return (
            <li key={d}>
              {parts.length ? (
                <button
                  type="button"
                  className="mcal-cell"
                  data-today={d === TODAY || undefined}
                  aria-label={`${formatLongDate(noon(d), TZ, locale)}: ${parts.join(", ")}`}
                  onClick={() => setOpenDate(d)}
                >
                  {content}
                </button>
              ) : (
                <div className="mcal-cell" data-empty="true" data-today={d === TODAY || undefined}>
                  <span className="sr-only">
                    {formatLongDate(noon(d), TZ, locale)}: {t("calendar14.free")}
                  </span>
                  <span aria-hidden="true" className="mcal-inner">
                    {content}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mcal-legend small muted">
        <span>
          <span className="mcal-mark mcal-mark-game" aria-hidden="true" /> {t("calendar14.legendGame")}
        </span>
        <span>
          <span className="mcal-mark mcal-mark-training" aria-hidden="true" /> {t("calendar14.legendTraining")}
        </span>
      </p>
      <Dialog
        open={openDate !== null}
        onClose={() => setOpenDate(null)}
        title={openDate ? formatLongDate(noon(openDate), TZ, locale) : ""}
      >
        {openDate ? <UpcomingList date={openDate} /> : null}
      </Dialog>
    </>
  );
}
