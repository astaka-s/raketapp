import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { UpcomingList } from "@/components/upcoming";
import { ScheduleCalendar } from "@/components/schedule-calendar";
import { WaitlistList } from "@/components/waitlist-list";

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
      <div className="stack-lg" style={{ maxWidth: 760 }}>
        <section className="stack" aria-labelledby="sched-cal-heading">
          <h2 id="sched-cal-heading" className="h2">
            {t("player.home.next14")}
          </h2>
          <ScheduleCalendar />
        </section>
        <section className="stack" aria-labelledby="sched-list-heading">
          <h2 id="sched-list-heading" className="h2">
            {t("schedule.allUpcoming")}
          </h2>
          <UpcomingList
          emptyAction={
            <Link href={`/${locale}/player/book`} className="btn btn-secondary btn-small">
              {t("player.home.bookCourt")}
            </Link>
          }
          />
        </section>
        <WaitlistList />
      </div>
    </div>
  );
}
