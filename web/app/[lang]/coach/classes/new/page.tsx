import { getI18n } from "@/i18n/server";
import { COACH_ME } from "@/lib/data";
import { ProgramForm } from "@/components/program-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/classes/new">) {
  const { t } = await getI18n(params);
  return { title: t("coachClasses.newTitle") };
}

export default async function Page({ params }: PageProps<"/[lang]/coach/classes/new">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("coachClasses.newTitle")}</h1>
          <p className="muted">{t("coachClasses.newIntro")}</p>
        </div>
      </div>
      <ProgramForm fixedCoachId={COACH_ME} />
    </div>
  );
}
