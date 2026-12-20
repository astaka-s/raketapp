"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { PASS_PRODUCTS, PASS_SESSION_CAP, type PassProduct } from "@/lib/features";
import { formatDay, formatIdr } from "@/lib/format";
import { activePass, bookingCode, buyPass, useMyPasses } from "@/lib/store";
import { Dialog } from "./dialog";
import { PAY_METHODS } from "./venue-booking";

/** Clinic passes: prepaid sessions, used as a payment method when joining a clinic. */
export function PassPanel() {
  const { t, locale } = useI18n();
  const pass = activePass(useMyPasses());
  const [buying, setBuying] = useState<PassProduct | null>(null);
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]>("qris");
  const [bought, setBought] = useState(false);

  return (
    <section className="panel stack-sm passes" aria-labelledby="passes-heading">
      <div className="row-between">
        <h2 id="passes-heading" className="h3">
          {t("passes.title")}
        </h2>
        {pass ? (
          <span className="tag tag-solid">{t("passes.left", { n: pass.sessions - pass.used, total: pass.sessions })}</span>
        ) : null}
      </div>
      {pass ? (
        <p className="small">
          {t("passes.active", { date: formatDay(pass.expires, "Asia/Jakarta", locale), cap: formatIdr(PASS_SESSION_CAP, locale) })}
        </p>
      ) : (
        <>
          <p className="small muted">{t("passes.intro", { cap: formatIdr(PASS_SESSION_CAP, locale) })}</p>
          <div className="pass-options">
            {PASS_PRODUCTS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="pass-option"
                aria-label={t("passes.product", { n: p.sessions, price: formatIdr(p.price, locale) })}
                onClick={() => setBuying(p)}
              >
                <span className="pass-option-n">{t("passes.sessionsN", { n: p.sessions })}</span>
                <span className="num">{formatIdr(p.price, locale)}</span>
                <span className="small muted">{t("passes.eachSession", { price: formatIdr(Math.floor(p.price / p.sessions), locale) })}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {bought ? (
        <p className="notice" role="status">
          {t("passes.bought")}
        </p>
      ) : null}
      <Dialog open={buying !== null} onClose={() => setBuying(null)} title={t("passes.buyTitle")}>
        {buying ? (
          <div className="stack">
            <dl className="kv">
              <dt>{t("passes.sessions")}</dt>
              <dd>{buying.sessions}</dd>
              <dt>{t("passes.perSession")}</dt>
              <dd>{formatIdr(Math.floor(buying.price / buying.sessions), locale)}</dd>
              <dt>{t("passes.valid")}</dt>
              <dd>{t("passes.days", { n: buying.validDays })}</dd>
              <dt>{t("book.price")}</dt>
              <dd className="total">{formatIdr(buying.price, locale)}</dd>
            </dl>
            <p className="small">{t("passes.rules", { cap: formatIdr(PASS_SESSION_CAP, locale) })}</p>
            <div className="field">
              <label htmlFor="pass-pay">{t("book.method")}</label>
              <select
                id="pass-pay"
                className="select"
                value={method}
                onChange={(e) => setMethod(e.target.value as (typeof PAY_METHODS)[number])}
              >
                {PAY_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t(`payMethods.${m}`)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                buyPass(buying, bookingCode());
                setBuying(null);
                setBought(true);
              }}
            >
              {t("passes.pay", { amount: formatIdr(buying.price, locale) })}
            </button>
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
