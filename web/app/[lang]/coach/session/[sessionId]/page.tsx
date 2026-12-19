import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { coachToday, courtById, venueById } from "@/lib/data";
import { formatTime, formatTzName } from "@/lib/format";
import { Attendance } from "@/components/attendance";

export function generateStaticParams() {
  return locales.flatMap((lang) => coachToday.map((s) => ({ lang, sessionId: s.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/coach/session/[sessionId]">) {
  const { t } = await getI18n(params);
  return { title: t("attendance.title") };
}

export default async function SessionPage({ params }: PageProps<"/[lang]/coach/session/[sessionId]">) {
  const { t, locale } = await getI18n(params);
  const { sessionId } = await params;
  const session = coachToday.find((s) => s.id === sessionId);
  if (!session) notFound();
  const v = venueById(session.venueId)!;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p>
            <Link href={`/${locale}/coach`}>{t("attendance.back")}</Link>
          </p>
          <h1 className="display" style={{ marginTop: "var(--s3)" }}>
            {session.kind === "program" ? session.title : t("coach.formats.one")}
          </h1>
          <p className="muted">
            {formatTime(session.start, v.timezone, locale)}–{formatTime(session.end, v.timezone, locale)}{" "}
            {formatTzName(v.timezone, locale)} · {v.name}, {t("common.court")} {courtById(session.courtId)?.name}
          </p>
        </div>
      </div>
      <div style={{ maxWidth: 760 }} className="stack">
        <h2 className="h2">{t("attendance.title")}</h2>
        <p className="muted">{t("attendance.intro")}</p>
        <Attendance session={session} />
      </div>
    </div>
  );
}
