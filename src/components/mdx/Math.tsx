import type { ReactNode } from "react";
import { segmentCt, type Range } from "./logic/ct";

/**
 * Monospace ciphertext, hex or bit string. `group` splits it in blocks,
 * `align="end"` counts groups from the right (like digits), `highlight`
 * marks characters by 0-based inclusive index ("0-3, 8"). Whitespace in
 * the value is ignored.
 */
export function Ct({
  children,
  value,
  group,
  align = "start",
  highlight,
  block,
  label,
}: {
  children?: string;
  value?: string;
  group?: number;
  align?: "start" | "end";
  highlight?: string | Range[];
  /** Display on its own line, with horizontal scroll if long. */
  block?: boolean;
  /** Small caption above, e.g. "Text cifrat". */
  label?: string;
}) {
  const raw = (value ?? children ?? "").toString();
  const groups = segmentCt(raw, { group, align, highlight });
  const body = groups.map((g, gi) => (
    <span key={gi} className={gi < groups.length - 1 ? "mr-[0.6ch]" : undefined}>
      {g.map((s, si) =>
        s.mark ? (
          <mark key={si} className="rounded-[0.25em] bg-warn-soft px-[0.1em] text-warn">
            {s.text}
          </mark>
        ) : (
          <span key={si}>{s.text}</span>
        ),
      )}
    </span>
  ));
  const base = "font-mono tabular-nums tracking-[0.02em] ";
  if (block) {
    return (
      <span data-ct className="not-prose my-4 block">
        {label && <span className="text-caption mb-1 block text-fg-muted">{label}</span>}
        <span className={`${base} block overflow-x-auto rounded-[var(--radius-sm)] border border-separator bg-bg-sunken px-3.5 py-2.5 text-[0.95rem] whitespace-nowrap`}>{body}</span>
      </span>
    );
  }
  return (
    <span data-ct className={`${base} rounded-[0.35em] border border-separator bg-bg-sunken px-[0.35em] py-[0.08em] text-[0.88em] whitespace-nowrap`}>
      {body}
    </span>
  );
}

/** A number written in a base: `<Num base={2}>1011</Num>` → 1011₂. Same grouping options as `Ct`. */
export function Num({ children, base, group, align = "end" }: { children: string | number; base?: number; group?: number; align?: "start" | "end" }) {
  const groups = segmentCt(String(children), { group, align });
  return (
    <span data-num className="font-mono tabular-nums">
      {groups.map((g, i) => (
        <span key={i} className={i < groups.length - 1 ? "mr-[0.5ch]" : undefined}>
          {g.map((s) => s.text).join("")}
        </span>
      ))}
      {base !== undefined && <sub className="ml-[0.1em] font-sans text-[0.7em] text-fg-muted">{base}</sub>}
    </span>
  );
}

/**
 * Numbered display equation: put `$$ … $$` inside. The number (1), (2) … is a
 * CSS counter, restarts in every lesson. Use `id` to link to it.
 */
export function Eq({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <div id={id} data-eq className="eq not-prose my-5 flex items-center gap-4 scroll-mt-24">
      <div className="min-w-0 flex-1 overflow-x-auto [&_.katex-display]:my-0">{children}</div>
      <span className="eq-number shrink-0 text-fg-muted tabular-nums" />
    </div>
  );
}
