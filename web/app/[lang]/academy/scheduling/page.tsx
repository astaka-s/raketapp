import { getI18n } from "@/i18n/server";
import { SmartScheduling } from "@/components/smart-scheduling";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy/scheduling">) {
  const { t } = await getI18n(params);
  return { title: t("nav.academy.scheduling") };
}

export default async function SchedulingPage({ params }: PageProps<"/[lang]/academy/scheduling">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("scheduling.title")}</h1>
          <p className="muted">{t("scheduling.intro")}</p>
        </div>
      </div>
      <SmartScheduling />
    </div>
  );
}
