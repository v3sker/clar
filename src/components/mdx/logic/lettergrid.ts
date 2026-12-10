/**
 * Pure logic behind <LetterGrid>: normalising `cells`, resolving `marks` and
 * `notes` onto cells, and the plain-language description of every mark (so a
 * mark never relies on colour alone). Display only: nothing here encrypts.
 */

export const LETTERGRID_TONES = ["accent", "success", "warn", "danger", "note"] as const;
export type Tone = (typeof LETTERGRID_TONES)[number];

/** [row, col], 0-based. */
export type Coord = [row: number, col: number];

export type GridMark =
  | { cells: Coord[]; tone?: Tone }
  | { rect: [Coord, Coord]; tone?: Tone }
  | { row: number; tone?: Tone }
  | { col: number; tone?: Tone };

export type GridNote = { at: Coord; text: string };

/** A cell's text, or null when empty. */
export type Cell = string | null;

export type CellsInput = string | readonly string[] | readonly (readonly (string | null | undefined)[])[];

/**
 * Turn any accepted `cells` form into a rectangular grid of rows.
 * - a string with `cols`: one character per cell, whitespace ignored, filled row by row;
 * - `string[]`: one row per string, one character per cell, whitespace ignored;
 * - `string[][]`: one cell per entry (multi-character cells, e.g. hex bytes); `""`/null is empty.
 * Short rows are padded with empty cells to the widest row (or `cols`, if larger).
 */
export function normalizeCells(cells: CellsInput, cols?: number): Cell[][] {
  let rows: Cell[][];
  if (typeof cells === "string") {
    const chars = [...cells.replace(/\s+/g, "")];
    if (!cols || !Number.isInteger(cols) || cols < 1) throw new RangeError("<LetterGrid>: a string `cells` needs a positive integer `cols`");
    rows = [];
    for (let i = 0; i < chars.length; i += cols) rows.push(chars.slice(i, i + cols));
  } else {
    rows = cells.map((row) =>
      typeof row === "string" ? [...row.replace(/\s+/g, "")] : row.map((c) => (c == null || String(c).trim() === "" ? null : String(c).trim())),
    );
  }
  const width = Math.max(cols && Number.isInteger(cols) ? cols : 0, ...rows.map((r) => r.length), 0);
  return rows.map((r) => [...r, ...Array<Cell>(width - r.length).fill(null)]);
}

export type Rect = { top: number; left: number; bottom: number; right: number };

/**
 * Bounds of a rectangle given by two opposite corners in any order, clamped to
 * the grid. Null when it lies completely outside the grid.
 */
export function rectBounds([[r1, c1], [r2, c2]]: [Coord, Coord], rows: number, cols: number): Rect | null {
  if (![r1, c1, r2, c2].every(Number.isInteger)) return null;
  const top = Math.max(0, Math.min(r1, r2));
  const bottom = Math.min(rows - 1, Math.max(r1, r2));
  const left = Math.max(0, Math.min(c1, c2));
  const right = Math.min(cols - 1, Math.max(c1, c2));
  return top <= bottom && left <= right ? { top, left, bottom, right } : null;
}

export type Edges = { top?: Tone; right?: Tone; bottom?: Tone; left?: Tone };

export type CellState = {
  /** Soft bands from row/col marks, in mark order (bottom layer first). */
  bands: Tone[];
  /** Tone of the last `cells` mark that covers this cell. */
  fill?: Tone;
  /** Outline edges from `rect` marks (later marks win per edge). */
  edges: Edges;
  inRect: boolean;
  bandRow: boolean;
  bandCol: boolean;
  notes: string[];
};

export type ResolvedGrid = {
  cells: CellState[][];
  /** Band tone of each row header / column header (last mark wins). */
  rowBand: (Tone | undefined)[];
  colBand: (Tone | undefined)[];
};

const inGrid = (r: number, c: number, rows: number, cols: number) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 && r < rows && c < cols;

export function toneOf(tone: unknown): Tone {
  return (LETTERGRID_TONES as readonly unknown[]).includes(tone) ? (tone as Tone) : "accent";
}

/** Apply marks and notes to a rows × cols grid. Out-of-range marks are dropped, never thrown. */
export function resolveMarks(rows: number, cols: number, marks: readonly GridMark[] = [], notes: readonly GridNote[] = []): ResolvedGrid {
  const cells: CellState[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (): CellState => ({ bands: [], edges: {}, inRect: false, bandRow: false, bandCol: false, notes: [] })),
  );
  const rowBand: (Tone | undefined)[] = Array(rows).fill(undefined);
  const colBand: (Tone | undefined)[] = Array(cols).fill(undefined);

  for (const m of marks) {
    const tone = toneOf(m.tone);
    if ("cells" in m) {
      for (const [r, c] of m.cells ?? []) if (inGrid(r, c, rows, cols)) cells[r][c].fill = tone;
    } else if ("rect" in m) {
      const b = m.rect && rectBounds(m.rect, rows, cols);
      if (!b) continue;
      for (let r = b.top; r <= b.bottom; r++)
        for (let c = b.left; c <= b.right; c++) {
          const s = cells[r][c];
          s.inRect = true;
          if (r === b.top) s.edges.top = tone;
          if (r === b.bottom) s.edges.bottom = tone;
          if (c === b.left) s.edges.left = tone;
          if (c === b.right) s.edges.right = tone;
        }
    } else if ("row" in m) {
      if (!inGrid(m.row, 0, rows, Math.max(cols, 1))) continue;
      rowBand[m.row] = tone;
      for (const s of cells[m.row]) {
        s.bands.push(tone);
        s.bandRow = true;
      }
    } else if ("col" in m) {
      if (!inGrid(0, m.col, Math.max(rows, 1), cols)) continue;
      colBand[m.col] = tone;
      for (const row of cells) {
        row[m.col].bands.push(tone);
        row[m.col].bandCol = true;
      }
    }
  }
  for (const n of notes) {
    const [r, c] = n.at ?? [];
    if (inGrid(r, c, rows, cols) && n.text) cells[r][c].notes.push(String(n.text));
  }
  return { cells, rowBand, colBand };
}

/** Short screen-reader suffix for one cell, e.g. "marcat, în dreptunghi". Empty when unmarked. */
export function cellMarkText(s: CellState): string {
  const parts: string[] = [];
  if (s.fill) parts.push("marcat");
  if (s.inRect) parts.push("în dreptunghi");
  if (s.bandRow && s.bandCol) parts.push("la intersecția rândului și coloanei marcate");
  else if (s.bandRow) parts.push("rând marcat");
  else if (s.bandCol) parts.push("coloană marcată");
  if (s.notes.length) parts.push(`notă ${s.notes.join(", ")}`);
  return parts.join(", ");
}

function rowName(r: number, headers?: readonly string[]) {
  return headers?.[r] ? `rândul ${r + 1} (${headers[r]})` : `rândul ${r + 1}`;
}
function colName(c: number, headers?: readonly string[]) {
  return headers?.[c] ? `coloana ${c + 1} (${headers[c]})` : `coloana ${c + 1}`;
}

/**
 * One Romanian sentence per mark that lands on the grid, numbered as a reader
 * would count (1-based), with the cell contents for `cells` marks.
 */
export function describeMarks(
  grid: Cell[][],
  marks: readonly GridMark[] = [],
  headers: { rowHeaders?: readonly string[]; colHeaders?: readonly string[] } = {},
  empty = "gol",
): string[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const out: string[] = [];
  for (const m of marks) {
    if ("cells" in m) {
      const hits = (m.cells ?? []).filter(([r, c]) => inGrid(r, c, rows, cols));
      if (!hits.length) continue;
      const list = hits.map(([r, c]) => `${grid[r][c] ?? empty} (${rowName(r, headers.rowHeaders)}, ${colName(c, headers.colHeaders)})`);
      out.push(`${hits.length === 1 ? "Celulă marcată" : "Celule marcate"}: ${list.join("; ")}.`);
    } else if ("rect" in m) {
      const b = m.rect && rectBounds(m.rect, rows, cols);
      if (!b) continue;
      const span = (a: number, z: number, word: string) => (a === z ? `${word}ul ${a + 1}` : `${word}urile ${a + 1}–${z + 1}`);
      out.push(`Dreptunghi: ${span(b.top, b.bottom, "rând")}, ${b.left === b.right ? `coloana ${b.left + 1}` : `coloanele ${b.left + 1}–${b.right + 1}`}.`);
    } else if ("row" in m) {
      if (inGrid(m.row, 0, rows, Math.max(cols, 1))) out.push(`Marcat: ${rowName(m.row, headers.rowHeaders)}.`);
    } else if ("col" in m) {
      if (inGrid(0, m.col, Math.max(rows, 1), cols)) out.push(`Marcată: ${colName(m.col, headers.colHeaders)}.`);
    }
  }
  return out;
}
