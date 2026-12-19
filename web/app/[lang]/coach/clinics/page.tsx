import Link from "next/link";
import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { CoachClinics } from "@/components/coach-clinics";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/clinics">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.clinics") };
}

export default async function Page({ params }: PageProps<"/[lang]/coach/clinics">) {
  const { t, locale } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("clinic.myTitle")}</h1>
          <p className="muted">{t("clinic.myIntro")}</p>
        </div>
        <Link href={`/${locale}/coach/clinics/new`} className="btn btn-primary">
          {t("clinic.create")}
        </Link>
      </div>
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <CoachClinics />
      </Suspense>
    </div>
  );
}
