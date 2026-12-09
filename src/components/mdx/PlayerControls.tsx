"use client";
import type { ReactNode } from "react";

const icon = { viewBox: "0 0 16 16", "aria-hidden": true, className: "size-4", fill: "currentColor" } as const;
const stroke = { ...icon, fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const IconPlay = () => (
  <svg {...icon}>
    <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.4-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
  </svg>
);
export const IconPause = () => (
  <svg {...icon}>
    <rect x="3.6" y="2.8" width="3" height="10.4" rx="1" />
    <rect x="9.4" y="2.8" width="3" height="10.4" rx="1" />
  </svg>
);
export const IconBack = () => (
  <svg {...stroke}>
    <path d="M10 3 5 8l5 5" />
  </svg>
);
export const IconForward = () => (
  <svg {...stroke}>
    <path d="m6 3 5 5-5 5" />
  </svg>
);
export const IconReplay = () => (
  <svg {...stroke}>
    <path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3" />
  </svg>
);

/** Round control button: instant press feedback, spring release, 44px target on touch. */
export function ControlButton({
  label,
  onClick,
  disabled,
  primary,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`pressable inline-flex size-10 items-center justify-center rounded-full disabled:opacity-35 disabled:active:scale-100 max-sm:size-11 ${
        primary ? "bg-accent text-accent-fg hover:brightness-110" : "bg-bg-sunken text-fg hover:bg-separator"
      }`}
    >
      {children}
    </button>
  );
}
