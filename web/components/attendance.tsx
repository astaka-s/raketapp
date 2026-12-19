"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { coachAthleteById, type CoachSession } from "@/lib/data";
import { formatRating } from "@/lib/format";

/** CO-4 / AC-7: the coach taps each athlete present; QR check-ins arrive pre-ticked. */
export function Attendance({ session }: { session: CoachSession }) {
  const { t, locale } = useI18n();
  const qrCheckedIn = session.athleteIds.slice(0, 1);
  const [present, setPresent] = useState<string[]>(qrCheckedIn);
  const [saved, setSaved] = useState(false);

  const toggle = (id: string) => {
    setSaved(false);
    setPresent((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  return (
    <div className="stack-lg">
      <ul className="list">
        {session.athleteIds.map((id) => {
          const a = coachAthleteById(id)!;
          const isPresent = present.includes(id);
          return (
            <li key={id} className="row-between">
              <div className="row">
                <span className="avatar" aria-hidden="true">
                  {a.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="h3">{a.name}</p>
                  <p className="small muted">
                    {t(`levels.${a.level}`)} · {formatRating(a.rating, locale)}
                    {qrCheckedIn.includes(id) ? ` · ${t("attendance.viaQr")}` : ""}
                  </p>
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={isPresent}
                  onClick={() => toggle(id)}
                  aria-label={t(isPresent ? "attendance.markAbsentFor" : "attendance.markPresentFor", { name: a.name })}
                >
                  {isPresent ? t("attendance.present") : t("attendance.notYet")}
                </button>
                <Link href={`/${locale}/coach/assess/${id}`} className="btn btn-ghost btn-small">
                  {t("coachHome.assess")}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => setSaved(true)}>
          {t("attendance.save", { n: present.length, total: session.athleteIds.length })}
        </button>
        {saved ? (
          <p role="status" className="tag tag-court">
            {t("attendance.saved", { n: present.length, total: session.athleteIds.length })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
