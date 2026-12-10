/**
 * Original drawings for the home and Despre pages (DESIGN.md §6). Tokens only,
 * so they follow light/dark; decorative (the text next to them says the same).
 * The lens is Clar's signature: the logo, the covers and these drawings share it.
 */
import { useId } from "react";

/** Line lengths for "dense text", fixed so the drawing never changes between builds. */
const DENSE = [232, 248, 214, 240, 196, 252, 226, 244, 120, 236, 250, 208, 242, 230, 168, 246, 222, 238, 250, 140, 234];

/** Home hero: a dense lecture page; under the lens it reads as a clear lesson. */
export function LensOverPage({ className = "" }: { className?: string }) {
  const clip = useId();
  const cx = 368;
  const cy = 226;
  const r = 128;
  return (
    <svg viewBox="0 0 560 420" className={`text-fg-muted ${className}`} aria-hidden focusable="false">
      <defs>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      {/* The stack of pages */}
      <rect x="86" y="46" width="300" height="352" rx="12" fill="var(--bg-sunken)" stroke="var(--separator-strong)" />
      <rect x="70" y="32" width="300" height="352" rx="12" fill="var(--bg-elevated)" stroke="var(--separator-strong)" />
      <g fill="currentColor" opacity="0.24">
        {DENSE.map((w, i) => (
          <rect key={i} x="94" y={60 + i * 15} width={w} height="5" rx="2.5" />
        ))}
      </g>
      {/* The lens: what is under it reads clearly */}
      <circle cx={cx} cy={cy} r={r} fill="var(--bg-elevated)" />
      <g clipPath={`url(#${clip})`}>
        <rect x="270" y="124" width="132" height="12" rx="6" fill="var(--fg)" />
        <rect x="270" y="148" width="176" height="6" rx="3" fill="currentColor" opacity="0.45" />
        <rect x="270" y="162" width="150" height="6" rx="3" fill="currentColor" opacity="0.45" />
        {/* Worked example */}
        <rect x="262" y="186" width="200" height="76" rx="10" fill="var(--accent-soft)" />
        <rect x="262" y="186" width="4" height="76" rx="2" fill="var(--accent)" />
        {[1, 0, 1, 1, 0, 1].map((b, i) =>
          b ? (
            <rect key={i} x={282 + i * 26} y="202" width="18" height="18" rx="4" fill="var(--accent)" />
          ) : (
            <rect key={i} x={283 + i * 26} y="203" width="16" height="16" rx="3.5" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
          ),
        )}
        <rect x="282" y="236" width="120" height="6" rx="3" fill="var(--accent)" opacity="0.55" />
        {/* Check yourself */}
        <circle cx="281" cy="292" r="11" fill="var(--success-soft)" />
        <path d="M275.5 292.5l4 4 7-8" fill="none" stroke="var(--success)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="302" y="289" width="110" height="6" rx="3" fill="currentColor" opacity="0.45" />
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--accent)" strokeWidth="3.5" />
    </svg>
  );
}

/** Despre: course materials → guided lessons → progress kept in your browser. */
export function MaterialsToLessons({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 720 240" className={`text-fg-muted ${className}`} aria-hidden focusable="false">
      {/* 1. The professor's materials: a stack of dense pages */}
      <rect x="66" y="44" width="120" height="156" rx="8" fill="var(--bg-sunken)" stroke="var(--separator-strong)" />
      <rect x="56" y="34" width="120" height="156" rx="8" fill="var(--bg-elevated)" stroke="var(--separator-strong)" />
      <g fill="currentColor" opacity="0.26">
        {DENSE.slice(0, 15).map((w, i) => (
          <rect key={i} x="68" y={48 + i * 9} width={(w / 252) * 96} height="3.5" rx="1.75" />
        ))}
      </g>

      <Chevron x={232} />

      {/* 2. A guided lesson: heading, picture, worked example, check */}
      <rect x="282" y="24" width="156" height="192" rx="12" fill="var(--bg-elevated)" stroke="var(--separator-strong)" />
      <rect x="298" y="42" width="82" height="9" rx="4.5" fill="var(--fg)" />
      <rect x="298" y="60" width="118" height="4" rx="2" fill="currentColor" opacity="0.45" />
      {/* picture: two boxes and an arrow */}
      <rect x="298" y="76" width="124" height="46" rx="8" fill="var(--bg-sunken)" />
      <rect x="310" y="88" width="30" height="22" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="380" y="88" width="30" height="22" rx="5" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      <path d="M346 99h26m-6-5 6 5-6 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* worked example */}
      <rect x="298" y="132" width="124" height="40" rx="8" fill="var(--accent-soft)" />
      <rect x="298" y="132" width="3" height="40" rx="1.5" fill="var(--accent)" />
      <rect x="310" y="144" width="74" height="4" rx="2" fill="var(--accent)" opacity="0.6" />
      <rect x="310" y="155" width="96" height="4" rx="2" fill="var(--accent)" opacity="0.6" />
      {/* check */}
      <circle cx="306" cy="193" r="8" fill="var(--success-soft)" />
      <path d="M302 193.5l3 3 5-6" fill="none" stroke="var(--success)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="322" y="191" width="70" height="4" rx="2" fill="currentColor" opacity="0.45" />

      <Chevron x={488} />

      {/* 3. Progress in the browser, exportable to a file */}
      <rect x="538" y="44" width="148" height="122" rx="10" fill="var(--bg-elevated)" stroke="var(--separator-strong)" />
      <path d="M538 66h148" stroke="var(--separator-strong)" />
      {[552, 562, 572].map((x) => (
        <circle key={x} cx={x} cy="55" r="3" fill="currentColor" opacity="0.35" />
      ))}
      <rect x="552" y="80" width="120" height="6" rx="3" fill="var(--bg-sunken)" />
      <rect x="552" y="80" width="78" height="6" rx="3" fill="var(--accent)" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          {i < 2 ? (
            <>
              <circle cx="558" cy={106 + i * 20} r="6" fill="var(--success)" />
              <path d={`M555.2 ${106 + i * 20}l2 2 3.6-4`} fill="none" stroke="var(--bg-elevated)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <circle cx="558" cy={106 + i * 20} r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
          )}
          <rect x="572" y={104 + i * 20} width={[84, 70, 92][i]} height="4" rx="2" fill="currentColor" opacity="0.45" />
        </g>
      ))}
      {/* export: an arrow down into a file */}
      <path d="M612 176v24m-7-7 7 7 7-7" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M594 206v6a4 4 0 0 0 4 4h28a4 4 0 0 0 4-4v-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Chevron({ x }: { x: number }) {
  return (
    <path
      d={`M${x - 8} 106l10 14-10 14`}
      fill="none"
      stroke="var(--separator-strong)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
