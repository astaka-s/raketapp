import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { coachAthleteById, coachAthletes } from "@/lib/data";
import { formatRating } from "@/lib/format";
import { AssessmentForm } from "@/components/assessment-form";

export function generateStaticParams() {
  return locales.flatMap((lang) => coachAthletes.map((a) => ({ lang, athleteId: a.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/assess/[athleteId]">) {
  const { t } = await getI18n(params);
  const { athleteId } = await params;
  return { title: t("assess.title", { name: coachAthleteById(athleteId)?.name ?? "" }) };
}

export default async function AssessPage({ params }: PageProps<"/[lang]/coach/assess/[athleteId]">) {
  const { t, locale } = await getI18n(params);
  const { athleteId } = await params;
  const athlete = coachAthleteById(athleteId);
  if (!athlete) notFound();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p>
            <Link href={`/${locale}/coach`}>{t("attendance.back")}</Link>
          </p>
          <h1 className="display" style={{ marginTop: "var(--s3)" }}>
            {t("assess.title", { name: athlete.name })}
          </h1>
          <p className="muted">
            {t(`levels.${athlete.level}`)} · {t("common.rating")} {formatRating(athlete.rating, locale)}
          </p>
        </div>
      </div>
      <div style={{ maxWidth: 820 }}>
        <AssessmentForm athlete={athlete} />
      </div>
    </div>
  );
}
