import { getI18n } from "@/i18n/server";
import { VenuePhotoSettings } from "@/components/entity-photos";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue/photos">) {
  const { t } = await getI18n(params);
  return { title: t("nav.venue.photos") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue/photos">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("photos.pageTitle")}</h1>
        </div>
      </div>
      <VenuePhotoSettings />
    </div>
  );
}
