import { getI18n } from "@/i18n/server";
import { ProgramForm } from "@/components/program-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/academy/programs/new">) {
  const { t } = await getI18n(params);
  return { title: t("nav.academy.newProgram") };
}

export default async function NewProgramPage({ params }: PageProps<"/[lang]/academy/programs/new">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("newProgram.title")}</h1>
          <p className="muted">{t("newProgram.intro")}</p>
        </div>
      </div>
      <div style={{ maxWidth: 820 }}>
        <ProgramForm />
      </div>
    </div>
  );
}
