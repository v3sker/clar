/** Hand-drawn 16px stroke icons. currentColor, no emoji. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  ...p,
});

export const IconCheck = (p: P) => (
  <svg {...base(p)}>
    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
  </svg>
);
export const IconArrowRight = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 8h10M9 4l4 4-4 4" />
  </svg>
);
export const IconArrowUpRight = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 11 11 5M6 5h5v5" />
  </svg>
);
export const IconArrowLeft = (p: P) => (
  <svg {...base(p)}>
    <path d="M13 8H3M7 4 3 8l4 4" />
  </svg>
);
export const IconChevronRight = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </svg>
);
export const IconList = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h0M2.5 8h0M2.5 12h0" />
  </svg>
);
export const IconSliders = (p: P) => (
  <svg {...base(p)}>
    <path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6" />
    <circle cx="10" cy="4.5" r="1.5" />
    <circle cx="6" cy="11.5" r="1.5" />
  </svg>
);
export const IconClock = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 5v3.25l2 1.25" />
  </svg>
);
export const IconPencil = (p: P) => (
  <svg {...base(p)}>
    <path d="M10.5 3 13 5.5 6 12.5H3.5V10z" />
  </svg>
);
export const IconX = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
);
export const IconArrowUp = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 13V3M4 7l4-4 4 4" />
  </svg>
);
export const IconArrowDown = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 3v10M4 9l4 4 4-4" />
  </svg>
);
export const IconRotate = (p: P) => (
  <svg {...base(p)}>
    <path d="M13 8a5 5 0 1 1-1.5-3.55M13 2.5v3h-3" />
  </svg>
);
/** Glossary: an open book. */
export const IconBook = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 4.25C6.75 3.4 5 3 2.5 3v9.25c2.5 0 4.25.4 5.5 1.25 1.25-.85 3-1.25 5.5-1.25V3C11 3 9.25 3.4 8 4.25zM8 4.25v9.25" />
  </svg>
);
/** Practice exam: a sheet with a tick. */
export const IconExam = (p: P) => (
  <svg {...base(p)}>
    <path d="M10.5 2.5h1.25c.7 0 1.25.55 1.25 1.25v9c0 .7-.55 1.25-1.25 1.25h-7.5c-.7 0-1.25-.55-1.25-1.25v-9c0-.7.55-1.25 1.25-1.25H5.5" />
    <rect x="5.5" y="1.75" width="5" height="2" rx=".75" />
    <path d="M5.75 9.25 7.25 10.75 10.25 7.25" />
  </svg>
);
/** Sidebar toggle: a panel with a left column. */
export const IconSidebar = (p: P) => (
  <svg {...base(p)}>
    <rect x="2" y="2.75" width="12" height="10.5" rx="2" />
    <path d="M6.25 2.75v10.5" />
  </svg>
);
export const IconChevronDown = (p: P) => (
  <svg {...base(p)}>
    <path d="m4 6 4 4 4-4" />
  </svg>
);
export const IconChevronLeft = (p: P) => (
  <svg {...base(p)}>
    <path d="M10 3.5 5.5 8 10 12.5" />
  </svg>
);
/** Lab / individual work: a flask. */
export const IconFlask = (p: P) => (
  <svg {...base(p)}>
    <path d="M6.25 2h3.5M6.75 2v4.25L3 12.6c-.4.7.1 1.4.9 1.4h8.2c.8 0 1.3-.7.9-1.4L9.25 6.25V2M4.75 10h6.5" />
  </svg>
);
export const IconPalette = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 2.25a5.75 5.75 0 1 0 0 11.5c.9 0 1.35-.6 1.35-1.25 0-.9-.75-1.2-.75-2 0-.7.55-1.2 1.25-1.2h1.4c1.4 0 2.5-1 2.5-2.55 0-2.55-2.6-4.5-5.75-4.5Z" />
    <circle cx="5" cy="7" r=".6" fill="currentColor" stroke="none" />
    <circle cx="7.25" cy="4.9" r=".6" fill="currentColor" stroke="none" />
    <circle cx="10.25" cy="5.4" r=".6" fill="currentColor" stroke="none" />
  </svg>
);
export const IconSun = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="2.75" />
    <path d="M8 1.75v1.25M8 13v1.25M1.75 8H3M13 8h1.25M3.6 3.6l.9.9M11.5 11.5l.9.9M3.6 12.4l.9-.9M11.5 4.5l.9-.9" />
  </svg>
);
export const IconMoon = (p: P) => (
  <svg {...base(p)}>
    <path d="M13.25 9.6A5.5 5.5 0 0 1 6.4 2.75a5.5 5.5 0 1 0 6.85 6.85Z" />
  </svg>
);
export const IconMonitor = (p: P) => (
  <svg {...base(p)}>
    <rect x="2" y="2.75" width="12" height="8" rx="1.25" />
    <path d="M6 13.75h4M8 10.75v3" />
  </svg>
);
/** A ring a quarter full: saved progress. */
export const IconProgress = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="5.75" opacity=".35" />
    <path d="M8 2.25A5.75 5.75 0 0 1 13.75 8" />
  </svg>
);
/** Arrow out of a tray: save to a file. */
export const IconExport = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 10V2.5M5 5.25 8 2.25l3 3M3 9.5v2.75c0 .7.55 1.25 1.25 1.25h7.5c.7 0 1.25-.55 1.25-1.25V9.5" />
  </svg>
);
/** Arrow into a tray: load from a file. */
export const IconImport = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 2.25V9.5M5 6.75l3 3 3-3M3 9.5v2.75c0 .7.55 1.25 1.25 1.25h7.5c.7 0 1.25-.55 1.25-1.25V9.5" />
  </svg>
);
export const IconTrash = (p: P) => (
  <svg {...base(p)}>
    <path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4 4.25l.6 8.5c.05.6.55 1 1.1 1h4.6c.55 0 1.05-.4 1.1-1l.6-8.5M6.75 6.75v4.5M9.25 6.75v4.5" />
  </svg>
);
