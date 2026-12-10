/**
 * Pure logic behind <BitGrid>: cell splitting, line wrapping, diff, span
 * layout and grid tracks. Display only: nothing here computes XOR & co.
 */
import { parseRanges, type Range } from "./ct";

export type BitFormat = "bin" | "hex";
export const BIT_TONES = ["accent", "success", "warn", "danger", "note"] as const;
export type BitTone = (typeof BIT_TONES)[number];

/**
 * Split a value into cells, whitespace ignored. `bin`: one character per
 * cell. `hex`: one byte (two hex digits) per cell, upper-cased; an odd
 * trailing digit stays a cell of its own so nothing is hidden.
 */
export function splitCells(value: string, format: BitFormat = "bin"): string[] {
  const chars = [...String(value ?? "").replace(/\s+/g, "")];
  if (format !== "hex") return chars;
  const cells: string[] = [];
  for (let i = 0; i < chars.length; i += 2) cells.push(chars.slice(i, i + 2).join("").toUpperCase());
  return cells;
}

/** Default cells per visual group: a nibble for bits, one byte for hex. */
export function defaultGroup(format: BitFormat): number {
  return format === "hex" ? 1 : 4;
}

/** Cell index ranges of each line: one line with no `wrap`, else `wrap` cells per line. */
export function lineRanges(count: number, wrap?: number): Range[] {
  if (count <= 0) return [];
  const size = wrap && wrap > 0 ? Math.floor(wrap) : count;
  const lines: Range[] = [];
  for (let s = 0; s < count; s += size) lines.push([s, Math.min(count, s + size) - 1]);
  return lines;
}

/** Index of a row referenced by label or by 0-based index; -1 if none. */
export function resolveRow(ref: string | number, labels: (string | undefined)[]): number {
  if (typeof ref === "number") return Number.isInteger(ref) && ref >= 0 && ref < labels.length ? ref : -1;
  return labels.indexOf(ref);
}

/** Cell indexes where two cell lists differ (a missing cell counts as different). */
export function diffCells(a: string[], b: string[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.add(i);
  return out;
}

/** Indexes of rows whose length differs from the first row's (dev warning). */
export function lengthMismatches(lengths: number[]): number[] {
  return lengths.flatMap((n, i) => (i > 0 && n !== lengths[0] ? [i] : []));
}

/** Set of cell indexes covered by a highlight spec ("0-3, 8"). */
export function highlightSet(spec: string | Range[] | undefined, length: number): Set<number> {
  const out = new Set<number>();
  for (const [a, b] of parseRanges(spec, length)) for (let i = a; i <= b; i++) out.add(i);
  return out;
}

/**
 * Grid columns for a line of `n` cells grouped by `group`: a narrow gap track
 * sits between groups, so a cell column `c` maps to 1-based grid line
 * `trackOf(c, group)`. Every row and span line uses the same template, which
 * keeps rows aligned column by column.
 */
export function trackOf(col: number, group: number): number {
  const g = group > 0 ? Math.floor(group) : 0;
  return col + (g ? Math.floor(col / g) : 0) + 1;
}

export function gridTemplate(n: number, group: number, cell: string, gap: string): string {
  const g = group > 0 ? Math.floor(group) : 0;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    if (g && i > 0 && i % g === 0) parts.push(gap);
    parts.push(cell);
  }
  return parts.join(" ");
}

export type SpanInput = { range: string; label?: string };
export type SpanPiece = {
  /** Line the piece sits under. */
  line: number;
  /** First and last column within that line, inclusive. */
  from: number;
  to: number;
  /** Stacking level when spans overlap on a line (0 = closest to the cells). */
  level: number;
  /** Label, on the first piece of a span only. */
  label?: string;
  /** The span continues on the previous / next line. */
  openStart: boolean;
  openEnd: boolean;
};

/**
 * Lay out labelled brackets under the grid. Each span covers the first range
 * of its spec (from its first to its last cell); a span that crosses a line
 * break is cut into pieces. Overlapping pieces on one line stack downwards.
 */
export function layoutSpans(spans: SpanInput[] | undefined, count: number, wrap?: number): SpanPiece[] {
  if (!spans?.length || count <= 0) return [];
  const lines = lineRanges(count, wrap);
  const pieces: SpanPiece[] = [];
  for (const span of spans) {
    const ranges = parseRanges(span.range, count);
    if (!ranges.length) continue;
    const start = Math.min(...ranges.map((r) => r[0]));
    const end = Math.max(...ranges.map((r) => r[1]));
    let first = true;
    lines.forEach(([ls, le], line) => {
      const a = Math.max(start, ls);
      const b = Math.min(end, le);
      if (a > b) return;
      pieces.push({ line, from: a - ls, to: b - ls, level: 0, label: first ? span.label : undefined, openStart: a > start, openEnd: b < end });
      first = false;
    });
  }
  // Greedy stacking per line, in input order.
  const taken = new Map<string, Range[]>();
  for (const p of pieces) {
    let level = 0;
    while ((taken.get(`${p.line}:${level}`) ?? []).some(([a, b]) => p.from <= b && a <= p.to)) level++;
    p.level = level;
    const key = `${p.line}:${level}`;
    taken.set(key, [...(taken.get(key) ?? []), [p.from, p.to]]);
  }
  return pieces;
}

const OPS: Record<string, { symbol: string; name: string }> = {
  xor: { symbol: "⊕", name: "XOR" },
  and: { symbol: "∧", name: "AND" },
  or: { symbol: "∨", name: "OR" },
  add: { symbol: "+", name: "plus" },
  shl: { symbol: "≪", name: "deplasare la stânga" },
  shr: { symbol: "≫", name: "deplasare la dreapta" },
  rol: { symbol: "⋘", name: "rotire la stânga" },
  ror: { symbol: "⋙", name: "rotire la dreapta" },
};

/** Symbol drawn in the gutter and its spoken name; unknown ops are shown as is. */
export function opDisplay(op: string | undefined): { symbol: string; name: string } | undefined {
  if (!op) return undefined;
  return OPS[op] ?? { symbol: op, name: op };
}
