import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { myRecord } from "@/lib/data";
import { AcademyTabs } from "@/components/academy-tabs";
import { ProgramList } from "@/components/program-list";
import { LoadingLine } from "@/components/states";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/academy/classes">) {
  const { t } = await getI18n(params);
  return { title: t("programs.title") };
}

export default async function ClassesPage({ params }: PageProps<"/[lang]/player/academy/classes">) {
  const { t, locale } = await getI18n(params);
  return (
    <div className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="display">{t("playerAcademy.title")}</h1>
          <p className="muted">{t("playerAcademy.intro")}</p>
        </div>
      </div>
      <AcademyTabs current="classes" locale={locale} t={t} />
      <p className="muted">{t("programs.intro", { level: t(`levels.${myRecord.level}`) })}</p>
      <Suspense fallback={<LoadingLine text={t("states.loadingPage")} />}>
        <ProgramList myLevel={myRecord.level} />
      </Suspense>
    </div>
  );
}
