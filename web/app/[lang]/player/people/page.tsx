import { getI18n } from "@/i18n/server";
import { PeopleHub } from "@/components/social";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/people">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.people") };
}

export default async function Page({ params }: PageProps<"/[lang]/player/people">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("social.title")}</h1>
          <p className="muted">{t("social.intro")}</p>
        </div>
      </div>
      <PeopleHub />
    </div>
  );
}
