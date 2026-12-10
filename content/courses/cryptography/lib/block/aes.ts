/**
 * AES (Rijndael with a 128-bit block), as in Material teoretic - Tema N4
 * (ru pp. 85–120, ro pp. 99–178) and FIPS-197.
 *
 * The state is 16 bytes in the order they are read in: byte k sits in row
 * k mod 4 and column ⌊k/4⌋ (s[r,c] = in[r + 4c], ru p. 88). Words of the
 * expanded key are 4-byte arrays [a0, a1, a2, a3].
 */
import { hex2, inverse, mul, pow, xtime } from "./gf256";

export type Bytes = number[];
export type Word = [number, number, number, number];

/** Nb, the number of 32-bit columns in the state (4 in AES). */
export const NB = 4;

/** Rounds for a key of Nk words (Table 2.3.14, ru p. 91). */
export function roundsFor(nk: number): number {
  if (nk === 4) return 10;
  if (nk === 6) return 12;
  if (nk === 8) return 14;
  throw new RangeError("an AES key has 4, 6 or 8 words (128, 192 or 256 bits)");
}

/* ---------- S-box ---------- */

/** The affine map of the S-box: b'_i = b_i ⊕ b_{i+4} ⊕ b_{i+5} ⊕ b_{i+6} ⊕ b_{i+7} ⊕ c_i, c = {63}. */
export function affine(b: number): number {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    const bit = ((b >> i) ^ (b >> ((i + 4) % 8)) ^ (b >> ((i + 5) % 8)) ^ (b >> ((i + 6) % 8)) ^ (b >> ((i + 7) % 8)) ^ (0x63 >> i)) & 1;
    r |= bit << i;
  }
  return r;
}

/** S-box entry derived from the field: the inverse in GF(2^8), then the affine map. */
export const sboxEntry = (b: number) => affine(inverse(b));

/** The Rijndael S-box (Table 2.3.15, ru p. 97), computed, not typed in. */
export const SBOX: readonly number[] = Array.from({ length: 256 }, (_, b) => sboxEntry(b));

/** The inverse S-box (Table 2.3.17, ru p. 119). */
export const INV_SBOX: readonly number[] = (() => {
  const inv = new Array<number>(256);
  SBOX.forEach((v, b) => (inv[v] = b));
  return inv;
})();

/* ---------- state helpers ---------- */

export const fromHex = (h: string): Bytes => {
  const s = h.replace(/\s+/g, "");
  if (s.length % 2) throw new RangeError("odd number of hex digits");
  return Array.from({ length: s.length / 2 }, (_, i) => parseInt(s.slice(2 * i, 2 * i + 2), 16));
};

/** "32 43 f6 …", bytes separated by spaces. */
export const toHex = (b: readonly number[]) => b.map(hex2).join(" ");

/** Rows of the 4×4 state, each as 4 hex strings: what a grid shows. */
export function stateRows(s: readonly number[]): string[][] {
  return [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => hex2(s[r + 4 * c])));
}

/** Column c of the state (a word). */
export const column = (s: readonly number[], c: number): Word => [s[4 * c], s[4 * c + 1], s[4 * c + 2], s[4 * c + 3]];

/* ---------- round transformations ---------- */

export const subBytes = (s: readonly number[]): Bytes => s.map((b) => SBOX[b]);
export const invSubBytes = (s: readonly number[]): Bytes => s.map((b) => INV_SBOX[b]);

/** Row r moves r places to the left: s'[r,c] = s[r, (c + r) mod 4] (ru p. 99). */
export function shiftRows(s: readonly number[]): Bytes {
  const out = new Array<number>(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[r + 4 * c] = s[r + 4 * ((c + r) % 4)];
  return out;
}

/** Row r moves r places to the right (ru p. 116). */
export function invShiftRows(s: readonly number[]): Bytes {
  const out = new Array<number>(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[r + 4 * ((c + r) % 4)] = s[r + 4 * c];
  return out;
}

/** The MixColumns matrix (ru p. 101) and its inverse (ru p. 120). */
export const MIX: readonly (readonly number[])[] = [
  [2, 3, 1, 1],
  [1, 2, 3, 1],
  [1, 1, 2, 3],
  [3, 1, 1, 2],
];
export const INV_MIX: readonly (readonly number[])[] = [
  [0x0e, 0x0b, 0x0d, 0x09],
  [0x09, 0x0e, 0x0b, 0x0d],
  [0x0d, 0x09, 0x0e, 0x0b],
  [0x0b, 0x0d, 0x09, 0x0e],
];

/** One output byte of MixColumns as its four products: s'_r = ⊕_k M[r][k]·s_k. */
export type MixTerm = { coef: number; byte: number; product: number };

/** The four products behind each output byte of one column. */
export function mixColumnTrace(col: readonly number[], matrix: readonly (readonly number[])[] = MIX): { terms: MixTerm[]; out: number }[] {
  return matrix.map((row) => {
    const terms = row.map((coef, k) => ({ coef, byte: col[k], product: mul(coef, col[k]) }));
    return { terms, out: terms.reduce((a, t) => a ^ t.product, 0) };
  });
}

export const mixColumn = (col: readonly number[], matrix: readonly (readonly number[])[] = MIX): Word =>
  mixColumnTrace(col, matrix).map((x) => x.out) as Word;

export function mixColumns(s: readonly number[]): Bytes {
  return [0, 1, 2, 3].flatMap((c) => mixColumn(column(s, c)));
}
export function invMixColumns(s: readonly number[]): Bytes {
  return [0, 1, 2, 3].flatMap((c) => mixColumn(column(s, c), INV_MIX));
}

/** XOR with a round key given as 16 bytes (4 words, one per column). */
export const addRoundKey = (s: readonly number[], k: readonly number[]): Bytes => s.map((b, i) => b ^ k[i]);

/* ---------- key expansion ---------- */

/** RotWord: [a0, a1, a2, a3] → [a1, a2, a3, a0] (ru p. 109). */
export const rotWord = (w: readonly number[]): Word => [w[1], w[2], w[3], w[0]];
/** SubWord: the S-box on each byte (ru p. 108). */
export const subWord = (w: readonly number[]): Word => w.map((b) => SBOX[b]) as Word;
/** Rcon_i = [x^(i-1), 00, 00, 00], i ≥ 1 (ru p. 109). */
export const rcon = (i: number): Word => [pow(2, i - 1), 0, 0, 0];
export const xorWord = (a: readonly number[], b: readonly number[]): Word => a.map((x, k) => x ^ b[k]) as Word;

export type KeyStep = {
  /** Index of the new word. */
  i: number;
  /** temp = w[i-1] at the start. */
  prev: Word;
  /** Set when i mod Nk = 0. */
  rot?: Word;
  /** Set when i mod Nk = 0, or (Nk = 8 and i mod Nk = 4). */
  sub?: Word;
  /** Rcon_{i/Nk}, set when i mod Nk = 0. */
  rcon?: Word;
  /** temp after the transformations. */
  temp: Word;
  /** w[i - Nk]. */
  back: Word;
  /** w[i] = w[i - Nk] ⊕ temp. */
  w: Word;
};

/** The expanded key w[0 … Nb(Nr+1) − 1] and how each word after the key was obtained (ru p. 107). */
export function expandKeyTrace(key: readonly number[]): { nk: number; nr: number; words: Word[]; steps: KeyStep[] } {
  const nk = key.length / 4;
  const nr = roundsFor(nk);
  const words: Word[] = [];
  for (let i = 0; i < nk; i++) words.push([key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]]);
  const steps: KeyStep[] = [];
  for (let i = nk; i < NB * (nr + 1); i++) {
    const prev = words[i - 1];
    const step: KeyStep = { i, prev, temp: prev, back: words[i - nk], w: prev };
    if (i % nk === 0) {
      step.rot = rotWord(prev);
      step.sub = subWord(step.rot);
      step.rcon = rcon(i / nk);
      step.temp = xorWord(step.sub, step.rcon);
    } else if (nk > 6 && i % nk === 4) {
      step.sub = subWord(prev);
      step.temp = step.sub;
    }
    step.w = xorWord(step.back, step.temp);
    words.push(step.w);
    steps.push(step);
  }
  return { nk, nr, words, steps };
}

export const expandKey = (key: readonly number[]) => expandKeyTrace(key).words;

/** Round key `round` (0 … Nr) as 16 bytes: words w[4·round … 4·round + 3]. */
export const roundKey = (words: readonly Word[], round: number): Bytes => words.slice(NB * round, NB * round + NB).flat();

/* ---------- cipher ---------- */

export type RoundTrace = {
  round: number;
  /** State at the start of the round. */
  start: Bytes;
  subBytes: Bytes;
  shiftRows: Bytes;
  /** Absent in the last round. */
  mixColumns?: Bytes;
  key: Bytes;
  /** State after AddRoundKey. */
  end: Bytes;
};

/** Encryption with every intermediate state (ru p. 94, Fig. 2.3.18). */
export function encryptTrace(input: readonly number[], key: readonly number[]) {
  if (input.length !== 16) throw new RangeError("an AES block has 16 bytes");
  const { words, nr } = expandKeyTrace(key);
  const key0 = roundKey(words, 0);
  let state = addRoundKey(input, key0);
  const rounds: RoundTrace[] = [];
  for (let round = 1; round <= nr; round++) {
    const start = state;
    const sb = subBytes(start);
    const sr = shiftRows(sb);
    const mc = round < nr ? mixColumns(sr) : undefined;
    const k = roundKey(words, round);
    state = addRoundKey(mc ?? sr, k);
    rounds.push({ round, start, subBytes: sb, shiftRows: sr, mixColumns: mc, key: k, end: state });
  }
  return { input: [...input], key0, rounds, output: state };
}

export const encrypt = (input: readonly number[], key: readonly number[]) => encryptTrace(input, key).output;

/** The inverse cipher, in the order of ru p. 115 (Fig. 2.3.27). */
export function decrypt(input: readonly number[], key: readonly number[]): Bytes {
  const words = expandKey(key);
  const nr = words.length / NB - 1;
  let state = addRoundKey(input, roundKey(words, nr));
  for (let round = nr - 1; round >= 1; round--) {
    state = invSubBytes(invShiftRows(state));
    state = invMixColumns(addRoundKey(state, roundKey(words, round)));
  }
  return addRoundKey(invSubBytes(invShiftRows(state)), roundKey(words, 0));
}

/** The xtime chain behind a·b: a, x·a, x²·a, …, and which of them are XORed (bits of b). */
export function xtimeChain(a: number, b: number): { powers: number[]; used: number[]; product: number } {
  const powers = [a & 0xff];
  for (let k = 1; k < 8; k++) powers.push(xtime(powers[k - 1]));
  const used = powers.map((_, k) => k).filter((k) => (b >> k) & 1);
  return { powers, used, product: used.reduce((acc, k) => acc ^ powers[k], 0) };
}
