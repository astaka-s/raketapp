import { getI18n } from "@/i18n/server";
import { RegisterVenueForm } from "@/components/venue-map";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/venues/new">) {
  const { t } = await getI18n(params);
  return { title: t("maps.registerTitle") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/venues/new">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("maps.registerTitle")}</h1>
          <p className="muted">{t("maps.registerIntro")}</p>
        </div>
      </div>
      <RegisterVenueForm />
    </div>
  );
}
