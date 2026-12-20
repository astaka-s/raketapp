/**
 * A small hand-drawn set with square caps and a heavy stroke to match the
 * condensed type. Each glyph is a literal of its screen: a court, a racket,
 * four players, a rising line, a calendar.
 */
import type { SVGProps } from "react";

export type IconName =
  | "court"
  | "racket"
  | "players"
  | "progress"
  | "calendar"
  | "class"
  | "whistle"
  | "menu"
  | "close"
  | "sun"
  | "moon"
  | "clock"
  | "money"
  | "rules"
  | "user"
  | "camera"
  | "image"
  | "arrowLeft"
  | "arrowRight"
  | "star"
  | "trophy";

const paths: Record<IconName, React.ReactNode> = {
  court: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M3 12h18M12 7v10M7 7v10M17 7v10" />
    </>
  ),
  racket: (
    <>
      <path d="M8 2h8a3 3 0 0 1 3 3v6a7 7 0 0 1-7 7 7 7 0 0 1-7-7V5a3 3 0 0 1 3-3Z" />
      <path d="M12 18v4M10 7h.01M14 7h.01M10 11h.01M14 11h.01" />
    </>
  ),
  players: (
    <>
      <circle cx="8" cy="7" r="3" />
      <circle cx="16" cy="7" r="3" />
      <path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M12 20c0-3.5 1.8-6 4-6s6 2.5 6 6" />
    </>
  ),
  progress: <path d="M3 20h18M4 16l5-5 4 3 7-8M15 6h5v5" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" />
      <path d="M3 10h18M8 3v4M16 3v4M7 14h3v3H7z" />
    </>
  ),
  class: (
    <>
      <path d="M3 6h18v11H3z" />
      <path d="M8 21h8M12 17v4M7 10h6M7 13h9" />
    </>
  ),
  whistle: (
    <>
      <circle cx="9" cy="14" r="6" />
      <path d="M13 10h8v4h-5M9 14h.01" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />,
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0Z" />
      <path d="M7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4M12 14v4M8 21h8M9 18h6" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  rules: (
    <>
      <path d="M5 3h10l4 4v14H5Z" />
      <path d="M9 11h6M9 15h6M9 7h3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h4l2-3h4l2 3h4v12H4Z" />
      <circle cx="12" cy="14" r="3.5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M3 17l5-5 4 4 3-3 6 6" />
    </>
  ),
  money: (
    <>
      <rect x="2" y="6" width="20" height="12" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9v6M18 9v6" />
    </>
  ),
};

export function Icon({ name, ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
