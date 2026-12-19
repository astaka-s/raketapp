import Link from "next/link";
import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { CoachClasses } from "@/components/coach-classes";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/classes">) {
  const { t } = await getI18n(params);
  return { title: t("nav.coach.classes") };
}

export default async function Page({ params }: PageProps<"/[lang]/coach/classes">) {
  const { t, locale } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("coachClasses.title")}</h1>
          <p className="muted">{t("coachClasses.intro")}</p>
        </div>
        <Link href={`/${locale}/coach/classes/new`} className="btn btn-primary">
          {t("coachClasses.create")}
        </Link>
      </div>
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <CoachClasses />
      </Suspense>
    </div>
  );
}
