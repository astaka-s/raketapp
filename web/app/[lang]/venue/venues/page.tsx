import { getI18n } from "@/i18n/server";
import { MyVenues } from "@/components/venue-map";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/venues">) {
  const { t } = await getI18n(params);
  return { title: t("maps.myTitle") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/venues">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("maps.myTitle")}</h1>
          <p className="muted">{t("maps.myIntro")}</p>
        </div>
      </div>
      <MyVenues />
    </div>
  );
}
