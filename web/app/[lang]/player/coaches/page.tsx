import { getI18n } from "@/i18n/server";
import { CoachBooking } from "@/components/coach-booking";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/coaches">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.coaches") };
}

export default async function CoachesPage({ params }: PageProps<"/[lang]/player/coaches">) {
  const { t } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("coach.title")}</h1>
          <p className="muted">{t("coach.intro")}</p>
        </div>
      </div>
      <CoachBooking />
    </div>
  );
}
