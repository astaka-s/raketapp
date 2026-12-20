import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { PhotoManager } from "@/components/entity-photos";
import { ACADEMY_ID } from "@/lib/data";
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
      <section className="panel stack" aria-labelledby="academy-photos-heading" style={{ marginTop: "var(--s6)" }}>
        <div className="stack-sm">
          <h2 id="academy-photos-heading" className="h2">
            {t("photos.academyHeading")}
          </h2>
          <p className="small muted">{t("photos.academyIntro")}</p>
        </div>
        <PhotoManager kind="academy" refId={ACADEMY_ID} label={t("photos.academyHeading")} />
      </section>
    </div>
  );
}
