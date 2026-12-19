import { getI18n } from "@/i18n/server";
import { ClinicForm } from "@/components/clinic-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/clinics/new">) {
  const { t } = await getI18n(params);
  return { title: t("clinic.newTitle") };
}

export default async function Page({ params }: PageProps<"/[lang]/coach/clinics/new">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("clinic.newTitle")}</h1>
          <p className="muted">{t("clinic.newIntro")}</p>
        </div>
      </div>
      <ClinicForm />
    </div>
  );
}
