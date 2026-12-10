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
