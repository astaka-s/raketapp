"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { PhotoButton, PhotoCover } from "./entity-photos";
import { COACH_ME, courtById, programs, venueById } from "@/lib/data";
import { formatDay, formatIdr } from "@/lib/format";
import { useAddedPrograms } from "@/lib/store";
import { weekdayName } from "./program-list";
import { EmptyState } from "./states";

/** The coach's routine classes: a fixed weekly slot at one venue for a whole term. */
export function CoachClasses() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const createdId = params.get("created");
  const added = useAddedPrograms();
  const mine = [...programs, ...added].filter((p) => p.coachIds.includes(COACH_ME));
  const created = mine.find((p) => p.id === createdId);

  return (
    <div className="stack-lg">
      {created ? (
        <p className="notice" role="status">
          {t("coachClasses.created", {
            name: created.name,
            venue: venueById(created.venueId)?.name ?? "",
            court: courtById(created.courtId)?.name ?? "",
          })}
        </p>
      ) : null}
      {mine.length === 0 ? (
        <EmptyState
          title={t("coachClasses.noneTitle")}
          body={t("coachClasses.noneBody")}
          action={
            <Link href={`/${locale}/coach/classes/new`} className="btn btn-primary btn-small">
              {t("coachClasses.create")}
            </Link>
          }
        />
      ) : (
        <ul className="list clinic-list">
          {mine.map((p) => {
            const v = venueById(p.venueId)!;
            return (
              <li key={p.id} className="clinic-row">
                <div className="stack-sm">
                  <PhotoCover kind="program" refId={p.id} alt={p.name} />
                  <p className="label muted">
                    {t(`levels.${p.level}`)} · {t(`programs.ages.${p.ageGroup}`)}
                  </p>
                  <h3 className="h3">{p.name}</h3>
                  <p className="small">
                    {p.schedule
                      .map((s) => `${weekdayName(s.weekday, locale)} ${String(s.startHour).padStart(2, "0")}.00, ${t("common.minutes", { n: s.minutes })}`)
                      .join(" · ")}{" "}
                    · {v.name}, {t("common.court")} {courtById(p.courtId)?.name}
                  </p>
                  <p className="small muted">
                    {t("programs.term", {
                      start: formatDay(`${p.termStart}T05:00:00Z`, v.timezone, locale),
                      end: formatDay(`${p.termEnd}T05:00:00Z`, v.timezone, locale),
                      n: p.totalSessions,
                    })}
                  </p>
                </div>
                <div className="clinic-action">
                  <p className="num">{t("coachClasses.enrolled", { n: p.enrolled, cap: p.capacity })}</p>
                  <p className="small muted">{formatIdr(p.fee, locale)}</p>
                  <PhotoButton kind="program" refId={p.id} label={p.name} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
