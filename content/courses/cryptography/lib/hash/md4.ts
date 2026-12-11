/**
 * MD4 (RFC 1320; slides 44–60 of Tema 6): 3 rounds × 16 steps on 512-bit
 * blocks. Written for teaching, not for speed: every step keeps its trace.
 */
import { add32, blockWords32, MD_PAD, mdPad, not32, rotl32, wordsToBytes32, toHex } from "./words";

export type Regs = [number, number, number, number];

/** One step of a compression function (MD4 and MD5 share the shape). */
export type HashStep = {
  /** Global step index, 0-based. */
  j: number;
  /** Round, 1-based. */
  round: number;
  /** Name of the round function: F, G, H (and I for MD5). */
  fn: string;
  before: Regs;
  /** Q(B, C, D). */
  q: number;
  /** Index of the message word used. */
  g: number;
  x: number;
  k: number;
  s: number;
  /** A + Q + X + K mod 2³², before the rotation. */
  sum: number;
  /** ROTL(sum, s). */
  rotated: number;
  after: Regs;
};

export const MD4_IV: Regs = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];

/** Slide 46. The negation bars are lost in the PDF text; F is the selector (u ∧ v) ∨ (¬u ∧ w). */
export const mdF = (u: number, v: number, w: number): number => ((u & v) | (not32(u) & w)) >>> 0;
export const mdG = (u: number, v: number, w: number): number => ((u & v) | (u & w) | (v & w)) >>> 0;
export const mdH = (u: number, v: number, w: number): number => (u ^ v ^ w) >>> 0;

export const MD4_FUNCTIONS = [mdF, mdG, mdH] as const;
export const MD4_NAMES = ["F", "G", "H"] as const;
/** Slide 49. */
export const MD4_K = [0x00000000, 0x5a827999, 0x6ed9eba1] as const;
/** Slide 50: the word index of every step of a round. */
export const MD4_ORDER: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15],
  [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15],
];
/** Slide 51: four rotations, repeated four times in each round. */
export const MD4_SHIFTS: readonly (readonly number[])[] = [
  [3, 7, 11, 19],
  [3, 5, 9, 13],
  [3, 9, 11, 15],
];

/** The 48 steps of one block, with the registers around each. */
export function md4Compress(state: Regs, x: readonly number[]): { steps: HashStep[]; out: Regs } {
  let [a, b, c, d] = state;
  const steps: HashStep[] = [];
  for (let j = 0; j < 48; j++) {
    const r = Math.floor(j / 16);
    const g = MD4_ORDER[r][j % 16];
    const s = MD4_SHIFTS[r][j % 4];
    const before: Regs = [a, b, c, d];
    const q = MD4_FUNCTIONS[r](b, c, d);
    const sum = add32(a, q, x[g], MD4_K[r]);
    const t = rotl32(sum, s);
    [a, b, c, d] = [d, t, b, c];
    steps.push({ j, round: r + 1, fn: MD4_NAMES[r], before, q, g, x: x[g], k: MD4_K[r], s, sum, rotated: t, after: [a, b, c, d] });
  }
  return { steps, out: [a, b, c, d] };
}

/** Digest of a message, plus the trace of the first block. */
export function md4Run(message: Uint8Array) {
  const padded = mdPad(message, MD_PAD);
  let h: Regs = [...MD4_IV];
  let first: HashStep[] = [];
  for (let off = 0; off < padded.length; off += 64) {
    const { steps, out } = md4Compress(h, blockWords32(padded, off, "le"));
    if (off === 0) first = steps;
    h = h.map((v, i) => add32(v, out[i])) as Regs;
  }
  return { padded, first, state: h, digest: wordsToBytes32(h, "le") };
}

export const md4 = (message: Uint8Array): Uint8Array => md4Run(message).digest;
export const md4Hex = (message: Uint8Array): string => toHex(md4(message));
