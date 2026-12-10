/**
 * Fractionation (Tema 2, slides 47–65): a symbol becomes two or more
 * coordinates. Polybius square, the Nihilist cipher and the straddling
 * checkerboard.
 */
import { keyRanks } from "./alphabet";

// ── Polybius square (slides 48–53) ──────────────────────────────────────────

export type Square = { cells: string; labels: string; size: number };

/** A square filled row by row with `cells`; rows and columns carry `labels`. */
export function square(cells: string, labels: string): Square {
  const size = labels.length;
  if (cells.length !== size * size) throw new RangeError(`a ${size}×${size} square needs ${size * size} symbols, got ${cells.length}`);
  if (new Set(cells).size !== cells.length) throw new RangeError("every symbol must appear exactly once");
  return { cells, labels, size };
}

export const rowsOf = (sq: Square): string[] => Array.from({ length: sq.size }, (_, r) => sq.cells.slice(r * sq.size, r * sq.size + sq.size));

/** Row and column index (0-based) of a symbol. */
export function locate(sq: Square, ch: string): [number, number] {
  const i = sq.cells.indexOf(ch);
  if (i < 0) throw new RangeError(`symbol ${ch} is not in the square`);
  return [Math.floor(i / sq.size), i % sq.size];
}

/** Each symbol becomes (row label, column label). */
export function polybiusEncrypt(text: string, sq: Square): string {
  return [...text]
    .map((ch) => {
      const [r, c] = locate(sq, ch);
      return sq.labels[r] + sq.labels[c];
    })
    .join("");
}

export function polybiusDecrypt(cipher: string, sq: Square): string {
  if (cipher.length % 2) throw new RangeError("odd number of coordinates");
  let out = "";
  for (let i = 0; i < cipher.length; i += 2) {
    const r = sq.labels.indexOf(cipher[i]);
    const c = sq.labels.indexOf(cipher[i + 1]);
    if (r < 0 || c < 0) throw new RangeError(`unknown label in ${cipher.slice(i, i + 2)}`);
    out += sq.cells[r * sq.size + c];
  }
  return out;
}

// ── Nihilist (slides 54–57) ─────────────────────────────────────────────────

/** The two-digit number of a letter in a square labelled 1…5: row·10 + column. */
export function nihilistNumber(sq: Square, ch: string): number {
  const [r, c] = locate(sq, ch);
  return (r + 1) * 10 + (c + 1);
}

/**
 * Nihilist encryption: plaintext numbers plus the repeated key numbers, as
 * whole integers (slide 55): sums above 99 stay three-digit (e.g. 108).
 */
export function nihilistEncrypt(text: string, key: string, sq: Square): number[] {
  const k = [...key].map((ch) => nihilistNumber(sq, ch));
  return [...text].map((ch, i) => nihilistNumber(sq, ch) + k[i % k.length]);
}

export function nihilistDecrypt(nums: readonly number[], key: string, sq: Square): string {
  const k = [...key].map((ch) => nihilistNumber(sq, ch));
  return nums
    .map((n, i) => {
      const v = n - k[i % k.length];
      return sq.cells[(Math.floor(v / 10) - 1) * sq.size + ((v % 10) - 1)];
    })
    .join("");
}

// ── Straddling checkerboard (slides 58–65) ──────────────────────────────────

export type Checkerboard = {
  /** The 10 column labels, left to right. */
  colLabels: number[];
  /** The digits that start the extra rows, in row order. */
  prefixes: number[];
  /** First row: symbol per column, null under a prefix digit. */
  top: (string | null)[];
  /** Extra rows, one per prefix. */
  rows: string[][];
};

/**
 * Column labels from a 10-letter keyword (Exemplul 2.1.17): the alphabetical
 * rank 1…10 of each letter, with 10 written as 0. PLAYWRIGHT → 6 5 1 0 9 7 4 2 3 8.
 */
export const checkerboardLabels = (keyword: string): number[] => keyRanks(keyword).map((r) => r % 10);

/**
 * Build the board: the first row takes the first symbols of `sequence` in
 * the columns whose label is not a prefix; the following rows take the rest,
 * ten at a time, one row per prefix.
 */
export function checkerboard(sequence: string, prefixes: number[], colLabels: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]): Checkerboard {
  if (colLabels.length !== 10 || new Set(colLabels).size !== 10) throw new RangeError("ten distinct column labels needed");
  const free = colLabels.filter((l) => !prefixes.includes(l)).length;
  if (sequence.length !== free + 10 * prefixes.length) throw new RangeError(`the board needs ${free + 10 * prefixes.length} symbols, got ${sequence.length}`);
  let pos = 0;
  const top = colLabels.map((l) => (prefixes.includes(l) ? null : sequence[pos++]));
  const rows = prefixes.map(() => [...sequence.slice(pos, (pos += 10))]);
  return { colLabels, prefixes, top, rows };
}

export function checkerboardCode(b: Checkerboard, ch: string): string {
  const t = b.top.indexOf(ch);
  if (t >= 0) return String(b.colLabels[t]);
  for (let r = 0; r < b.rows.length; r++) {
    const c = b.rows[r].indexOf(ch);
    if (c >= 0) return `${b.prefixes[r]}${b.colLabels[c]}`;
  }
  throw new RangeError(`symbol ${ch} is not on the board`);
}

export const checkerboardEncrypt = (text: string, b: Checkerboard): string => [...text].map((ch) => checkerboardCode(b, ch)).join("");

/** A prefix digit means "read one more digit"; any other digit is a one-digit code (slide 60). */
export function checkerboardDecrypt(digits: string, b: Checkerboard): string {
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    const d = Number(digits[i]);
    const r = b.prefixes.indexOf(d);
    if (r < 0) {
      out += b.top[b.colLabels.indexOf(d)];
    } else {
      const c = b.colLabels.indexOf(Number(digits[++i]));
      out += b.rows[r][c];
    }
  }
  return out;
}
