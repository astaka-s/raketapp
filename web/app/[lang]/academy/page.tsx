import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { AcademyPrograms } from "@/components/academy-programs";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy">) {
  const { t } = await getI18n(params);
  return { title: t("nav.academy.programs") };
}

export default async function AcademyPage({ params }: PageProps<"/[lang]/academy">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("academy.title")}</h1>
          <p className="muted">{t("academy.intro")}</p>
        </div>
      </div>
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <AcademyPrograms />
      </Suspense>
    </div>
  );
}
