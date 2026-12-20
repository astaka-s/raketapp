import { getI18n } from "@/i18n/server";
import { CompetitionForm } from "@/components/competition-manager";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/competitions/new">) {
  const { t } = await getI18n(params);
  return { title: t("cm.newTitle") };
}

export default async function Page({ params }: PageProps<"/[lang]/player/competitions/new">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("cm.newTitle")}</h1>
          <p className="muted">{t("cm.newIntro")}</p>
        </div>
      </div>
      <CompetitionForm role="player" />
    </div>
  );
}
