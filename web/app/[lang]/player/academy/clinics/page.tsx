import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { AcademyTabs } from "@/components/academy-tabs";
import { ClinicFinder } from "@/components/clinic-finder";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/academy/clinics">) {
  const { t } = await getI18n(params);
  return { title: t("clinic.title") };
}

export default async function ClinicsPage({ params }: PageProps<"/[lang]/player/academy/clinics">) {
  const { t, locale } = await getI18n(params);
  return (
    <div className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("playerAcademy.title")}</h1>
          <p className="muted">{t("playerAcademy.intro")}</p>
        </div>
      </div>
      <AcademyTabs current="clinics" locale={locale} t={t} />
      <p className="muted">{t("clinic.intro")}</p>
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <ClinicFinder />
      </Suspense>
    </div>
  );
}
