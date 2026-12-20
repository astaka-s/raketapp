import { getI18n } from "@/i18n/server";
import { CompetitionHub } from "@/components/competition-manager";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/competitions">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.competitions") };
}

export default async function Page({ params }: PageProps<"/[lang]/coach/competitions">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("cm.coachTitle")}</h1>
          <p className="muted">{t("cm.coachIntro")}</p>
        </div>
      </div>
      <CompetitionHub role="coach" />
    </div>
  );
}
