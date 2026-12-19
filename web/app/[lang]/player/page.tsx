import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { ME, coachById, myMatches, myRecord, playerById, venueById } from "@/lib/data";
import { formatDay, formatPercent, formatRating } from "@/lib/format";
import { nextLevel } from "@/lib/rules";
import { UpcomingList } from "@/components/upcoming";
import { ProfileBanner } from "@/components/profile-photo";

export async function generateMetadata({ params }: PageProps<"/[lang]/player">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.home") };
}

export default async function PlayerHome({ params }: PageProps<"/[lang]/player">) {
  const { t, locale } = await getI18n(params);
  const me = playerById(ME)!;
  const done = myRecord.checklist.filter((c) => c.done).length;
  const total = myRecord.checklist.length;
  const next = nextLevel(myRecord.level);
  const ratingGap = next ? Math.max(next.min - me.rating, 0) : 0;
  const itemsLeft = total - done;
  const needsScore = myMatches.filter((m) => m.status === "needs_score");
  const lastAssessment = myRecord.assessments.at(-1)!;
  const history = myRecord.ratingHistory;
  const change = history.at(-1)! - history.at(-2)!;

  return (
    <div className="page stack-xl">
      <h1 className="sr-only">{t("player.home.title", { name: me.name })}</h1>
      <ProfileBanner name={me.name} levelLabel={t(`levels.${myRecord.level}`)} />
      <div className="split">
        <section className="court" aria-labelledby="level-heading">
          <p className="label on-court-2">{t("player.home.yourLevel")}</p>
          <h2 id="level-heading" className="display" style={{ fontSize: "clamp(2.2rem, 6.5vw, 3.6rem)" }}>
            {t(`levels.${myRecord.level}`)}
          </h2>
          <hr className="service-line" />
          <div className="row" style={{ alignItems: "flex-end", gap: "var(--s6)" }}>
            <div>
              <p className="label on-court-2">{t("common.rating")}</p>
              <p className="big-num">{formatRating(me.rating, locale)}</p>
            </div>
            <div className="stack-sm" style={{ paddingBottom: "var(--s2)" }}>
              <p>
                {t("player.home.lastChange", {
                  from: formatRating(history.at(-2)!, locale),
                  to: formatRating(history.at(-1)!, locale),
                })}
                {change >= 0 ? " ▲" : " ▼"}
              </p>
              <p className="on-court-2">
                {t("player.home.reliability", { value: formatPercent(me.reliability / 100, locale) })}
              </p>
            </div>
          </div>
          <hr className="service-line" />
          {next ? (
            <div className="stack-sm">
              <div className="row-between">
                <p className="label">{t("player.home.pathTo", { level: t(`levels.${next.id}`) })}</p>
                <p className="num">
                  {t("player.home.checklistCount", { done, total })}
                </p>
              </div>
              <div
                className="bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                aria-label={t("player.home.checklistLabel")}
              >
                <span style={{ width: `${(done / total) * 100}%` }} />
              </div>
              <p className="on-court-2">
                {t("player.home.promotionNeeds", {
                  items: itemsLeft,
                  rating: formatRating(next.min, locale),
                  gap: formatRating(ratingGap, locale),
                })}
              </p>
            </div>
          ) : null}
        </section>

        <div className="stack-lg">
          <section className="stack" aria-labelledby="act-heading">
            <h2 id="act-heading" className="h2">
              {t("player.home.playNext")}
            </h2>
            <div className="btn-row">
              <Link href={`/${locale}/player/book`} className="btn btn-primary">
                {t("player.home.bookCourt")}
              </Link>
              <Link href={`/${locale}/player/match`} className="btn btn-ghost">
                {t("player.home.findMatch")}
              </Link>
              <Link href={`/${locale}/player/academy`} className="btn btn-ghost">
                {t("player.home.joinAcademy")}
              </Link>
            </div>
          </section>

          {needsScore.length > 0 ? (
            <section className="stack" aria-labelledby="score-heading">
              <h2 id="score-heading" className="h2">
                {t("player.home.scoreDue")}
              </h2>
              <ul className="list">
                {needsScore.map((m) => {
                  const v = venueById(m.venueId)!;
                  const names = (ids: string[]) => ids.map((id) => playerById(id)?.name).join(" & ");
                  return (
                    <li key={m.id} className="row-between">
                      <div>
                        <p className="h3">
                          {names(m.teamA)} {t("common.vs")} {names(m.teamB)}
                        </p>
                        <p className="muted small">
                          {formatDay(m.start, v.timezone, locale)} · {v.name}
                        </p>
                      </div>
                      <Link href={`/${locale}/player/matches/${m.id}`} className="btn btn-secondary btn-small">
                        {t("player.home.enterScore")}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section className="stack" aria-labelledby="note-heading">
            <h2 id="note-heading" className="h2">
              {t("player.home.coachNote")}
            </h2>
            <blockquote className="notice" style={{ margin: 0 }}>
              <p>{t(`sample.${lastAssessment.note}`)}</p>
              <p className="muted small" style={{ marginTop: "var(--s2)" }}>
                {coachById(lastAssessment.coachId)?.name} ·{" "}
                {formatDay(`${lastAssessment.date}T05:00:00Z`, "Asia/Jakarta", locale)}
              </p>
            </blockquote>
            <Link href={`/${locale}/player/progress`}>{t("player.home.seeProgress")}</Link>
          </section>
        </div>
      </div>

      <section className="stack" aria-labelledby="upcoming-heading">
        <div className="row-between">
          <h2 id="upcoming-heading" className="h2">
            {t("player.home.upcoming")}
          </h2>
          <Link href={`/${locale}/player/schedule`}>{t("player.home.allSchedule")}</Link>
        </div>
        <UpcomingList limit={3} />
      </section>
    </div>
  );
}
