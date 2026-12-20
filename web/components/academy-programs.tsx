"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { PhotoButton } from "./entity-photos";
import { LEVELS, TODAY, coachById, programs, venueById, type LevelId } from "@/lib/data";
import { formatDay, formatIdr, formatPercent } from "@/lib/format";
import { useAddedPrograms } from "@/lib/store";
import { weekdayName } from "./program-list";
import { EmptyState } from "./states";

/** Academy admin: every program this term, ordered by what needs a decision (AC-4, AC-6). */
export function AcademyPrograms() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const createdId = params.get("created");
  const added = useAddedPrograms();
  const all = [...programs, ...added];
  const [level, setLevel] = useState<LevelId | "all">("all");
  const list = all.filter((p) => level === "all" || p.level === level);

  const needsAction = all.filter((p) => p.waitlist > 0 || (p.termStart > TODAY && p.enrolled / p.capacity < 0.5));

  return (
    <div className="stack-xl">
      {createdId ? (
        <p className="notice" role="status">
          {t("academy.created", { name: all.find((p) => p.id === createdId)?.name ?? "" })}
        </p>
      ) : null}

      <section className="stack" aria-labelledby="action-heading">
        <h2 id="action-heading" className="h2">
          {t("academy.needsAction")}
        </h2>
        {needsAction.length === 0 ? (
          <p className="state muted">{t("academy.nothingNeeded")}</p>
        ) : (
          <ul className="list">
            {needsAction.map((p) => (
              <li key={p.id} className="row-between">
                <div>
                  <p className="h3">{p.name}</p>
                  <p className="small">
                    {p.waitlist > 0
                      ? t("academy.waitlistReason", { n: p.waitlist, cap: p.capacity })
                      : t("academy.lowFillReason", {
                          enrolled: p.enrolled,
                          cap: p.capacity,
                          date: formatDay(`${p.termStart}T05:00:00Z`, "Asia/Jakarta", locale),
                        })}
                  </p>
                </div>
                {p.waitlist > 0 ? (
                  <Link href={`/${locale}/academy/scheduling`} className="btn btn-secondary btn-small">
                    {t("academy.planExtraClass")}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="all-heading">
        <div className="row-between">
          <h2 id="all-heading" className="h2">
            {t("academy.allPrograms", { n: all.length })}
          </h2>
          <Link href={`/${locale}/academy/programs/new`} className="btn btn-primary btn-small">
            {t("academy.newProgram")}
          </Link>
        </div>
        <div className="chips" role="group" aria-label={t("programs.level")}>
          {(["all", ...LEVELS.map((l) => l.id)] as const).map((l) => (
            <button key={l} type="button" className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
              {l === "all" ? t("programs.allLevels") : t(`levels.${l}`)}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <EmptyState
            title={t("academy.emptyLevelTitle")}
            body={t("academy.emptyLevelBody")}
            action={
              <Link href={`/${locale}/academy/programs/new`} className="btn btn-ghost btn-small">
                {t("academy.newProgram")}
              </Link>
            }
          />
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="all-heading">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("academy.col.program")}</th>
                  <th scope="col">{t("academy.col.schedule")}</th>
                  <th scope="col">{t("academy.col.fill")}</th>
                  <th scope="col" className="right">
                    {t("academy.col.fee")}
                  </th>
                  <th scope="col">{t("academy.col.term")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const v = venueById(p.venueId);
                  const fill = p.enrolled / p.capacity;
                  const running = p.termStart <= TODAY;
                  return (
                    <tr key={p.id}>
                      <th scope="row">
                        {p.name}
                        <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
                          {t(`levels.${p.level}`)} · {t(`programs.ages.${p.ageGroup}`)} · {p.coachIds.map((c) => coachById(c)?.name).join(", ")}
                        </span>
                        <span style={{ display: "block", marginTop: "var(--s1)", fontWeight: 400 }}>
                          <PhotoButton kind="program" refId={p.id} label={p.name} />
                        </span>
                      </th>
                      <td>
                        {p.schedule.map((s) => `${weekdayName(s.weekday, locale)} ${String(s.startHour).padStart(2, "0")}.00`).join(", ")}
                        <span className="small muted" style={{ display: "block" }}>
                          {v?.name}
                        </span>
                      </td>
                      <td style={{ minWidth: 150 }}>
                        <span className="num">
                          {p.enrolled}/{p.capacity}
                        </span>{" "}
                        <span className="small muted">({formatPercent(fill, locale)})</span>
                        <div className="bar" style={{ marginTop: 4 }} aria-hidden="true">
                          <span style={{ width: `${Math.min(fill, 1) * 100}%` }} />
                        </div>
                        {p.waitlist > 0 ? (
                          <span className="small">{t("academy.waitlistShort", { n: p.waitlist })}</span>
                        ) : null}
                      </td>
                      <td className="right num">{formatIdr(p.fee, locale)}</td>
                      <td>
                        <span className={`tag ${running ? "tag-court" : ""}`}>
                          {running
                            ? t("academy.running", { held: p.sessionsHeld, total: p.totalSessions })
                            : t("academy.startsOn", { date: formatDay(`${p.termStart}T05:00:00Z`, "Asia/Jakarta", locale) })}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
