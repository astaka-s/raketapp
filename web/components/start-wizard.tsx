"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useI18n } from "@/i18n/client";
import { Dialog } from "./dialog";
import { Icon, type IconName } from "./icons";
import { resetFabPosition, saveFabPosition, useFabPosition } from "@/lib/store";

type Role = "player" | "coach" | "academy" | "venue";

interface Choice {
  key: string;
  icon: IconName;
  /** A page to open, or a second question with its own choices. */
  href?: string;
  next?: Array<{ key: string; href: string }>;
}

const CHOICES: Record<Role, Choice[]> = {
  player: [
    {
      key: "mabar",
      icon: "players",
      next: [
        { key: "auto", href: "/player/match?tab=mabar#auto-heading" },
        { key: "joinOpen", href: "/player/match?tab=mabar#open-heading" },
        { key: "host", href: "/player/match?start=host" },
      ],
    },
    { key: "book", icon: "court", href: "/player/book" },
    { key: "clinic", icon: "whistle", href: "/player/academy/clinics" },
    { key: "class", icon: "class", href: "/player/academy/classes" },
    {
      key: "sparring",
      icon: "racket",
      next: [
        { key: "acceptSparring", href: "/player/match?tab=sparring" },
        { key: "postSparring", href: "/player/match?start=sparring" },
      ],
    },
    {
      key: "tournament",
      icon: "trophy",
      next: [
        { key: "enterTournament", href: "/player/competitions#cm-open-heading" },
        { key: "createTournament", href: "/player/competitions/new" },
      ],
    },
  ],
  coach: [
    { key: "openClinic", icon: "whistle", href: "/coach/clinics/new" },
    { key: "openClass", icon: "class", href: "/coach/classes/new" },
    { key: "hostMabar", icon: "players", href: "/coach/host/mabar" },
    { key: "coachTournament", icon: "trophy", href: "/coach/competitions/new" },
  ],
  academy: [
    { key: "openProgram", icon: "class", href: "/academy/programs/new" },
    { key: "openClinic", icon: "whistle", href: "/academy/host/clinic" },
    { key: "hostMabar", icon: "players", href: "/academy/host/mabar" },
    { key: "fillClasses", icon: "calendar", href: "/academy/scheduling" },
  ],
  venue: [
    { key: "hostMabar", icon: "players", href: "/venue/host/mabar" },
    { key: "openClinic", icon: "whistle", href: "/venue/host/clinic" },
    { key: "openClass", icon: "class", href: "/venue/host/class" },
    { key: "registerVenue", icon: "court", href: "/venue/venues/new" },
    { key: "venueCalendar", icon: "calendar", href: "/venue" },
  ],
};

/** Floating "Mulai" button on every page: pick what to do, then go straight to it. */
export function StartWizard() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const seg = pathname.split("/")[2];
  const role: Role = seg === "coach" || seg === "academy" || seg === "venue" ? seg : "player";
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Choice | null>(null);

  const close = () => {
    setOpen(false);
    setStep(null);
  };
  const go = (href: string) => {
    close();
    router.push(`/${locale}${href}`);
  };

  return (
    <>
      <StartFab label={t("start.button")} hint={t("start.dragHint")} onOpen={() => setOpen(true)} />
      <Dialog open={open} onClose={close} title={step ? t(`start.choice.${step.key}.title`) : t(`start.title.${role}`)}>
        {step?.next ? (
          <div className="stack">
            <ul className="start-list">
              {step.next.map((n) => (
                <li key={n.key}>
                  <button type="button" className="start-option" onClick={() => go(n.href)}>
                    <span className="start-option-text">
                      <span className="h3">{t(`start.sub.${n.key}.title`)}</span>
                      <span className="small muted">{t(`start.sub.${n.key}.body`)}</span>
                    </span>
                    <Icon name="arrowRight" />
                  </button>
                </li>
              ))}
            </ul>
            <div>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setStep(null)}>
                <Icon name="arrowLeft" />
                {t("start.back")}
              </button>
            </div>
          </div>
        ) : (
          <ul className="start-list">
            {CHOICES[role].map((c) => (
              <li key={c.key}>
                <button
                  type="button"
                  className="start-option"
                  onClick={() => (c.next ? setStep(c) : go(c.href!))}
                >
                  <span className="start-option-icon" aria-hidden="true">
                    <Icon name={c.icon} />
                  </span>
                  <span className="start-option-text">
                    <span className="h3">{t(`start.choice.${c.key}.title`)}</span>
                    <span className="small muted">{t(`start.choice.${c.key}.body`)}</span>
                  </span>
                  <Icon name="arrowRight" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!step ? <ResetFabButton label={t("start.resetPosition")} /> : null}
      </Dialog>
    </>
  );
}

/** Distance from the screen edge, and the smallest move that counts as a drag rather than a tap. */
const EDGE = 16;
const DRAG_THRESHOLD = 6;

/**
 * The floating Start button. A tap opens the wizard; a drag moves it, and on release it
 * snaps to the nearer side edge so it never covers the middle of a card. The position is
 * kept on this device.
 */
function StartFab({ label, hint, onOpen }: { label: string; hint: string; onOpen: () => void }) {
  const saved = useFabPosition();
  const press = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<{ left: number; top: number } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    press.current = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    p.moved = true;
    const r = e.currentTarget.getBoundingClientRect();
    setDrag({
      left: Math.min(Math.max(p.left + dx, EDGE / 2), window.innerWidth - r.width - EDGE / 2),
      top: Math.min(Math.max(p.top + dy, EDGE / 2), window.innerHeight - r.height - EDGE / 2),
    });
  };
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    press.current = null;
    if (!p?.moved) return;
    dragged.current = true;
    const r = e.currentTarget.getBoundingClientRect();
    saveFabPosition(r.left + r.width / 2 < window.innerWidth / 2 ? "left" : "right", r.top / window.innerHeight);
    setDrag(null);
  };

  // The saved height is clamped by CSS so the button stays clear of the header and the bottom bar.
  const style: CSSProperties | undefined = drag
    ? { left: drag.left, top: drag.top, right: "auto", bottom: "auto" }
    : saved
      ? {
          top: `clamp(${EDGE}px, ${(saved.top * 100).toFixed(2)}dvh, calc(100dvh - var(--bottom-nav) - 68px))`,
          bottom: "auto",
          ...(saved.side === "left" ? { left: EDGE, right: "auto" } : { right: EDGE, left: "auto" }),
        }
      : undefined;

  return (
    <button
      type="button"
      className="start-fab"
      data-dragging={drag ? "true" : undefined}
      aria-haspopup="dialog"
      title={hint}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        press.current = null;
        setDrag(null);
      }}
      onClick={() => {
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        onOpen();
      }}
    >
      <Icon name="plus" />
      {label}
    </button>
  );
}

/** Puts the Start button back in its default corner; shown in the wizard once it has been moved. */
export function ResetFabButton({ label }: { label: string }) {
  const saved = useFabPosition();
  if (!saved) return null;
  return (
    <button type="button" className="filter-reset" onClick={resetFabPosition}>
      {label}
    </button>
  );
}
