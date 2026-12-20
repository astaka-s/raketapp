import { getI18n } from "@/i18n/server";
import { ProgramForm } from "@/components/program-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/host/class">) {
  const { t } = await getI18n(params);
  return { title: t("host.newClass") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/host/class">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("host.newClass")}</h1>
          <p className="muted">{t("host.newClassIntro")}</p>
        </div>
      </div>
      <ProgramForm hostRole="venue" />
    </div>
  );
}
