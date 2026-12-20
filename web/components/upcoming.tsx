"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  PROTOTYPE_NOW,
  addMinutes,
  atLocal,
  courtById,
  localParts,
  mySchedule,
  nextDays,
  venueById,
  type ScheduleItem,
} from "@/lib/data";
import { canReschedule, freeRescheduleHours } from "@/lib/features";
import { formatDay, formatIdr, formatTime, formatTzName } from "@/lib/format";
import { assignCourt, courtPrice, freeCourtCount, refundIfCancelledNow } from "@/lib/rules";
import {
  leaveClinic,
  removeScheduleItem,
  saveReschedule,
  updatePass,
  useAddedSchedule,
  useMyPasses,
  usePaymentPolicy,
  useReschedules,
} from "@/lib/store";
import { Dialog } from "./dialog";
import { DateStrip } from "./date-strip";
import { hoursText, lastRefundHours } from "./policy-text";
import { EmptyState } from "./states";

/** Upcoming items, with any reschedule applied. */
export function useSchedule(): ScheduleItem[] {
  const added = useAddedSchedule();
  const moves = useReschedules();
  return useMemo(() => {
    const byId = new Map(moves.map((m) => [m.id, m]));
    return [...mySchedule, ...added]
      .map((i) => {
        const m = byId.get(i.id);
        return m ? { ...i, start: m.start, end: m.end, courtId: m.courtId } : i;
      })
      .filter((i) => i.end > PROTOTYPE_NOW)
      .sort((a, b) => a.start.localeCompare(b.start));
  }, [added, moves]);
}

/** The item's calendar date in its venue's time zone. */
export function itemDate(item: ScheduleItem): string {
  const venue = venueById(item.venueId);
  return localParts(item.start, venue?.utcOffsetHours ?? 7).date;
}

export const GAME_KINDS: ScheduleItem["kind"][] = ["court", "match"];
export const TRAINING_KINDS: ScheduleItem["kind"][] = ["lesson", "clinic", "program"];

export function UpcomingList({
  limit,
  kinds,
  date,
  emptyTitle,
  emptyBody,
  emptyAction,
}: {
  limit?: number;
  /** Only these kinds, e.g. games or training. All kinds when left out. */
  kinds?: ScheduleItem["kind"][];
  /** Only items on this local date at their venue (YYYY-MM-DD). */
  date?: string;
  emptyTitle?: string;
  emptyBody?: string;
  emptyAction?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const all = useSchedule();
  const items = all.filter(
    (i) => (!kinds || kinds.includes(i.kind)) && (!date || itemDate(i) === date),
  );
  const [ticket, setTicket] = useState<ScheduleItem | null>(null);
  const [cancelled, setCancelled] = useState<string | null>(null);
  const shown = limit ? items.slice(0, limit) : items;
  const addedIds = new Set(useAddedSchedule().map((i) => i.id));
  const passes = useMyPasses();

  if (shown.length === 0) {
    return (
      <EmptyState
        title={emptyTitle ?? t("schedule.emptyTitle")}
        body={emptyBody ?? t("schedule.emptyBody")}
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
            onCancel={(refund, noRefundText, passBack) => {
              removeScheduleItem(ticket.id);
              const pass = passes.find((p) => p.id === ticket.passId);
              if (pass && passBack) updatePass({ ...pass, used: Math.max(pass.used - 1, 0) });
              // Cancelling a clinic ticket frees the seat for someone else.
              if (ticket.kind === "clinic") leaveClinic(ticket.id.replace(/^cl-/, ""));
              setTicket(null);
              setCancelled(
                refund > 0
                  ? t("schedule.cancelled", { amount: formatIdr(refund, locale) })
                  : passBack && pass
                    ? t("passes.sessionBack")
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
  onCancel: (refund: number, noRefundText: string, passBack: boolean) => void;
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
  const fullUntil = freeRescheduleHours(tiers);
  const hoursLeft = (new Date(item.start).getTime() - new Date(PROTOTYPE_NOW).getTime()) / 3_600_000;
  const passBack = Boolean(item.passId) && fullUntil !== null && hoursLeft >= fullUntil;
  const moved = useReschedules().some((m) => m.id === item.id);
  const block = canReschedule(item.kind, item.start, tiers, moved);
  return (
    <div className="stack">
      <div className="row" style={{ gap: "var(--s5)", alignItems: "flex-start" }}>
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
      {item.kind === "court" ? <RescheduleSection item={item} block={block} fullUntil={fullUntil} /> : null}
      {canCancel && (item.amount > 0 || item.passId) ? (
        <div className="stack-sm">
          <p>
            {refund === 0 ? t("schedule.noRefundNow", { reason: noRefundText }) : t("schedule.refundNow", {
              refund: formatIdr(refund, locale),
              paid: formatIdr(item.amount, locale),
            })}
          </p>
          <button type="button" className="btn btn-danger btn-small" onClick={() => onCancel(refund, noRefundText, passBack)}>
            {t("schedule.cancel")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** One free move to another free slot at the same venue, same length, while the full refund still applies. */
function RescheduleSection({
  item,
  block,
  fullUntil,
}: {
  item: ScheduleItem;
  block: ReturnType<typeof canReschedule>;
  fullUntil: number | null;
}) {
  const { t, locale } = useI18n();
  const venue = venueById(item.venueId)!;
  const minutes = (new Date(item.end).getTime() - new Date(item.start).getTime()) / 60_000;
  const days = nextDays(14);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(days[0]);
  const [hour, setHour] = useState<number | null>(null);
  const [done, setDone] = useState("");

  const old = localParts(item.start, venue.utcOffsetHours);
  const oldPrice = courtPrice(venue, old.date, old.hour, minutes);
  const hours: number[] = [];
  for (let h = venue.openHour; h + minutes / 60 <= venue.closeHour; h++) {
    const s = atLocal(date, h, venue.utcOffsetHours);
    if (s <= PROTOTYPE_NOW || s === item.start) continue;
    if (freeCourtCount(venue.id, s, addMinutes(s, minutes)) > 0) hours.push(h);
  }
  const newPrice = hour !== null ? courtPrice(venue, date, hour, minutes) : oldPrice;
  const delta = newPrice - oldPrice;

  if (done) {
    return (
      <p className="notice" role="status">
        {done}
      </p>
    );
  }
  if (block) {
    return (
      <p className="small muted">
        {block === "already_moved"
          ? t("reschedule.alreadyMoved")
          : block === "too_late" && fullUntil !== null
            ? t("reschedule.tooLate", { hours: hoursText(t, fullUntil) })
            : t("reschedule.notAllowed")}
      </p>
    );
  }
  if (!open) {
    return (
      <div className="stack-sm">
        <p className="small">{t("reschedule.rule", { hours: fullUntil !== null ? hoursText(t, fullUntil) : "" })}</p>
        <div>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
            {t("reschedule.open")}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="stack-sm reschedule">
      <h3 className="h3">{t("reschedule.title")}</h3>
      <DateStrip
        days={days}
        value={date}
        onChange={(d) => {
          setDate(d);
          setHour(null);
        }}
        label={t("book.date")}
        timeZone={venue.timezone}
      />
      <div className="field">
        <label htmlFor={`rs-hour-${item.id}`}>{t("reschedule.time", { minutes })}</label>
        <select
          id={`rs-hour-${item.id}`}
          className="select"
          value={hour ?? ""}
          onChange={(e) => setHour(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">{hours.length ? t("reschedule.pick") : t("reschedule.noneFree")}</option>
          {hours.map((h) => {
            const s = atLocal(date, h, venue.utcOffsetHours);
            return (
              <option key={h} value={h}>
                {formatTime(s, venue.timezone, locale)}–{formatTime(addMinutes(s, minutes), venue.timezone, locale)} ·{" "}
                {formatIdr(courtPrice(venue, date, h, minutes), locale)}
              </option>
            );
          })}
        </select>
      </div>
      {hour !== null ? (
        <p className="small">
          {delta > 0
            ? t("reschedule.payMore", { amount: formatIdr(delta, locale) })
            : delta < 0
              ? t("reschedule.getBack", { amount: formatIdr(-delta, locale) })
              : t("reschedule.samePrice")}
        </p>
      ) : null}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={hour === null}
          onClick={() => {
            if (hour === null) return;
            const start = atLocal(date, hour, venue.utcOffsetHours);
            const end = addMinutes(start, minutes);
            const court = assignCourt(venue.id, start, end);
            if (!court) return;
            saveReschedule({ id: item.id, start, end, courtId: court.id, priceDelta: delta });
            setDone(
              t("reschedule.done", {
                when: `${formatDay(start, venue.timezone, locale)} ${formatTime(start, venue.timezone, locale)}`,
                court: court.name,
              }),
            );
          }}
        >
          {t("reschedule.confirm")}
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </button>
      </div>
    </div>
  );
}
