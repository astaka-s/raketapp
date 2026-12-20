/**
 * One hand-drawn set on a 24px grid: 1.8 stroke, round caps and joins.
 * Each glyph is a literal of its screen: a house, a padel court from above,
 * two players, a racket and ball, a mortarboard, a calendar.
 */
import type { SVGProps } from "react";

export type IconName =
  | "home"
  | "academy"
  | "more"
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
  | "trophy"
  | "plus";

const paths: Record<IconName, React.ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  court: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M5 12h14M5 7.25h14M5 16.75h14M12 7.25v9.5" />
    </>
  ),
  racket: (
    <>
      <path d="M11 2.5c3.6 0 6 2.6 6 6.1 0 3.6-2.6 6.2-6 6.2s-6-2.6-6-6.2c0-3.5 2.4-6.1 6-6.1Z" />
      <path d="M9.6 14.6v2.4h2.8v-2.4M11 17v4.5M9 6.6h.01M13 6.6h.01M11 9h.01M9 11.4h.01M13 11.4h.01" />
      <circle cx="18.5" cy="18.5" r="2.3" />
    </>
  ),
  players: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19.5c.6-3.3 3-5.3 6-5.3s5.4 2 6 5.3M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17.6 14.6c1.9.7 3 2.4 3.4 4.9" />
    </>
  ),
  progress: <path d="M3 20h18M4 16l5-5 4 3 7-8M15 6h5v5" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
    </>
  ),
  class: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M8 20.5h8M12 16v4.5M7 8.5h6M7 11.5h9" />
    </>
  ),
  whistle: (
    <>
      <circle cx="9" cy="14" r="6" />
      <path d="M13 10h8v4h-5M9 14h.01" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <path d="M4 10.4 12 4l8 6.4V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19Z" />,
  academy: (
    <>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5Z" />
      <path d="M6.5 11.2v4.3c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.3M21.5 9v5" />
    </>
  ),
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="5.5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="18.5" cy="12" r="1.7" />
    </g>
  ),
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
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
