import type { Range } from "./logic/ct";
import {
  defaultGroup,
  diffCells,
  gridTemplate,
  highlightSet,
  layoutSpans,
  lengthMismatches,
  lineRanges,
  opDisplay,
  resolveRow,
  splitCells,
  trackOf,
  type BitFormat,
  type BitTone,
  type SpanInput,
} from "./logic/bitgrid";

export type BitRow = {
  label?: string;
  /** Bits or hex; whitespace ignored. Never computed here: take it from the lesson or a tested `lib/` function. */
  value: string;
  /** `xor | and | or | add | shl | shr | rol | ror`, or any short string shown as is. */
  op?: string;
  /** Draws a rule above the row and sets it bold. */
  result?: boolean;
  /** 0-based cell indexes, `"0-3, 8"` like `Ct`. */
  highlight?: string | Range[];
  tone?: BitTone;
};

type BitGridProps = {
  title?: string;
  format?: BitFormat;
  /** Cells per visual group (bin: 4, hex: 1 byte). */
  group?: number;
  /** Cells per line; without it a long row scrolls inside the card. */
  wrap?: number;
  rows: BitRow[];
  /** Two rows (label or index) whose differing cells are marked. */
  diff?: [string | number, string | number];
  /** Labelled brackets under the grid. */
  spans?: SpanInput[];
};

const TONE: Record<BitTone, string> = {
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  note: "bg-note-soft text-note",
};

const CELL = { bin: "1.4em", hex: "2.05em" } as const;
/** Sticky label column; cells scrolling under it fade out at its edge. */
const GUTTER =
  "sticky left-0 z-10 bg-bg-elevated after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-2.5 after:bg-linear-to-r after:from-bg-elevated after:to-transparent";
const GAP = { bin: "0.55em", hex: "0.3em" } as const;

/**
 * Rows of bits or bytes laid out cell by cell, aligned column by column:
 * XOR of two blocks, a key schedule, padding, the avalanche effect. Display
 * only: it never computes anything. Server component, static HTML.
 */
export function BitGrid({ title, format = "bin", group, wrap, rows = [], diff, spans }: BitGridProps) {
  const fmt: BitFormat = format === "hex" ? "hex" : "bin";
  const cells = rows.map((r) => splitCells(r.value, fmt));
  const count = cells[0]?.length ?? 0;

  if (process.env.NODE_ENV !== "production") {
    for (const i of lengthMismatches(cells.map((c) => c.length))) {
      console.warn(`<BitGrid${title ? ` title="${title}"` : ""}>: row ${rows[i].label ?? i} has ${cells[i].length} cells, the first row has ${count}`);
    }
  }

  const g = group && group > 0 ? Math.floor(group) : defaultGroup(fmt);
  const width = Math.max(count, ...cells.map((c) => c.length));
  const lines = lineRanges(width, wrap);
  const labels = rows.map((r) => r.label);
  const diffRows = diff ? diff.map((ref) => resolveRow(ref, labels)) : [];
  const diffSet = diffRows.length === 2 && diffRows.every((i) => i >= 0) ? diffCells(cells[diffRows[0]], cells[diffRows[1]]) : new Set<number>();
  const highlights = rows.map((r, i) => highlightSet(r.highlight, cells[i].length));
  const pieces = layoutSpans(spans, width, wrap);
  const template = (n: number) => gridTemplate(n, g, CELL[fmt], GAP[fmt]);

  return (
    <figure
      data-bitgrid
      role="group"
      aria-label={title ?? "Grilă de biți"}
      className="not-prose my-6 w-full min-w-0 overflow-hidden rounded-[var(--radius-md)] border border-separator bg-bg-elevated [[data-stage]_&]:my-0"
    >
      {title && <figcaption className="text-headline px-4 pt-3">{title}</figcaption>}

      {/* Screen readers get each row as text; the cells below are visual. */}
      <ul className="sr-only">
        {rows.map((r, i) => {
          const op = opDisplay(r.op);
          return (
            <li key={i}>
              {[op?.name, r.label].filter(Boolean).join(" ")}: {cells[i].join(" ")}
            </li>
          );
        })}
        {pieces
          .filter((p) => p.label)
          .map((p, i) => (
            <li key={`s${i}`}>{p.label}</li>
          ))}
      </ul>

      <div
        aria-hidden
        // Any line that does not fit (no `wrap`, or a narrow screen) scrolls inside the card under an edge fade.
        className="overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)]"
      >
        <div className={`grid w-max grid-cols-[max-content_max-content] pt-3 pb-3.5 pr-8 font-mono text-[0.95rem] tabular-nums`}>
          {lines.map(([ls, le], line) => {
            const n = le - ls + 1;
            const linePieces = pieces.filter((p) => p.line === line);
            const levels = linePieces.length ? Math.max(...linePieces.map((p) => p.level)) + 1 : 0;
            return (
              <div key={line} className="contents">
                {rows.map((r, ri) => {
                  const op = opDisplay(r.op);
                  const band = line > 0 && ri === 0 ? "mt-4" : "";
                  const rule = `${r.result ? "mt-1 border-t-2 border-fg pt-1.5 font-semibold" : "py-px"} ${band}`;
                  return (
                    <div key={ri} className="contents">
                      <div className={`${GUTTER} flex items-center justify-between gap-3 pr-3 pl-4 ${rule}`}>
                        <span className={`font-sans ${r.result ? "font-semibold" : "font-medium text-fg-muted"}`}>{r.label}</span>
                        <span className="min-w-[1ch] text-center text-fg-muted">{op?.symbol}</span>
                      </div>
                      <div className={`grid gap-x-0.5 ${rule}`} style={{ gridTemplateColumns: template(n) }}>
                        {cells[ri].slice(ls, le + 1).map((c, k) => {
                          const idx = ls + k;
                          const lit = highlights[ri].has(idx);
                          const changed = diffSet.has(idx) && diffRows.includes(ri);
                          const tone = lit ? TONE[r.tone ?? "accent"] : changed ? "bg-warn-soft text-warn" : "";
                          return (
                            <span
                              key={idx}
                              data-cell={idx}
                              data-diff={changed || undefined}
                              className={`rounded-[0.3em] py-0.5 text-center ${tone} ${lit ? "font-semibold" : ""} ${changed ? "underline decoration-2 underline-offset-[3px]" : ""}`}
                              style={{ gridColumn: trackOf(k, g) }}
                            >
                              {c}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {levels > 0 && (
                  <div className="contents">
                    <div className={GUTTER} />
                    <div className="mt-1 grid gap-x-0.5 gap-y-1.5" style={{ gridTemplateColumns: template(n) }}>
                      {linePieces.map((p, i) => (
                        <div
                          key={i}
                          data-span
                          className="flex min-w-0 flex-col items-center"
                          style={{ gridColumn: `${trackOf(p.from, g)} / ${trackOf(p.to, g) + 1}`, gridRow: p.level + 1 }}
                        >
                          <span
                            className={`h-1.5 w-full border-b border-fg-subtle ${p.openStart ? "" : "rounded-bl-[3px] border-l"} ${p.openEnd ? "" : "rounded-br-[3px] border-r"}`}
                          />
                          {p.label && <span className="text-caption mt-0.5 font-sans whitespace-nowrap text-fg-muted">{p.label}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
