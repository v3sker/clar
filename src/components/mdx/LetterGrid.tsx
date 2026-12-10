import { useId, type CSSProperties } from "react";
import {
  cellMarkText,
  describeMarks,
  normalizeCells,
  resolveMarks,
  type CellsInput,
  type CellState,
  type GridMark,
  type GridNote,
  type Tone,
} from "./logic/lettergrid";

export type { Coord, GridMark, GridNote, Tone } from "./logic/lettergrid";

const TEXT: Record<Tone, string> = {
  accent: "text-accent",
  success: "text-success",
  warn: "text-warn",
  danger: "text-danger",
  note: "text-note",
};

const soft = (t: Tone) => `linear-gradient(var(--${t}-soft), var(--${t}-soft))`;

/** Soft layers, top first: a fill (doubled, so it reads stronger than a band) over the row/col bands. */
function background(s: { fill?: Tone; bands: Tone[] }, base?: string): CSSProperties["background"] {
  const layers = [...(s.fill ? [soft(s.fill), soft(s.fill)] : []), ...[...s.bands].reverse().map(soft)];
  if (base) layers.push(base);
  return layers.length ? layers.join(", ") : undefined;
}

/** 2 px inset outline on the edges a `rect` mark draws on this cell. */
function outline({ edges }: CellState): string | undefined {
  const parts = [
    edges.top && `inset 0 2px 0 0 var(--${edges.top})`,
    edges.bottom && `inset 0 -2px 0 0 var(--${edges.bottom})`,
    edges.left && `inset 2px 0 0 0 var(--${edges.left})`,
    edges.right && `inset -2px 0 0 0 var(--${edges.right})`,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

/*
 * Edge fade while the grid scrolls horizontally: a mask whose fade width is
 * driven by the scroll position (scroll-driven animation), so it disappears at
 * the end of the scroll and when nothing overflows. Browsers without scroll
 * timelines simply scroll without the fade. Hoisted and de-duplicated by React.
 */
const FADE_CSS = `
@property --lg-fade { syntax: "<length>"; inherits: false; initial-value: 0px; }
@keyframes lg-fade { from { --lg-fade: 1.75rem; } to { --lg-fade: 0px; } }
[data-lettergrid-scroll] {
  mask-image: linear-gradient(to left, transparent, black var(--lg-fade));
  animation: lg-fade linear both;
  animation-timeline: scroll(self x);
}
@media print { [data-lettergrid-scroll] { mask-image: none; } }
`;

type LetterGridProps = {
  /** Heading above the grid; also the table's accessible name. */
  title?: string;
  /** A string (with `cols`), rows of characters, or rows of multi-character cells. "" or null is an empty cell. */
  cells: CellsInput;
  /** Cells per row; required when `cells` is a string. */
  cols?: number;
  colHeaders?: string[];
  rowHeaders?: string[];
  /** [row, col], 0-based. `tone`: accent | success | warn | danger | note (default accent). */
  marks?: GridMark[];
  /** Small corner label per cell (order numbers, grille holes). */
  notes?: GridNote[];
  /** What to show in empty cells, e.g. "·". Default: nothing. */
  empty?: string;
};

/**
 * A grid of letters or bytes: Playfair squares, transposition tables, the
 * tabula recta, an AES state. Display only: contents and marks come from the
 * lesson or a tested `lib/` function. A real <table>, server-rendered, no
 * motion; works as a `Stepper` step `visual` (mark different cells per step).
 *
 * Cells shrink to fit the card (down to 1.5rem), then the grid scrolls with
 * sticky row headers. Every mark is also spelled out for screen readers.
 */
export function LetterGrid({ title, cells, cols, colHeaders, rowHeaders, marks = [], notes = [], empty = "" }: LetterGridProps) {
  const id = useId();
  const grid = normalizeCells(cells, cols);
  const nRows = grid.length;
  const nCols = grid[0]?.length ?? 0;
  const { cells: state, rowBand, colBand } = resolveMarks(nRows, nCols, marks, notes);
  const descriptions = describeMarks(grid, marks, { rowHeaders, colHeaders });
  const hasRowHeaders = !!rowHeaders?.length;
  const hasColHeaders = !!colHeaders?.length;
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  const tableStyle = {
    // Columns to fit (+1 for the row headers); 1rem of breathing room in the card.
    "--lg-cell": `clamp(1.5rem, calc((100cqw - 1rem) / ${nCols + (hasRowHeaders ? 1 : 0)}), 2.75rem)`,
  } as CSSProperties;

  const cellBox = "h-[var(--lg-cell)] w-[var(--lg-cell)] min-w-[var(--lg-cell)] px-0.5 py-0 text-center align-middle whitespace-nowrap";
  const headerBox = `${cellBox} border-0 font-sans text-[max(0.7rem,calc(var(--lg-cell)*0.4))] font-medium text-fg-muted`;

  return (
    <div
      data-lettergrid
      className="not-prose my-7 w-full min-w-0 overflow-hidden rounded-[var(--radius-md)] border border-separator bg-bg-elevated text-fg shadow-[var(--shadow-sm)] [[data-stage]_&]:my-0 [[data-stage]_&]:shadow-none"
    >
      <style href="clar-lettergrid" precedence="default">
        {FADE_CSS}
      </style>
      {title && (
        <p id={titleId} className="text-headline px-4 pt-3.5 sm:px-5">
          {title}
        </p>
      )}
      <div data-lettergrid-scroll className="w-full overflow-x-auto py-3 [container-type:inline-size]">
        <table
          className="mx-auto w-auto border-collapse font-mono text-[max(0.75rem,calc(var(--lg-cell)*0.46))] leading-none tabular-nums"
          style={tableStyle}
          aria-labelledby={title ? titleId : undefined}
          aria-label={title ? undefined : "Grilă de litere"}
          aria-describedby={descriptions.length ? descId : undefined}
        >
          {hasColHeaders && (
            <thead>
              <tr>
                {hasRowHeaders && <td aria-hidden className={`${headerBox} sticky left-0 z-[1] bg-bg-elevated`} />}
                {Array.from({ length: nCols }, (_, c) => {
                  const band = colBand[c];
                  return (
                    <th key={c} scope="col" className={`${headerBox} pb-1 ${band ? `${TEXT[band]} font-semibold` : ""}`} style={{ background: band ? soft(band) : undefined }}>
                      {colHeaders?.[c] ?? ""}
                    </th>
                  );
                })}
              </tr>
            </thead>
          )}
          <tbody>
            {grid.map((row, r) => {
              const band = rowBand[r];
              return (
                <tr key={r}>
                  {hasRowHeaders && (
                    <th
                      scope="row"
                      className={`${headerBox} sticky left-0 z-[1] pr-1 shadow-[inset_-1px_0_0_var(--separator)] ${band ? `${TEXT[band]} font-semibold` : ""}`}
                      style={{ background: band ? `${soft(band)}, var(--bg-elevated)` : "var(--bg-elevated)" }}
                    >
                      {rowHeaders?.[r] ?? ""}
                    </th>
                  )}
                  {row.map((value, c) => {
                    const s = state[r][c];
                    const sr = cellMarkText(s);
                    return (
                      <td
                        key={c}
                        className={`${cellBox} relative border border-separator ${s.fill ? `${TEXT[s.fill]} font-semibold` : ""}`}
                        style={{ background: background(s), boxShadow: outline(s) }}
                      >
                        {value === null ? (
                          <>
                            <span aria-hidden className="text-fg-subtle">
                              {empty}
                            </span>
                            <span className="sr-only">gol</span>
                          </>
                        ) : (
                          value
                        )}
                        {s.notes.length > 0 && (
                          <span aria-hidden className="absolute top-[0.15em] left-[0.25em] font-sans text-[max(0.5rem,calc(var(--lg-cell)*0.24))] font-medium text-fg-muted">
                            {s.notes.join(",")}
                          </span>
                        )}
                        {sr && <span className="sr-only">, {sr}</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {descriptions.length > 0 && (
        <div id={descId} className="sr-only">
          {descriptions.join(" ")}
        </div>
      )}
    </div>
  );
}
