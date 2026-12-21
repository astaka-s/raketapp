import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { PhotoGallery } from "@/components/entity-photos";
import { ACADEMY_ID, ME, coachById, myRecord, playerById } from "@/lib/data";
import { formatDay, formatPercent, formatRating } from "@/lib/format";
import { nextLevel } from "@/lib/rules";
import { AcademyTabs } from "@/components/academy-tabs";
import { CoachFinder } from "@/components/coach-finder";
import { PlayerAvatar } from "@/components/profile-photo";
import { RoadmapPlanner } from "@/components/roadmap-planner";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/academy">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.academy") };
}

export default async function AcademyHome({ params }: PageProps<"/[lang]/player/academy">) {
  const { t, locale } = await getI18n(params);
  const me = playerById(ME)!;
  const done = myRecord.checklist.filter((c) => c.done).length;
  const total = myRecord.checklist.length;
  const next = nextLevel(myRecord.level);
  const { attended, scheduled } = myRecord.attendance;
  const last = myRecord.assessments.at(-1)!;

  return (
    <div className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("playerAcademy.title")}</h1>
          <p className="muted">{t("playerAcademy.intro")}</p>
        </div>
      </div>
      <AcademyTabs current="overview" locale={locale} t={t} />
      <PhotoGallery kind="academy" refId={ACADEMY_ID} label={t("photos.academyHeading")} />

      <div className="split">
        <section className="court stack" aria-labelledby="status-heading">
          <div className="row" style={{ gap: "var(--s4)" }}>
            <PlayerAvatar name={me.name} size="lg" onCourt />
            <div className="stack-sm">
              <p className="label on-court-2">
                {me.name} · {t("playerAcademy.status")}
              </p>
              <h2 id="status-heading" className="display" style={{ fontSize: "clamp(2.1rem, 6vw, 3.1rem)" }}>
                {t(`levels.${myRecord.level}`)}
              </h2>
            </div>
          </div>
          <hr className="service-line" />
          <dl className="kv">
            <dt className="on-court-2">{t("common.rating")}</dt>
            <dd>{formatRating(me.rating, locale)}</dd>
            <dt className="on-court-2">{t("playerAcademy.checklist", { level: t(`levels.${myRecord.level}`) })}</dt>
            <dd>
              {done}/{total}
            </dd>
            <dt className="on-court-2">{t("playerAcademy.attendance")}</dt>
            <dd>
              {attended}/{scheduled} ({formatPercent(attended / scheduled, locale)})
            </dd>
            {next ? (
              <>
                <dt className="on-court-2">{t("playerAcademy.nextLevel")}</dt>
                <dd>
                  {t(`levels.${next.id}`)} · {t("common.rating")} {formatRating(next.min, locale)}
                </dd>
              </>
            ) : null}
          </dl>
          <div className="bar" aria-hidden="true">
            <span style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <p className="small on-court-2">
            {t("playerAcademy.lastAssessment", {
              coach: coachById(last.coachId)?.name ?? "",
              date: formatDay(`${last.date}T05:00:00Z`, "Asia/Jakarta", locale),
            })}{" "}
            <Link href={`/${locale}/player/progress`}>{t("playerAcademy.seeProgress")}</Link>
          </p>
        </section>

        <section className="panel stack" aria-labelledby="roadmap-heading">
          <h2 id="roadmap-heading" className="h2">
            {t("playerAcademy.roadmapTitle")}
          </h2>
          <RoadmapPlanner />
        </section>
      </div>

      <section className="panel stack" aria-labelledby="coach-heading">
        <div className="stack-sm">
          <h2 id="coach-heading" className="h2">
            {t("playerAcademy.coachTitle")}
          </h2>
          <p className="muted">{t("playerAcademy.coachIntro")}</p>
        </div>
        <CoachFinder />
      </section>
    </div>
  );
}
