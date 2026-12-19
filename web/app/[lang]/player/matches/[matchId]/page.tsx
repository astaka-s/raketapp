import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { locales } from "@/i18n/config";
import { courtById, myMatches, venueById } from "@/lib/data";
import { formatDay, formatTime } from "@/lib/format";
import { ScoreEntry } from "@/components/score-entry";

export function generateStaticParams() {
  return locales.flatMap((lang) => myMatches.map((m) => ({ lang, matchId: m.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/player/matches/[matchId]">) {
  const { t } = await getI18n(params);
  return { title: t("score.title") };
}

export default async function ScorePage({ params }: PageProps<"/[lang]/player/matches/[matchId]">) {
  const { t, locale } = await getI18n(params);
  const { matchId } = await params;
  const match = myMatches.find((m) => m.id === matchId);
  if (!match) notFound();
  const v = venueById(match.venueId)!;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p>
            <Link href={`/${locale}/player/match`}>{t("score.back")}</Link>
          </p>
          <h1 className="display" style={{ marginTop: "var(--s3)" }}>
            {t("score.title")}
          </h1>
          <p className="muted">
            {t(`match.type.${match.type}`)} · {formatDay(match.start, v.timezone, locale)},{" "}
            {formatTime(match.start, v.timezone, locale)} · {v.name}, {t("common.court")} {courtById(match.courtId)?.name}
          </p>
        </div>
      </div>
      {match.status === "confirmed" ? (
        <p className="notice">{t("score.alreadyConfirmed")}</p>
      ) : (
        <div className="panel" style={{ maxWidth: 640 }}>
          <ScoreEntry match={match} />
        </div>
      )}
    </div>
  );
}
