"use client";

import { useI18n } from "@/i18n/client";
import { PROTOTYPE_NOW, venueById } from "@/lib/data";
import { formatDay, formatTime } from "@/lib/format";
import { PLATFORM_POLICY } from "@/lib/policy";
import { leaveWaitlist, useWaitlist } from "@/lib/store";
import { hoursText } from "./policy-text";

/** BK-6 / AC-6: places this player is queued for. Nothing shows when there are none. */
export function WaitlistList() {
  const { t, locale } = useI18n();
  const items = useWaitlist().filter((w) => w.end > PROTOTYPE_NOW);
  if (items.length === 0) return null;
  return (
    <section className="stack" aria-labelledby="wl-heading">
      <h2 id="wl-heading" className="h2">
        {t("waitlist.title")}
      </h2>
      <p className="small muted">{t("waitlist.how", { time: hoursText(t, PLATFORM_POLICY.waitlistOfferMinutes / 60) })}</p>
      <ul className="list">
        {items.map((w) => {
          const v = venueById(w.venueId)!;
          return (
            <li key={w.id} className="row-between">
              <div>
                <p className="label muted">
                  {t(`waitlist.kind.${w.kind}`)} · {t("waitlist.position", { n: w.position })}
                </p>
                <p className="h3">{w.title}</p>
                <p className="small muted">
                  {formatDay(w.start, v.timezone, locale)} {formatTime(w.start, v.timezone, locale)}–
                  {formatTime(w.end, v.timezone, locale)} · {v.name}
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => leaveWaitlist(w.id)}>
                {t("waitlist.leave")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
