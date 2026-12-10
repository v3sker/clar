/**
 * The rotating Cardano grille (Tema 2, slides 20–24; Materialul teoretic -
 * Tema N2 (ro), slides 21–24, the Richelieu example).
 *
 * A square card with holes lies on a table of the same size. In the
 * professor's example the plaintext is written into the table row by row;
 * the letters visible through the holes are read left to right, top to
 * bottom; the card turns 90° clockwise and the next group is read; after
 * four orientations the groups, concatenated, are the ciphertext. The card
 * is valid only if its four orientations uncover every cell exactly once.
 */

export type Cell = [row: number, col: number];

/** The card turned 90° clockwise: cell (r, c) moves to (c, n − 1 − r). */
export function rotateClockwise(holes: readonly Cell[], n: number): Cell[] {
  return holes.map(([r, c]) => [c, n - 1 - r] as Cell);
}

/** Holes of the four orientations, in reading order (row-major) within each. */
export function orientations(holes: readonly Cell[], n: number): Cell[][] {
  const out: Cell[][] = [];
  let h: Cell[] = [...holes];
  for (let k = 0; k < 4; k++) {
    out.push([...h].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    h = rotateClockwise(h, n);
  }
  return out;
}

/**
 * How many times each cell is uncovered over the four orientations. A valid
 * grille has 1 everywhere (slide 21): this needs n even and n²/4 holes.
 */
export function coverage(holes: readonly Cell[], n: number): number[][] {
  const count = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (const o of orientations(holes, n)) for (const [r, c] of o) count[r][c]++;
  return count;
}

export function isValidGrille(holes: readonly Cell[], n: number): boolean {
  return coverage(holes, n).every((row) => row.every((v) => v === 1));
}

/** Write the text into an n × n table, row by row. */
export function tableOf(text: string, n: number): string[][] {
  if (text.length !== n * n) throw new RangeError(`the text must have exactly ${n * n} symbols`);
  return Array.from({ length: n }, (_, r) => [...text.slice(r * n, r * n + n)]);
}

/** The groups read through the four orientations and the ciphertext. */
export function grilleEncrypt(text: string, holes: readonly Cell[], n: number): { groups: string[]; cipher: string } {
  if (!isValidGrille(holes, n)) throw new RangeError("the grille does not uncover every cell exactly once");
  const table = tableOf(text, n);
  const groups = orientations(holes, n).map((o) => o.map(([r, c]) => table[r][c]).join(""));
  return { groups, cipher: groups.join("") };
}

/** Put each group back under its orientation's holes and read the table by rows. */
export function grilleDecrypt(cipher: string, holes: readonly Cell[], n: number): string {
  if (!isValidGrille(holes, n)) throw new RangeError("the grille does not uncover every cell exactly once");
  if (cipher.length !== n * n) throw new RangeError(`the ciphertext must have exactly ${n * n} symbols`);
  const table = Array.from({ length: n }, () => Array<string>(n).fill(""));
  let pos = 0;
  for (const o of orientations(holes, n)) for (const [r, c] of o) table[r][c] = cipher[pos++];
  return table.map((r) => r.join("")).join("");
}

/**
 * The 6 × 6 Richelieu card of the theory material (slide 22 of the 2026
 * presentation, Figura 2.1.3): the shaded cells are the holes.
 */
export const RICHELIEU_HOLES: Cell[] = [
  [0, 1], [0, 3], [0, 5],
  [1, 4],
  [2, 2],
  [3, 1], [3, 4],
  [4, 5],
  [5, 3],
];

/**
 * The table of Exemplul 2.1.7 exactly as the professor fills it: the text
 * EMINESCU A FOST UN MARE POET NATIONAL, spaces kept as "_". The space
 * between UN and MARE falls at the end of a row and is not written, so the
 * 37 characters of the sentence fill the 36 cells.
 */
export const RICHELIEU_TABLE = "EMINESCU_A_FOST_UNMARE_POET_NATIONAL";
