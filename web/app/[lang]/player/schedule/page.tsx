import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { UpcomingList } from "@/components/upcoming";

export async function generateMetadata({ params }: PageProps<"/[lang]/player/schedule">) {
  const { t } = await getI18n(params);
  return { title: t("nav.player.schedule") };
}

export default async function SchedulePage({ params }: PageProps<"/[lang]/player/schedule">) {
  const { t, locale } = await getI18n(params);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">{t("schedule.title")}</h1>
          <p className="muted">{t("schedule.intro")}</p>
        </div>
      </div>
      <div style={{ maxWidth: 760 }}>
        <UpcomingList
          emptyAction={
            <Link href={`/${locale}/player/book`} className="btn btn-secondary btn-small">
              {t("player.home.bookCourt")}
            </Link>
          }
        />
      </div>
    </div>
  );
}
