"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { OWNED_VENUE_IDS, venueById } from "@/lib/data";
import { formatPercent } from "@/lib/format";
import {
  PLATFORM_POLICY,
  SPLIT_DUE_OPTIONS,
  UNPAID_SHARE_RULES,
  validateTiers,
  type CancellationTier,
  type PaymentPolicy,
  type UnpaidShareRule,
} from "@/lib/policy";
import { resetVenueSettings, saveVenueSettings, usePaymentPolicy } from "@/lib/store";
import { Icon } from "./icons";
import { dueText, tierLabel } from "./policy-text";

/** BK-3 and BK-5 rules each venue sets for itself; platform rules are shown read-only. */
export function PaymentSettings() {
  const { t } = useI18n();
  const [venueId, setVenueId] = useState(OWNED_VENUE_IDS[0]);
  const policy = usePaymentPolicy(venueId);
  // Lives here because saving changes the stored policy, which remounts the form.
  const [savedFor, setSavedFor] = useState<string | null>(null);

  return (
    <div className="stack-lg">
      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="settings-venue">{t("calendar.venue")}</label>
        <select
          id="settings-venue"
          className="select"
          value={venueId}
          onChange={(e) => {
            setVenueId(e.target.value);
            setSavedFor(null);
          }}
        >
          {OWNED_VENUE_IDS.map((id) => (
            <option key={id} value={id}>
              {venueById(id)?.name}, {venueById(id)?.area}
            </option>
          ))}
        </select>
      </div>
      {/* Keyed by venue and saved values so the form starts from what is stored. */}
      <SettingsForm
        key={`${venueId}:${JSON.stringify(policy)}`}
        venueId={venueId}
        policy={policy}
        saved={savedFor === venueId}
        onSaved={setSavedFor}
      />
      <PlatformRules venueId={venueId} />
    </div>
  );
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type Row = { key: number; hours: string; pct: string };

function toRows(tiers: CancellationTier[]): Row[] {
  return tiers.map((x, i) => ({ key: i, hours: String(x.hoursBefore), pct: String(x.refundBp / 100) }));
}

function SettingsForm({
  venueId,
  policy,
  saved,
  onSaved,
}: {
  venueId: string;
  policy: PaymentPolicy;
  saved: boolean;
  onSaved: (venueId: string | null) => void;
}) {
  const { t, locale } = useI18n();
  const [due, setDue] = useState(policy.splitDueMinutesBefore);
  const [unpaid, setUnpaid] = useState<UnpaidShareRule>(policy.unpaidShare);
  const [rows, setRows] = useState<Row[]>(toRows(policy.cancellationTiers));
  const [nextKey, setNextKey] = useState(rows.length);
  const [error, setError] = useState("");
  const setSaved = (on: boolean) => onSaved(on ? venueId : null);

  const parsed: CancellationTier[] = rows
    .map((r) => ({ hoursBefore: Number(r.hours), refundBp: Math.round(Number(r.pct) * 100) }))
    .sort((a, b) => b.hoursBefore - a.hoursBefore);
  const blank = rows.some((r) => r.hours === "" || r.pct === "");
  const tierError = blank ? "blank" : validateTiers(parsed);
  const dueOptions = SPLIT_DUE_OPTIONS.includes(due as (typeof SPLIT_DUE_OPTIONS)[number])
    ? [...SPLIT_DUE_OPTIONS]
    : [...SPLIT_DUE_OPTIONS, due];

  const edit = (key: number, patch: Partial<Row>) => {
    setSaved(false);
    setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  return (
    <form
      className="stack-lg"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (tierError) {
          setError(t(`settings.tierError.${tierError}`));
          return;
        }
        setError("");
        saveVenueSettings(venueId, { splitDueMinutesBefore: due, unpaidShare: unpaid, cancellationTiers: parsed });
        setSaved(true);
      }}
    >
      <section className="panel stack" aria-labelledby="split-heading">
        <h2 id="split-heading" className="h2">
          {t("settings.splitTitle")}
        </h2>
        <div className="field" style={{ maxWidth: 360 }}>
          <label htmlFor="split-due">{t("settings.dueLabel")}</label>
          <select
            id="split-due"
            className="select"
            value={due}
            onChange={(e) => {
              setSaved(false);
              setDue(Number(e.target.value));
            }}
          >
            {dueOptions.map((m) => (
              <option key={m} value={m}>
                {capitalise(dueText(t, m))}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="stack-sm">
          <legend>{t("settings.unpaidLabel")}</legend>
          {UNPAID_SHARE_RULES.map((r) => (
            <label key={r} className="check-row" htmlFor={`unpaid-${r}`}>
              <input
                id={`unpaid-${r}`}
                type="radio"
                name="unpaid"
                checked={unpaid === r}
                onChange={() => {
                  setSaved(false);
                  setUnpaid(r);
                }}
              />
              <span>
                {t(`settings.unpaidOption.${r}`)}
                <span className="hint" style={{ display: "block" }}>
                  {t(`settings.unpaidHint.${r}`)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {due === 0 && unpaid === "booking_cancelled" ? (
          <p className="notice notice-danger">{t("settings.lateCancelWarning")}</p>
        ) : null}
      </section>

      <section className="panel stack" aria-labelledby="cancel-heading">
        <div className="stack-sm">
          <h2 id="cancel-heading" className="h2">
            {t("settings.cancelTitle")}
          </h2>
          <p className="muted">{t("settings.cancelIntro")}</p>
        </div>
        <div className="tier-grid">
          {/* Visible column headings; each input also carries its own label for screen readers. */}
          <span className="label muted" aria-hidden="true">
            {t("settings.colHours")}
          </span>
          <span className="label muted" aria-hidden="true">
            {t("settings.colRefund")}
          </span>
          <span aria-hidden="true" />
          {rows.map((r, i) => (
            <div key={r.key} className="tier-row">
              <input
                className="input input-num"
                inputMode="numeric"
                aria-label={t("settings.hoursAria", { n: i + 1 })}
                aria-invalid={error !== "" && tierError !== null}
                value={r.hours}
                onChange={(e) => edit(r.key, { hours: e.target.value.replace(/\D/g, "").slice(0, 3) })}
              />
              <input
                className="input input-num"
                inputMode="numeric"
                aria-label={t("settings.refundAria", { n: i + 1 })}
                aria-invalid={error !== "" && tierError !== null}
                value={r.pct}
                onChange={(e) => edit(r.key, { pct: e.target.value.replace(/\D/g, "").slice(0, 3) })}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={t("settings.removeTier", { n: i + 1 })}
                title={t("settings.removeTier", { n: i + 1 })}
                disabled={rows.length === 1}
                onClick={() => {
                  setSaved(false);
                  setRows((cur) => cur.filter((x) => x.key !== r.key));
                }}
              >
                <Icon name="close" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={rows.length >= 5}
            onClick={() => {
              setSaved(false);
              setRows((cur) => [...cur, { key: nextKey, hours: "", pct: "" }]);
              setNextKey((k) => k + 1);
            }}
          >
            {t("settings.addTier")}
          </button>
        </div>

        <div className="stack-sm">
          <h3 className="h3">{t("settings.previewTitle")}</h3>
          {tierError ? (
            <p className="hint">{t("settings.previewWaiting")}</p>
          ) : (
            <table className="table small">
              <caption className="sr-only">{t("settings.previewTitle")}</caption>
              <tbody>
                {parsed.map((tier, i) => (
                  <tr key={tier.hoursBefore}>
                    <th scope="row">{tierLabel(t, parsed, i)}</th>
                    <td className="right num">{formatPercent(tier.refundBp / 10_000, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="notice" role="status">
          {t("settings.saved", { venue: venueById(venueId)?.name ?? "" })}
        </p>
      ) : null}
      <div className="btn-row">
        <button type="submit" className="btn btn-primary">
          {t("settings.save")}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            resetVenueSettings(venueId);
            setSaved(false);
            setError("");
          }}
        >
          {t("settings.reset")}
        </button>
      </div>
    </form>
  );
}

function PlatformRules({ venueId }: { venueId: string }) {
  const { t, locale } = useI18n();
  const venue = venueById(venueId)!;
  return (
    <section className="panel stack" aria-labelledby="platform-heading">
      <div className="stack-sm">
        <h2 id="platform-heading" className="h2">
          {t("settings.platformTitle")}
        </h2>
        <p className="muted">{t("settings.platformIntro")}</p>
      </div>
      <dl className="kv">
        <dt>{t("settings.holdLabel")}</dt>
        <dd>{t("settings.holdValue", { m: PLATFORM_POLICY.holdMinutes })}</dd>
        <dt>{t("settings.playersLabel")}</dt>
        <dd>{t("settings.playersValue", { n: PLATFORM_POLICY.splitPlayers })}</dd>
        <dt>{t("settings.commissionLabel")}</dt>
        <dd>{formatPercent(venue.commissionBp / 10_000, locale)}</dd>
        <dt>{t("settings.roundingLabel")}</dt>
        <dd>{t(`settings.rounding.${PLATFORM_POLICY.rounding}`)}</dd>
      </dl>
    </section>
  );
}
