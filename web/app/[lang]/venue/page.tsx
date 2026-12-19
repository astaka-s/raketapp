import { getI18n } from "@/i18n/server";
import { VenueCalendar } from "@/components/venue-calendar";

export async function generateMetadata({ params }: PageProps<"/[lang]/venue">) {
  const { t } = await getI18n(params);
  return { title: t("nav.venue.calendar") };
}

export default async function Page({ params }: PageProps<"/[lang]/venue">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("calendar.pageTitle")}</h1>
          <p className="muted">{t("calendar.intro")}</p>
        </div>
      </div>
      <VenueCalendar />
    </div>
  );
}
