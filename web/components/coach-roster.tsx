"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { courtsOf, venueARoster, type CourtFeeRule, type RosterEntry } from "@/lib/data";
import { formatPercent } from "@/lib/format";
import { Dialog } from "./dialog";
import { EmptyState } from "./states";

const RULES: CourtFeeRule[] = ["athlete_pays_both", "coach_pays_court", "revenue_share"];

/** VN-8 and CO-7: invite in-house coaches, approve or remove freelancers, set courts and the court-fee rule. */
export function CoachRoster() {
  const { t, locale } = useI18n();
  const [roster, setRoster] = useState<RosterEntry[]>(venueARoster);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<RosterEntry | null>(null);
  const courts = courtsOf("a");

  const update = (id: string, patch: Partial<RosterEntry>) =>
    setRoster((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const active = roster.filter((r) => r.status !== "removed");
  const requests = active.filter((r) => r.status === "requested");
  const others = active.filter((r) => r.status !== "requested");

  return (
    <div className="stack-xl">
      <section className="stack" aria-labelledby="req-heading">
        <h2 id="req-heading" className="h2">
          {t("roster.requests", { n: requests.length })}
        </h2>
        {requests.length === 0 ? (
          <p className="state muted">{t("roster.noRequests")}</p>
        ) : (
          <ul className="list">
            {requests.map((r) => (
              <li key={r.id} className="row-between">
                <div>
                  <p className="h3">{r.coachName}</p>
                  <p className="small muted">{t("roster.requestBody")}</p>
                </div>
                <div className="btn-row">
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing({ ...r, status: "approved" })}>
                    {t("roster.reviewApprove")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => update(r.id, { status: "removed" })}>
                    {t("roster.decline")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="roster-heading">
        <div className="row-between">
          <h2 id="roster-heading" className="h2">
            {t("roster.title", { n: others.length })}
          </h2>
          <button type="button" className="btn btn-primary btn-small" onClick={() => setInviting(true)}>
            {t("roster.invite")}
          </button>
        </div>
        {others.length === 0 ? (
          <EmptyState title={t("roster.emptyTitle")} body={t("roster.emptyBody")} />
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="roster-heading">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("roster.col.coach")}</th>
                  <th scope="col">{t("roster.col.status")}</th>
                  <th scope="col">{t("roster.col.courts")}</th>
                  <th scope="col">{t("roster.col.rule")}</th>
                  <th scope="col">
                    <span className="sr-only">{t("coachHome.action")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {others.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      {r.coachName}
                      <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
                        {t(`coach.employment.${r.type}`)}
                      </span>
                    </th>
                    <td>
                      <span className={`tag ${r.status === "approved" ? "tag-court" : ""}`}>{t(`roster.status.${r.status}`)}</span>
                    </td>
                    <td>{r.allowedCourtIds.length ? r.allowedCourtIds.map((id) => courts.find((c) => c.id === id)?.name).join(", ") : t("roster.noCourts")}</td>
                    <td>
                      {t(`roster.rule.${r.courtFeeRule}`)}
                      {r.courtFeeRule === "revenue_share" ? ` (${formatPercent(r.revenueShareBp / 10_000, locale)})` : ""}
                    </td>
                    <td className="right">
                      <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(r)}>
                          {t("roster.edit")}
                        </button>
                        <button type="button" className="btn btn-danger btn-small" onClick={() => update(r.id, { status: "removed" })}>
                          {r.status === "invited" ? t("roster.withdraw") : t("roster.remove")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing?.coachName ?? ""}>
        {editing ? (
          <RosterTerms
            key={editing.id}
            entry={editing}
            courts={courts.map((c) => ({ id: c.id, name: c.name }))}
            onSave={(patch) => {
              update(editing.id, patch);
              setEditing(null);
            }}
          />
        ) : null}
      </Dialog>

      <Dialog open={inviting} onClose={() => setInviting(false)} title={t("roster.invite")}>
        {inviting ? (
          <InviteForm
            onInvite={(name, type) => {
              setRoster((cur) => [
                ...cur,
                { id: `cv-${cur.length + 1}`, coachName: name, type, status: "invited", allowedCourtIds: [], courtFeeRule: "athlete_pays_both", revenueShareBp: 0 },
              ]);
              setInviting(false);
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function RosterTerms({
  entry,
  courts,
  onSave,
}: {
  entry: RosterEntry;
  courts: Array<{ id: string; name: string }>;
  onSave: (patch: Partial<RosterEntry>) => void;
}) {
  const { t } = useI18n();
  const [allowed, setAllowed] = useState(entry.allowedCourtIds);
  const [rule, setRule] = useState<CourtFeeRule>(entry.courtFeeRule);
  const [share, setShare] = useState(String(entry.revenueShareBp / 100 || 20));
  const [error, setError] = useState("");

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const pct = Number(share);
        if (allowed.length === 0) {
          setError(t("roster.pickCourt"));
          return;
        }
        if (rule === "revenue_share" && (!Number.isInteger(pct) || pct < 1 || pct > 90)) {
          setError(t("roster.shareInvalid"));
          return;
        }
        onSave({ status: entry.status, allowedCourtIds: allowed, courtFeeRule: rule, revenueShareBp: rule === "revenue_share" ? pct * 100 : 0 });
      }}
    >
      <fieldset className="stack-sm">
        <legend>{t("roster.col.courts")}</legend>
        {courts.map((c) => (
          <label key={c.id} className="check-row" htmlFor={`court-${c.id}`}>
            <input
              id={`court-${c.id}`}
              type="checkbox"
              checked={allowed.includes(c.id)}
              onChange={(e) => setAllowed((cur) => (e.target.checked ? [...cur, c.id] : cur.filter((x) => x !== c.id)))}
            />
            {t("common.court")} {c.name}
          </label>
        ))}
      </fieldset>
      <fieldset className="stack-sm">
        <legend>{t("roster.col.rule")}</legend>
        {RULES.map((r) => (
          <label key={r} className="check-row" htmlFor={`rule-${r}`}>
            <input id={`rule-${r}`} type="radio" name="rule" checked={rule === r} onChange={() => setRule(r)} />
            <span>
              {t(`roster.rule.${r}`)}
              <span className="hint" style={{ display: "block" }}>
                {t(`coach.rule.${r}`)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {rule === "revenue_share" ? (
        <div className="field">
          <label htmlFor="share">{t("roster.sharePct")}</label>
          <input id="share" className="input" inputMode="numeric" value={share} onChange={(e) => setShare(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 140 }} />
        </div>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {entry.status === "approved" && venueARoster.find((v) => v.id === entry.id)?.status === "requested"
          ? t("roster.approveSave")
          : t("roster.save")}
      </button>
    </form>
  );
}

function InviteForm({ onInvite }: { onInvite: (name: string, type: "in_house" | "freelance") => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<"in_house" | "freelance">("in_house");
  const [error, setError] = useState("");

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError(t("roster.nameNeeded"));
        if (!/^(\+62|0)8\d{7,11}$/.test(phone.replace(/[\s-]/g, ""))) return setError(t("roster.phoneInvalid"));
        onInvite(name.trim(), type);
      }}
    >
      <div className="field">
        <label htmlFor="inv-name">{t("roster.coachName")}</label>
        <input id="inv-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("calendar.namePlaceholder")} />
      </div>
      <div className="field">
        <label htmlFor="inv-phone">{t("roster.phone")}</label>
        <input id="inv-phone" className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xx xxxx xxxx" />
        <p className="hint">{t("roster.phoneHint")}</p>
      </div>
      <fieldset className="stack-sm">
        <legend>{t("roster.type")}</legend>
        <div className="chips">
          {(["in_house", "freelance"] as const).map((k) => (
            <label key={k} className="chip">
              <input type="radio" name="type" checked={type === k} onChange={() => setType(k)} />
              {t(`coach.employment.${k}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary">
        {t("roster.sendInvite")}
      </button>
    </form>
  );
}
