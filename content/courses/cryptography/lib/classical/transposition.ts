/**
 * Transposition ciphers of Tema 2 (slides 8–28): the symbols stay the same,
 * only their positions change.
 */
import { denseRanks, keyRanks } from "./alphabet";

// ── Permutation of a block (slides 8–11; problem 8) ─────────────────────────

/** Check that π is a permutation of 1…n (1-based, as written on the slides). */
export function assertPermutation(pi: readonly number[]): void {
  const n = pi.length;
  const seen = new Set(pi);
  if (seen.size !== n || pi.some((v) => !Number.isInteger(v) || v < 1 || v > n)) throw new RangeError(`not a permutation of 1…${n}: ${pi.join(",")}`);
}

/** One block by c_i = m_{π(i)} (problem 8): the i-th output takes the π(i)-th input. */
export function permuteBlock(block: string, pi: readonly number[]): string {
  assertPermutation(pi);
  if (block.length !== pi.length) throw new RangeError("block length must equal the permutation length");
  return pi.map((p) => block[p - 1]).join("");
}

/** The inverse permutation: if c_i = m_{π(i)} then m_j = c_{π⁻¹(j)}. */
export function inversePermutation(pi: readonly number[]): number[] {
  assertPermutation(pi);
  const inv = Array<number>(pi.length);
  pi.forEach((p, i) => (inv[p - 1] = i + 1));
  return inv;
}

/** Applying π first and then ρ (both by c_i = m_{·(i)}) equals one permutation σ(i) = π(ρ(i)). */
export function composePermutations(pi: readonly number[], rho: readonly number[]): number[] {
  assertPermutation(pi);
  assertPermutation(rho);
  return rho.map((r) => pi[r - 1]);
}

/** Every block of the text through the same permutation (slide 9). */
export function permuteBlocks(text: string, pi: readonly number[]): string {
  const n = pi.length;
  if (text.length % n !== 0) throw new RangeError(`text length ${text.length} is not a multiple of ${n}`);
  let out = "";
  for (let i = 0; i < text.length; i += n) out += permuteBlock(text.slice(i, i + n), pi);
  return out;
}

// ── Rail Fence and Redefence (slides 13–14) ────────────────────────────────

/**
 * The rail (0-based) of every position of a zigzag on `rails` lines that
 * starts on line `start` (1-based). It moves down, except when it starts on
 * the bottom line. Slide 13 starts on the bottom of 2 lines; slide 14 on line 1.
 */
export function zigzagRails(length: number, rails: number, start = 1): number[] {
  if (rails < 2) throw new RangeError("a zigzag needs at least 2 lines");
  let r = start - 1;
  let dir = r === rails - 1 ? -1 : 1;
  const out: number[] = [];
  for (let i = 0; i < length; i++) {
    out.push(r);
    if (r + dir < 0 || r + dir >= rails) dir = -dir;
    r += dir;
  }
  return out;
}

/** The lines of the zigzag as strings, top line first. */
export function zigzagLines(text: string, rails: number, start = 1): string[] {
  const lines = Array.from({ length: rails }, () => "");
  zigzagRails(text.length, rails, start).forEach((r, i) => (lines[r] += text[i]));
  return lines;
}

/** Rail Fence: read the lines top to bottom. */
export function railFenceEncrypt(text: string, rails: number, start = 1): string {
  return zigzagLines(text, rails, start).join("");
}

/** Line read order of Redefence: line i is read in position ranks[i] (CASH → 2, 1, 4, 3). */
export function redefenceEncrypt(text: string, key: string, start = 1): string {
  const lines = zigzagLines(text, key.length, start);
  const ranks = keyRanks(key);
  return ranks
    .map((rank, i) => ({ rank, line: lines[i] }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.line)
    .join("");
}

/** Undo Redefence (Rail Fence is the key 1, 2, …, k): rebuild the line lengths, then walk the zigzag. */
export function redefenceDecrypt(cipher: string, key: string, start = 1): string {
  const rails = key.length;
  const path = zigzagRails(cipher.length, rails, start);
  const lengths = Array<number>(rails).fill(0);
  path.forEach((r) => lengths[r]++);
  const ranks = keyRanks(key);
  const order = ranks.map((rank, i) => ({ rank, i })).sort((a, b) => a.rank - b.rank);
  const lines: string[] = Array(rails).fill("");
  let pos = 0;
  for (const { i } of order) {
    lines[i] = cipher.slice(pos, pos + lengths[i]);
    pos += lengths[i];
  }
  const next = Array<number>(rails).fill(0);
  return path.map((r) => lines[r][next[r]++]).join("");
}

export function railFenceDecrypt(cipher: string, rails: number, start = 1): string {
  const identity = String.fromCharCode(...Array.from({ length: rails }, (_, i) => 65 + i));
  return redefenceDecrypt(cipher, identity, start);
}

// ── Route cipher (slide 15) ─────────────────────────────────────────────────

/** Write the text down the columns of a table with `rows` rows. */
export function writeByColumns(text: string, rows: number): string[][] {
  const cols = Math.ceil(text.length / rows);
  const grid = Array.from({ length: rows }, () => Array<string>(cols).fill(""));
  [...text].forEach((ch, i) => (grid[i % rows][Math.floor(i / rows)] = ch));
  return grid;
}

/** Read a table in a clockwise spiral towards the centre, starting at the top-right corner. */
export function spiralFromTopRight(grid: readonly (readonly string[])[]): string {
  let top = 0;
  let bottom = grid.length - 1;
  let left = 0;
  let right = grid[0].length - 1;
  let out = "";
  while (top <= bottom && left <= right) {
    for (let r = top; r <= bottom; r++) out += grid[r][right];
    right--;
    if (top <= bottom) for (let c = right; c >= left; c--) out += grid[bottom][c];
    bottom--;
    if (left <= right) for (let r = bottom; r >= top; r--) out += grid[r][left];
    left++;
    if (top <= bottom) for (let c = left; c <= right; c++) out += grid[top][c];
    top++;
  }
  return out;
}

// ── Columnar transposition (slides 16–18) ───────────────────────────────────

/** Write row by row under a key of m letters; the last row may stay incomplete. */
export function writeRows(text: string, m: number): string[][] {
  const rows: string[][] = [];
  for (let i = 0; i < text.length; i += m) rows.push([...text.slice(i, i + m)]);
  return rows;
}

/** Column c (0-based) of a table written by rows. */
function column(rows: string[][], c: number): string {
  return rows.map((r) => r[c] ?? "").join("");
}

/**
 * Columnar transposition: write by rows under the key, read the columns in
 * the order of the key ranks. With `filler` the last row is completed first
 * (regular variant, slide 17); without it the table stays irregular (slide 18).
 */
export function columnarEncrypt(text: string, key: string, filler?: string): string {
  const m = key.length;
  let t = text;
  if (filler !== undefined && t.length % m !== 0) {
    const need = m - (t.length % m);
    if (filler.length < need) throw new RangeError(`filler needs ${need} symbols`);
    t += filler.slice(0, need);
  }
  const rows = writeRows(t, m);
  return readColumnsInOrder(rows, keyRanks(key));
}

function readColumnsInOrder(rows: string[][], ranks: number[]): string {
  return ranks
    .map((rank, c) => ({ rank, c }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ c }) => column(rows, c))
    .join("");
}

/**
 * Column lengths of an irregular table (slides 16, 18; laboratory):
 * N = q·m + r, the first r columns hold q + 1 symbols, the others q.
 */
export function columnLengths(n: number, m: number): number[] {
  const q = Math.floor(n / m);
  const r = n % m;
  return Array.from({ length: m }, (_, c) => (c < r ? q + 1 : q));
}

/** Undo the columnar transposition (irregular, or regular when N is a multiple of m). */
export function columnarDecrypt(cipher: string, key: string): string {
  const m = key.length;
  const lengths = columnLengths(cipher.length, m);
  const ranks = keyRanks(key);
  const cols: string[] = Array(m).fill("");
  let pos = 0;
  for (const { c } of ranks.map((rank, c) => ({ rank, c })).sort((a, b) => a.rank - b.rank)) {
    cols[c] = cipher.slice(pos, pos + lengths[c]);
    pos += lengths[c];
  }
  let out = "";
  for (let r = 0; r < lengths[0]; r++) for (let c = 0; c < m; c++) if (r < cols[c].length) out += cols[c][r];
  return out;
}

// ── Myszkowski (slide 19) ───────────────────────────────────────────────────

/** Columns with the same rank are read together, row by row, left to right. */
export function myszkowskiEncrypt(text: string, key: string): string {
  const ranks = denseRanks(key);
  const rows = writeRows(text, key.length);
  let out = "";
  for (let rank = 1; rank <= Math.max(...ranks); rank++) {
    const cols = ranks.flatMap((r, c) => (r === rank ? [c] : []));
    for (const row of rows) for (const c of cols) if (row[c] !== undefined) out += row[c];
  }
  return out;
}

export function myszkowskiDecrypt(cipher: string, key: string): string {
  const ranks = denseRanks(key);
  const m = key.length;
  const lengths = columnLengths(cipher.length, m);
  const nRows = lengths[0];
  const grid = Array.from({ length: nRows }, () => Array<string>(m).fill(""));
  let pos = 0;
  for (let rank = 1; rank <= Math.max(...ranks); rank++) {
    const cols = ranks.flatMap((r, c) => (r === rank ? [c] : []));
    for (let r = 0; r < nRows; r++) for (const c of cols) if (r < lengths[c]) grid[r][c] = cipher[pos++];
  }
  return grid.map((r) => r.join("")).join("");
}

// ── Double columnar transposition (slides 25–26) ────────────────────────────

export function doubleColumnarEncrypt(text: string, key1: string, key2: string): { first: string; second: string } {
  const first = columnarEncrypt(text, key1);
  return { first, second: columnarEncrypt(first, key2) };
}

export function doubleColumnarDecrypt(cipher: string, key1: string, key2: string): string {
  return columnarDecrypt(columnarDecrypt(cipher, key2), key1);
}

// ── Row and column transposition (slides 27–28) ─────────────────────────────

/**
 * Rows and columns permuted by labels (Exemplul 2.1.9): write by rows in a
 * table with `colLabels.length` columns and `rowLabels.length` rows (empty
 * cells become `blank`), sort the columns by their labels, then the rows,
 * and read column by column, top to bottom. Returns the three tables too.
 */
export function rowColumnEncrypt(
  text: string,
  colLabels: readonly number[],
  rowLabels: readonly number[],
  blank = "_",
): { written: string[][]; colsSorted: string[][]; rowsSorted: string[][]; cipher: string } {
  const m = colLabels.length;
  const n = rowLabels.length;
  if (text.length > m * n) throw new RangeError("text does not fit the table");
  const padded = text.padEnd(m * n, blank);
  const written = Array.from({ length: n }, (_, r) => [...padded.slice(r * m, r * m + m)]);
  const colOrder = colLabels.map((l, c) => ({ l, c })).sort((a, b) => a.l - b.l).map((x) => x.c);
  const colsSorted = written.map((row) => colOrder.map((c) => row[c]));
  const rowOrder = rowLabels.map((l, r) => ({ l, r })).sort((a, b) => a.l - b.l).map((x) => x.r);
  const rowsSorted = rowOrder.map((r) => colsSorted[r]);
  let cipher = "";
  for (let c = 0; c < m; c++) for (let r = 0; r < n; r++) cipher += rowsSorted[r][c];
  return { written, colsSorted, rowsSorted, cipher };
}

export function rowColumnDecrypt(cipher: string, colLabels: readonly number[], rowLabels: readonly number[], blank = "_"): string {
  const m = colLabels.length;
  const n = rowLabels.length;
  if (cipher.length !== m * n) throw new RangeError("the cipher must fill the table");
  const rowsSorted = Array.from({ length: n }, () => Array<string>(m).fill(""));
  for (let c = 0; c < m; c++) for (let r = 0; r < n; r++) rowsSorted[r][c] = cipher[c * n + r];
  const rowOrder = rowLabels.map((l, r) => ({ l, r })).sort((a, b) => a.l - b.l).map((x) => x.r);
  const colsSorted: string[][] = Array(n);
  rowOrder.forEach((r, i) => (colsSorted[r] = rowsSorted[i]));
  const colOrder = colLabels.map((l, c) => ({ l, c })).sort((a, b) => a.l - b.l).map((x) => x.c);
  const written = colsSorted.map((row) => {
    const out = Array<string>(m);
    colOrder.forEach((c, i) => (out[c] = row[i]));
    return out;
  });
  return written
    .map((r) => r.join(""))
    .join("")
    .replace(new RegExp(`${blank.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}+$`), "");
}

/** Number of (row, column) permutation pairs for an n × m table: n!·m! (slide 27). */
export function rowColumnKeyCount(n: number, m: number): bigint {
  const fact = (k: number): bigint => (k <= 1 ? 1n : BigInt(k) * fact(k - 1));
  return fact(n) * fact(m);
}
