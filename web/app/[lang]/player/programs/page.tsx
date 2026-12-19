import { getI18n } from "@/i18n/server";
import { myRecord } from "@/lib/data";
import { ProgramList } from "@/components/program-list";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/programs">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.programs") };
}

export default async function ProgramsPage({ params }: PageProps<"/[lang]/player/programs">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("programs.title")}</h1>
          <p className="muted">{t("programs.intro", { level: t(`levels.${myRecord.level}`) })}</p>
        </div>
      </div>
      <ProgramList myLevel={myRecord.level} />
    </div>
  );
}
