"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { COACH_ME, PROTOTYPE_NOW, TODAY, venueById, type Clinic } from "@/lib/data";
import { clinicEarning, pastClinics, payoutWeekOf } from "@/lib/features";
import { formatDay, formatIdr, formatPercent, formatTime } from "@/lib/format";
import { PLATFORM_POLICY } from "@/lib/policy";
import { savePayoutAccount, useClinics, usePayoutAccount } from "@/lib/store";

const BANKS = ["BCA", "Mandiri", "BNI", "BRI", "CIMB Niaga", "Permata", "Bank Jago", "SeaBank"];

/** CO-6: what a coach earns from the clinics they host, and when it is paid out. */
export function CoachEarnings() {
  const { t, locale } = useI18n();
  const account = usePayoutAccount();
  const mine = useClinics().filter((c) => c.coachId === COACH_ME);
  const done = pastClinics.filter((c) => c.coachId === COACH_ME && c.end <= PROTOTYPE_NOW);
  const upcoming = mine.filter((c) => c.end > PROTOTYPE_NOW);

  const row = (c: Clinic) => ({ c, e: clinicEarning(c)!, payout: payoutWeekOf(c.start) });
  const doneRows = done.map(row);
  const weeks = [...new Set(doneRows.map((r) => r.payout))].sort().map((date) => {
    const rows = doneRows.filter((r) => r.payout === date);
    const net = rows.reduce((a, r) => a + r.e.net, 0);
    const status = date < TODAY ? "paid" : account ? "scheduled" : "held";
    return { date, rows, net, status };
  });
  const next = weeks.find((w) => w.status !== "paid");
  const pct = formatPercent(PLATFORM_POLICY.coachCommissionBp / 10_000, locale);

  const exportCsv = () => {
    const header = ["clinic_id", "date", "venue", "seats_filled", "gross_idr", "commission_idr", "court_cost_idr", "net_idr", "payout_date"];
    const lines = doneRows.map(({ c, e, payout }) =>
      [c.id, c.start.slice(0, 10), venueById(c.venueId)?.name, e.filled, e.gross, e.commission, e.courtCost, e.net, payout].join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "coach-earnings.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-xl">
      {next ? (
        <section className="court stack-sm" aria-labelledby="next-coach-payout">
          <p className="label on-court-2">
            {next.status === "held" ? t("earnings.held") : t("earnings.next", { date: formatDay(`${next.date}T05:00:00Z`, "Asia/Jakarta", locale) })}
          </p>
          <h2 id="next-coach-payout" className="big-num" style={{ fontSize: "clamp(2.2rem, 6vw, 3.4rem)" }}>
            {formatIdr(next.net, locale)}
          </h2>
          <p className="on-court-2">{t("earnings.nextBody", { n: next.rows.length, pct })}</p>
        </section>
      ) : null}

      <AccountForm />

      <section className="stack" aria-labelledby="earn-heading">
        <div className="row-between">
          <h2 id="earn-heading" className="h2">
            {t("earnings.history")}
          </h2>
          <button type="button" className="btn btn-ghost btn-small" onClick={exportCsv}>
            {t("payouts.export")}
          </button>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="earn-heading">
          <table className="table earnings-table">
            <thead>
              <tr>
                <th scope="col">{t("earnings.col.clinic")}</th>
                <th scope="col" className="right">{t("earnings.col.seats")}</th>
                <th scope="col" className="right">{t("earnings.col.gross")}</th>
                <th scope="col" className="right">{t("earnings.col.commission", { pct })}</th>
                <th scope="col" className="right">{t("earnings.col.court")}</th>
                <th scope="col" className="right">{t("earnings.col.net")}</th>
                <th scope="col">{t("earnings.col.payout")}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.flatMap((w) =>
                w.rows.map(({ c, e }) => {
                  const v = venueById(c.venueId)!;
                  return (
                    <tr key={c.id}>
                      <td>
                        {t(`skills.${c.focus}`)}
                        <span className="muted small" style={{ display: "block" }}>
                          {formatDay(c.start, v.timezone, locale)} · {v.name}
                        </span>
                      </td>
                      <td className="right num">
                        {e.filled}/{c.seats}
                      </td>
                      <td className="right num">{formatIdr(e.gross, locale)}</td>
                      <td className="right num">−{formatIdr(e.commission, locale)}</td>
                      <td className="right num">{e.courtCost ? `−${formatIdr(e.courtCost, locale)}` : "–"}</td>
                      <td className="right num">
                        <strong>{formatIdr(e.net, locale)}</strong>
                      </td>
                      <td>
                        <span className={`tag${w.status === "paid" ? "" : " tag-solid"}`}>
                          {t(`earnings.status.${w.status}`, { date: formatDay(`${w.date}T05:00:00Z`, "Asia/Jakarta", locale) })}
                        </span>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
        <p className="hint">{t("earnings.rules", { pct })}</p>
      </section>

      <section className="stack" aria-labelledby="est-heading">
        <h2 id="est-heading" className="h2">
          {t("earnings.upcoming")}
        </h2>
        <ul className="list">
          {upcoming.map((c) => {
            const e = clinicEarning(c)!;
            const v = venueById(c.venueId)!;
            return (
              <li key={c.id} className="row-between">
                <div>
                  <p className="h3">{t(`skills.${c.focus}`)}</p>
                  <p className="small muted">
                    {formatDay(c.start, v.timezone, locale)} {formatTime(c.start, v.timezone, locale)} · {v.name} ·{" "}
                    {t("earnings.filled", { n: e.filled, seats: c.seats })}
                  </p>
                </div>
                <p className="num">
                  {e.net >= 0
                    ? t("earnings.estimate", { amount: formatIdr(e.net, locale) })
                    : t("earnings.estimateLoss", { amount: formatIdr(-e.net, locale) })}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="hint">{t("earnings.estimateHint")}</p>
      </section>
    </div>
  );
}

function AccountForm() {
  const { t } = useI18n();
  const account = usePayoutAccount();
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState(account?.bank ?? BANKS[0]);
  const [holder, setHolder] = useState(account?.holder ?? "");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");

  if (account && !editing) {
    return (
      <section className="panel row-between" aria-labelledby="acct-heading">
        <div>
          <h2 id="acct-heading" className="h3">
            {t("earnings.account")}
          </h2>
          <p className="small">
            {account.bank} ••••{account.last4} · {account.holder}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
          {t("account.change")}
        </button>
      </section>
    );
  }
  return (
    <form
      className="panel stack"
      aria-labelledby="acct-heading"
      onSubmit={(e) => {
        e.preventDefault();
        const digits = number.replace(/\D/g, "");
        if (holder.trim().length < 3) return setError(t("earnings.errHolder"));
        if (digits.length < 8 || digits.length > 16) return setError(t("earnings.errNumber"));
        savePayoutAccount({ bank, holder: holder.trim(), last4: digits.slice(-4) });
        setNumber("");
        setError("");
        setEditing(false);
      }}
    >
      <div className="stack-sm">
        <h2 id="acct-heading" className="h3">
          {t("earnings.account")}
        </h2>
        <p className="small muted">{account ? t("earnings.accountChange") : t("earnings.accountNeeded")}</p>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="acct-bank">{t("earnings.bank")}</label>
          <select id="acct-bank" className="select" value={bank} onChange={(e) => setBank(e.target.value)}>
            {BANKS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="acct-holder">{t("earnings.holder")}</label>
          <input id="acct-holder" className="input" autoComplete="name" value={holder} onChange={(e) => setHolder(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="acct-number">{t("earnings.number")}</label>
          <input
            id="acct-number"
            className="input"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1234567890"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
        </div>
      </div>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <div>
        <button type="submit" className="btn btn-primary">
          {t("earnings.saveAccount")}
        </button>
      </div>
      <p className="hint">{t("earnings.accountPrivacy")}</p>
    </form>
  );
}
