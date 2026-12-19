import { getI18n } from "@/i18n/server";
import { AvailabilityEditor } from "@/components/availability-editor";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/availability">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.availability") };
}

export default async function AvailabilityPage({ params }: PageProps<"/[lang]/coach/availability">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("availability.title")}</h1>
          <p className="muted">{t("availability.intro")}</p>
        </div>
      </div>
      <AvailabilityEditor />
    </div>
  );
}
