import Link from "next/link";
import { getI18n } from "@/i18n/server";
import {
  COACH_ME,
  PROTOTYPE_NOW,
  TODAY,
  addDays,
  coachAthleteById,
  coachAthletes,
  coachById,
  coachToday,
  courtById,
  venueById,
} from "@/lib/data";
import { formatDay, formatLongDate, formatRating, formatTime, formatTzName } from "@/lib/format";
import { nextLevel } from "@/lib/rules";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.today") };
}

export default async function CoachToday({ params }: PageProps<"/[lang]/coach">) {
  const { t, locale } = await getI18n(params);
  const me = coachById(COACH_ME)!;
  const upcoming = coachToday.filter((s) => s.end > PROTOTYPE_NOW);
  const next = upcoming[0];
  const cutoff = addDays(TODAY, -30);
  const dueAssessment = coachAthletes.filter((a) => a.lastAssessed < cutoff);
  const promotionReady = coachAthletes.filter((a) => {
    const nl = nextLevel(a.level);
    return nl && a.checklistDone === a.checklistTotal && a.rating >= nl.min;
  });
  const nextVenue = next ? venueById(next.venueId)! : null;

  return (
    <div className="page stack-xl">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("coachHome.title", { name: me.name })}</h1>
          <p className="muted">{formatLongDate(PROTOTYPE_NOW, "Asia/Jakarta", locale)}</p>
        </div>
      </div>

      <div className="split">
        {next && nextVenue ? (
          <section className="court stack" aria-labelledby="next-heading">
            <p className="label on-court-2">{t("coachHome.next")}</p>
            <h2 id="next-heading" className="display" style={{ fontSize: "clamp(2.1rem, 6vw, 3.2rem)" }}>
              {formatTime(next.start, nextVenue.timezone, locale)}
            </h2>
            <p className="h3">
              {next.kind === "program" ? next.title : t("coachHome.lessonWith", { name: next.athleteIds.map((id) => coachAthleteById(id)?.name).join(", ") })}
            </p>
            <hr className="service-line" />
            <p>
              {nextVenue.name}, {t("common.court")} {courtById(next.courtId)?.name} · {formatTzName(nextVenue.timezone, locale)}
            </p>
            <p className="on-court-2">{t("coachHome.athletes", { n: next.athleteIds.length })}</p>
            <div className="btn-row">
              <Link href={`/${locale}/coach/session/${next.id}`} className="btn btn-primary">
                {t("coachHome.takeAttendance")}
              </Link>
            </div>
          </section>
        ) : (
          <section className="state">
            <p className="h3">{t("coachHome.doneTitle")}</p>
            <p className="muted">{t("coachHome.doneBody")}</p>
          </section>
        )}

        <section className="stack" aria-labelledby="day-heading">
          <h2 id="day-heading" className="h2">
            {t("coachHome.day")}
          </h2>
          <ul className="list">
            {coachToday.map((s) => {
              const v = venueById(s.venueId)!;
              return (
                <li key={s.id} className="row-between">
                  <div>
                    <p className="num" style={{ fontSize: "1.3rem" }}>
                      {formatTime(s.start, v.timezone, locale)}–{formatTime(s.end, v.timezone, locale)}
                    </p>
                    <p className="h3">{s.kind === "program" ? s.title : `${t("coach.formats.one")} · ${s.athleteIds.map((id) => coachAthleteById(id)?.name).join(", ")}`}</p>
                    <p className="muted small">
                      {v.name}, {t("common.court")} {courtById(s.courtId)?.name}
                    </p>
                  </div>
                  <Link href={`/${locale}/coach/session/${s.id}`} className="btn btn-ghost btn-small">
                    {t("coachHome.open")}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="split split-rev">
        <section className="stack" aria-labelledby="promo-heading">
          <h2 id="promo-heading" className="h2">
            {t("coachHome.promotionReady")}
          </h2>
          {promotionReady.length === 0 ? (
            <p className="state muted">{t("coachHome.noPromotion")}</p>
          ) : (
            <ul className="list">
              {promotionReady.map((a) => (
                <li key={a.id} className="row-between">
                  <div>
                    <p className="h3">{a.name}</p>
                    <p className="small muted">
                      {t(`levels.${a.level}`)} → {t(`levels.${nextLevel(a.level)!.id}`)} · {t("common.rating")} {formatRating(a.rating, locale)} ·{" "}
                      {t("coachHome.checklistFull")}
                    </p>
                  </div>
                  <Link href={`/${locale}/coach/assess/${a.id}`} className="btn btn-secondary btn-small">
                    {t("coachHome.startTest")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="stack" aria-labelledby="due-heading">
          <h2 id="due-heading" className="h2">
            {t("coachHome.dueAssessment")}
          </h2>
          <p className="muted small">{t("coachHome.dueRule")}</p>
          {dueAssessment.length === 0 ? (
            <p className="state muted">{t("coachHome.noneDue")}</p>
          ) : (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="due-heading">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t("coachHome.athlete")}</th>
                    <th scope="col">{t("coachHome.lastAssessed")}</th>
                    <th scope="col">{t("coachHome.checklist")}</th>
                    <th scope="col">
                      <span className="sr-only">{t("coachHome.action")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dueAssessment.map((a) => (
                    <tr key={a.id}>
                      <th scope="row">
                        {a.name}
                        <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
                          {t(`levels.${a.level}`)} · {formatRating(a.rating, locale)}
                        </span>
                      </th>
                      <td>{formatDay(`${a.lastAssessed}T05:00:00Z`, "Asia/Jakarta", locale)}</td>
                      <td className="num">
                        {a.checklistDone}/{a.checklistTotal}
                      </td>
                      <td className="right">
                        <Link href={`/${locale}/coach/assess/${a.id}`}>{t("coachHome.assess")}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
