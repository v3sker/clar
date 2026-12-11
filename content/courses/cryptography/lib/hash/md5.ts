/**
 * MD5 (RFC 1321; slides 62–76 of Tema 6): 4 rounds × 16 steps on 512-bit
 * blocks. The trace of every step feeds the Stepper in the lesson.
 */
import { add32, blockWords32, MD_PAD, mdPad, not32, rotl32, toHex, wordsToBytes32 } from "./words";
import { mdF, mdH, type HashStep, type Regs } from "./md4";

export type { HashStep, Regs };

export const MD5_IV: Regs = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];

/** Slide 63; the negation bars are restored from the slide images: G = (u ∧ w) ∨ (v ∧ ¬w). */
export const md5G = (u: number, v: number, w: number): number => ((u & w) | (v & not32(w))) >>> 0;
/** Slide 64: I = v ⊕ (u ∨ ¬w). */
export const md5I = (u: number, v: number, w: number): number => (v ^ (u | not32(w))) >>> 0;

export const MD5_FUNCTIONS = [mdF, md5G, mdH, md5I] as const;
export const MD5_NAMES = ["F", "G", "H", "I"] as const;

/** Slide 66: K[j] = ⌊2³² · |sin(j + 1)|⌋, j = 0…63 (sin in radians). */
export const MD5_K: readonly number[] = Array.from({ length: 64 }, (_, j) => Math.floor(2 ** 32 * Math.abs(Math.sin(j + 1))) >>> 0);

/** Slide 67: the word index of global step j. */
export const md5Index = (j: number): number => [j, 5 * j + 1, 3 * j + 5, 7 * j][Math.floor(j / 16)] % 16;

/** Slide 68: four rotations, repeated four times in each round. */
export const MD5_SHIFTS: readonly (readonly number[])[] = [
  [7, 12, 17, 22],
  [5, 9, 14, 20],
  [4, 11, 16, 23],
  [6, 10, 15, 21],
];

/** The 64 steps of one block. */
export function md5Compress(state: Regs, x: readonly number[]): { steps: HashStep[]; out: Regs } {
  let [a, b, c, d] = state;
  const steps: HashStep[] = [];
  for (let j = 0; j < 64; j++) {
    const r = Math.floor(j / 16);
    const g = md5Index(j);
    const s = MD5_SHIFTS[r][j % 4];
    const before: Regs = [a, b, c, d];
    const q = MD5_FUNCTIONS[r](b, c, d);
    const sum = add32(a, q, x[g], MD5_K[j]);
    const t = rotl32(sum, s);
    [a, b, c, d] = [d, add32(b, t), b, c]; // slide 69: B + T, not T alone
    steps.push({ j, round: r + 1, fn: MD5_NAMES[r], before, q, g, x: x[g], k: MD5_K[j], s, sum, rotated: t, after: [a, b, c, d] });
  }
  return { steps, out: [a, b, c, d] };
}

/** Runs the compression function over an already padded message (whole blocks). */
export function md5Blocks(padded: Uint8Array) {
  let h: Regs = [...MD5_IV];
  let first: HashStep[] = [];
  for (let off = 0; off < padded.length; off += 64) {
    const { steps, out } = md5Compress(h, blockWords32(padded, off, "le"));
    if (off === 0) first = steps;
    h = h.map((v, i) => add32(v, out[i])) as Regs;
  }
  return { first, state: h, digest: wordsToBytes32(h, "le") };
}

export function md5Run(message: Uint8Array) {
  const padded = mdPad(message, MD_PAD);
  return { padded, ...md5Blocks(padded) };
}

export const md5 = (message: Uint8Array): Uint8Array => md5Run(message).digest;
export const md5Hex = (message: Uint8Array): string => toHex(md5(message));
