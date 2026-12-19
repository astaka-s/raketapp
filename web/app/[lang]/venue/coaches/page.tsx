import { getI18n } from "@/i18n/server";
import { CoachRoster } from "@/components/coach-roster";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/coaches">) {
  const { t } = await getI18n(params);
  return { title: t("nav.venue.roster") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/coaches">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("roster.pageTitle")}</h1>
          <p className="muted">{t("roster.intro")}</p>
        </div>
      </div>
      <CoachRoster />
    </div>
  );
}
