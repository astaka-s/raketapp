"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { ME, PROTOTYPE_NOW, SKILLS, coachById, myRecord, playerById, venueById, type Skill } from "@/lib/data";
import { formatDay, formatPercent, formatRating, formatTime } from "@/lib/format";
import { nextLevel } from "@/lib/rules";
import { useClinics, useMyArea, useRoadmap } from "@/lib/store";

/**
 * Beranda: what the coach scored, what moved since last time, what to train next,
 * and how far the target is. Every number comes from assessments, matches and classes.
 */
export function SkillDashboard() {
  const { t, locale } = useI18n();
  const me = playerById(ME)!;
  const clinics = useClinics();
  const { venueIds } = useMyArea();
  const roadmap = useRoadmap();

  const [prev, last] = myRecord.assessments.slice(-2);
  const delta = (s: Skill) => last.scores[s] - (prev?.scores[s] ?? last.scores[s]);
  // Lowest score first; on a tie, the skill that moved least since the last assessment.
  const weakest = [...SKILLS].sort((a, b) => last.scores[a] - last.scores[b] || delta(a) - delta(b))[0];
  const suggestion = clinics.find(
    (c) =>
      c.focus === weakest &&
      c.start > PROTOTYPE_NOW &&
      c.joined.length < c.seats &&
      !c.joined.includes(ME) &&
      venueIds.includes(c.venueId),
  );

  const history = myRecord.ratingHistory;
  const lo = Math.min(...history);
  const hi = Math.max(...history);
  const w = 160;
  const h = 44;
  const pts = history
    .map((v, i) => `${(i / (history.length - 1)) * w},${h - 4 - ((v - lo) / Math.max(hi - lo, 1)) * (h - 8)}`)
    .join(" ");

  const done = myRecord.checklist.filter((c) => c.done).length;
  const total = myRecord.checklist.length;
  const nl = nextLevel(myRecord.level);
  // The next promotion is the first step towards any target.
  const gap = Math.max((nl?.min ?? me.rating) - me.rating, 0);
  const itemsLeft = total - done;

  return (
    <section className="panel stack-lg skill-dash" aria-labelledby="skill-dash-heading">
      <div className="stack-sm">
        <h2 id="skill-dash-heading" className="h2">
          {t("skillDash.title")}
        </h2>
        <p className="small muted">
          {t("skillDash.intro")}{" "}
          {t("skillDash.from", {
            coach: coachById(last.coachId)?.name ?? "",
            date: formatDay(`${last.date}T05:00:00Z`, "Asia/Jakarta", locale),
          })}
        </p>
      </div>

      <ul className="skill-bars">
        {SKILLS.map((s) => {
          const score = last.scores[s];
          const d = delta(s);
          return (
            <li key={s} data-weakest={s === weakest || undefined}>
              <span className="skill-name">{t(`skills.${s}`)}</span>
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${(score / 5) * 100}%` }} />
              </span>
              <span className="num skill-score">
                {score}
                <span className="sr-only"> {t("skillDash.scoreOf", { score })}</span>
              </span>
              <span className="small skill-delta" data-dir={d > 0 ? "up" : d < 0 ? "down" : "same"}>
                <span aria-hidden="true">{d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : "–"}</span>
                <span className="sr-only">
                  {d > 0 ? t("skillDash.up", { n: d }) : d < 0 ? t("skillDash.down", { n: -d }) : t("skillDash.same")}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="skill-next stack-sm">
        <h3 className="h3">{t("skillDash.nextTitle")}</h3>
        {suggestion ? (
          <>
            <p className="small">
              {t("skillDash.nextBody", { skill: t(`skills.${weakest}`), score: last.scores[weakest] })}
            </p>
            <div className="row-between">
              <div>
                <p className="h3">
                  {coachById(suggestion.coachId)?.name} · {t(`skills.${weakest}`)}
                </p>
                <p className="small muted">
                  {formatDay(suggestion.start, venueById(suggestion.venueId)!.timezone, locale)}{" "}
                  {formatTime(suggestion.start, venueById(suggestion.venueId)!.timezone, locale)} ·{" "}
                  {venueById(suggestion.venueId)?.name} ·{" "}
                  {t("skillDash.seatsLeft", { n: suggestion.seats - suggestion.joined.length })}
                </p>
              </div>
              <Link
                href={`/${locale}/player/academy/clinics?clinic=${suggestion.id}`}
                className="btn btn-primary btn-small"
              >
                {t("clinic.join")}
              </Link>
            </div>
          </>
        ) : (
          <div className="row-between">
            <p className="small">{t("skillDash.nextNone", { skill: t(`skills.${weakest}`) })}</p>
            <Link href={`/${locale}/player/academy/clinics`} className="btn btn-ghost btn-small">
              {t("skillDash.findClinic")}
            </Link>
          </div>
        )}
      </div>

      <div className="skill-stats">
        <figure className="stack-sm" style={{ margin: 0 }}>
          <figcaption className="label muted">{t("skillDash.trendTitle")}</figcaption>
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t("skillDash.trendBody", { from: formatRating(history[0], locale), to: formatRating(history.at(-1)!, locale) })}>
            <polyline points={pts} fill="none" stroke="var(--court-text)" strokeWidth={2.5} strokeLinejoin="round" />
          </svg>
          <p className="small">
            {t("skillDash.trendBody", { from: formatRating(history[0], locale), to: formatRating(history.at(-1)!, locale) })}
          </p>
        </figure>
        <div className="stack-sm">
          <p className="label muted">{t("skillDash.attendTitle")}</p>
          <p className="big-num skill-stat-num">
            {formatPercent(myRecord.attendance.attended / myRecord.attendance.scheduled, locale)}
          </p>
          <p className="small">
            {t("skillDash.attendBody", myRecord.attendance)}
          </p>
        </div>
        <div className="stack-sm">
          <p className="label muted">{t("skillDash.targetTitle")}</p>
          {roadmap ? (
            <>
              <p className="h3">
                {t("skillDash.targetBody", { level: t(`levels.${roadmap.target}`), months: roadmap.months })}
              </p>
              <p className="small">
                {itemsLeft === 0 && gap === 0
                  ? t("skillDash.targetReady")
                  : t("skillDash.targetNeeds", { items: itemsLeft, gap: formatRating(gap, locale) })}
              </p>
            </>
          ) : (
            <>
              <p className="small">{t("skillDash.targetNone")}</p>
              <Link href={`/${locale}/player/academy`} className="btn btn-ghost btn-small">
                {t("skillDash.setTarget")}
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
