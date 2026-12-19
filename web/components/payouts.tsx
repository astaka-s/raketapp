"use client";

import { useI18n } from "@/i18n/client";
import { venueAPayouts, venueById } from "@/lib/data";
import { formatDay, formatIdr, formatPercent } from "@/lib/format";
import { shareBp } from "@/lib/rules";

/** VN-6: payouts and commission statement, with a real CSV download. */
export function Payouts() {
  const { t, locale } = useI18n();
  const venue = venueById("a")!;
  const rows = venueAPayouts.map((w) => {
    const commission = shareBp(w.gross, venue.commissionBp);
    return { ...w, commission, net: w.gross - commission };
  });
  const next = rows.find((r) => r.status === "scheduled");

  const exportCsv = () => {
    const header = ["week_start", "bookings", "gross_idr", "commission_idr", "net_idr", "status"];
    const lines = rows.map((r) => [r.weekStart, r.bookings, r.gross, r.commission, r.net, r.status].join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payouts-${venue.name.replace(/\s+/g, "-").toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-xl">
      {next ? (
        <section className="court stack-sm" aria-labelledby="next-payout">
          <p className="label on-court-2">{t("payouts.next")}</p>
          <h2 id="next-payout" className="big-num" style={{ fontSize: "clamp(2.6rem, 9vw, 5rem)" }}>
            {formatIdr(next.net, locale)}
          </h2>
          <hr className="service-line" />
          <p>
            {t("payouts.nextBody", {
              week: formatDay(`${next.weekStart}T05:00:00Z`, venue.timezone, locale),
              gross: formatIdr(next.gross, locale),
              commission: formatIdr(next.commission, locale),
              pct: formatPercent(venue.commissionBp / 10_000, locale),
            })}
          </p>
        </section>
      ) : null}

      <section className="stack" aria-labelledby="statement-heading">
        <div className="row-between">
          <h2 id="statement-heading" className="h2">
            {t("payouts.statement")}
          </h2>
          <button type="button" className="btn btn-ghost btn-small" onClick={exportCsv}>
            {t("payouts.export")}
          </button>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="statement-heading">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("payouts.col.week")}</th>
                <th scope="col" className="right">
                  {t("payouts.col.bookings")}
                </th>
                <th scope="col" className="right">
                  {t("payouts.col.gross")}
                </th>
                <th scope="col" className="right">
                  {t("payouts.col.commission")}
                </th>
                <th scope="col" className="right">
                  {t("payouts.col.net")}
                </th>
                <th scope="col">{t("payouts.col.status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{formatDay(`${r.weekStart}T05:00:00Z`, venue.timezone, locale)}</th>
                  <td className="right">{r.bookings}</td>
                  <td className="right">{formatIdr(r.gross, locale)}</td>
                  <td className="right">{formatIdr(r.commission, locale)}</td>
                  <td className="right num">{formatIdr(r.net, locale)}</td>
                  <td>
                    <span className={`tag ${r.status === "paid" ? "tag-court" : ""}`}>{t(`payouts.status.${r.status}`)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">{t("payouts.hint")}</p>
      </section>
    </div>
  );
}
