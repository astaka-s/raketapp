import { getI18n } from "@/i18n/server";
import { CoachEarnings } from "@/components/coach-earnings";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/earnings">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.earnings") };
}

export default async function EarningsPage({ params }: PageProps<"/[lang]/coach/earnings">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("earnings.title")}</h1>
          <p className="muted">{t("earnings.intro")}</p>
        </div>
      </div>
      <CoachEarnings />
    </div>
  );
}
