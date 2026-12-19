"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/client";
import { PROTOTYPE_NOW, courtById, mySchedule, venueById, type ScheduleItem } from "@/lib/data";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { refundIfCancelledNow } from "@/lib/rules";
import { leaveClinic, removeScheduleItem, useAddedSchedule, usePaymentPolicy } from "@/lib/store";
import { Dialog } from "./dialog";
import { hoursText, lastRefundHours } from "./policy-text";
import { EmptyState } from "./states";

export function useSchedule(): ScheduleItem[] {
  const added = useAddedSchedule();
  return useMemo(
    () => [...mySchedule, ...added].filter((i) => i.end > PROTOTYPE_NOW).sort((a, b) => a.start.localeCompare(b.start)),
    [added],
  );
}

export function UpcomingList({ limit, emptyAction }: { limit?: number; emptyAction?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const items = useSchedule();
  const [ticket, setTicket] = useState<ScheduleItem | null>(null);
  const [cancelled, setCancelled] = useState<string | null>(null);
  const shown = limit ? items.slice(0, limit) : items;
  const addedIds = new Set(useAddedSchedule().map((i) => i.id));

  if (shown.length === 0) {
    return (
      <EmptyState
        title={t("schedule.emptyTitle")}
        body={t("schedule.emptyBody")}
        action={emptyAction}
      />
    );
  }

  return (
    <>
      {cancelled ? (
        <p className="notice" role="status">
          {cancelled}
        </p>
      ) : null}
      <ul className="list">
        {shown.map((item) => {
          const venue = venueById(item.venueId);
          if (!venue) return null;
          const court = item.courtId ? courtById(item.courtId) : undefined;
          return (
            <li key={item.id} className="row-between">
              <div className="stack-sm">
                <p className="label muted">
                  {t(`schedule.kind.${item.kind}`)} · {formatDay(item.start, venue.timezone, locale)}
                </p>
                <p className="h3">{item.title}</p>
                <p className="muted small">
                  {formatTime(item.start, venue.timezone, locale)}–{formatTime(item.end, venue.timezone, locale)}{" "}
                  {formatTzName(venue.timezone, locale)} · {venue.name}
                  {court ? ` · ${t("common.court")} ${court.name}` : ""}
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setTicket(item)}>
                {t("schedule.showTicket")}
              </button>
            </li>
          );
        })}
      </ul>
      <Dialog open={ticket !== null} onClose={() => setTicket(null)} title={t("schedule.ticketTitle")}>
        {ticket ? (
          <TicketBody
            item={ticket}
            canCancel={addedIds.has(ticket.id)}
            onCancel={(refund, noRefundText) => {
              removeScheduleItem(ticket.id);
              // Cancelling a clinic ticket frees the seat for someone else.
              if (ticket.kind === "clinic") leaveClinic(ticket.id.replace(/^cl-/, ""));
              setTicket(null);
              setCancelled(
                refund > 0
                  ? t("schedule.cancelled", { amount: formatIdr(refund, locale) })
                  : t("schedule.cancelledNoRefund", { reason: noRefundText }),
              );
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}

function TicketBody({
  item,
  canCancel,
  onCancel,
}: {
  item: ScheduleItem;
  canCancel: boolean;
  onCancel: (refund: number, noRefundText: string) => void;
}) {
  const { t, locale } = useI18n();
  const venue = venueById(item.venueId)!;
  const policy = usePaymentPolicy(item.venueId);
  // Bookings keep the tiers they were paid under; older sample items fall back to today's rules.
  const tiers = item.cancellationTiers ?? policy.cancellationTiers;
  const refund = refundIfCancelledNow(item.amount, item.start, tiers, policy.rounding);
  const cutoff = lastRefundHours(tiers);
  const noRefundText =
    cutoff === null ? t("schedule.noRefundPolicy") : t("schedule.pastCutoff", { hours: hoursText(t, cutoff) });
  return (
    <div className="stack">
      <div className="row" style={{ gap: "var(--s5)", alignItems: "flex-start" }}>
        <div className="ticket-code" aria-label={t("schedule.qrPlaceholder")}>
          [QR]
          <br />
          {item.code}
        </div>
        <dl className="stack-sm">
          <dt className="label muted">{t("schedule.code")}</dt>
          <dd className="big-num" style={{ fontSize: "2.4rem" }}>
            {item.code}
          </dd>
          <dt className="label muted">{t("schedule.when")}</dt>
          <dd>
            {formatDay(item.start, venue.timezone, locale)}, {formatTime(item.start, venue.timezone, locale)}{" "}
            {formatTzName(venue.timezone, locale)}
          </dd>
        </dl>
      </div>
      <p className="hint">{t("schedule.qrHint")}</p>
      {canCancel && item.amount > 0 ? (
        <div className="stack-sm">
          <p>
            {refund === 0 ? t("schedule.noRefundNow", { reason: noRefundText }) : t("schedule.refundNow", {
              refund: formatIdr(refund, locale),
              paid: formatIdr(item.amount, locale),
            })}
          </p>
          <button type="button" className="btn btn-danger btn-small" onClick={() => onCancel(refund, noRefundText)}>
            {t("schedule.cancel")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
