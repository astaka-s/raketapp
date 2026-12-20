import { getI18n } from "@/i18n/server";
import { Suspense } from "react";
import { ClinicForm } from "@/components/clinic-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy/host/clinic">) {
  const { t } = await getI18n(params);
  return { title: t("host.newClinic") };
}

export default async function Page({ params }: PageProps<"/[lang]/academy/host/clinic">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("host.newClinic")}</h1>
          <p className="muted">{t("host.newClinicIntro")}</p>
        </div>
      </div>
      <Suspense fallback={null}>
        <ClinicForm hostRole="academy" />
      </Suspense>
    </div>
  );
}
