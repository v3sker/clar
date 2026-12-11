/**
 * SHA-1 (FIPS 180-4 §6.1) with a per-block trace of the message schedule and
 * the 80 steps. `sha0` is the same algorithm without the rotation by 1 in the
 * schedule: it is what the pseudocode on T-ro p. 72 actually computes (slide
 * erratum), and it is tested here to differ from SHA-1.
 */
import { SHA_PAD_512, add32, blockWords32, mdPad, rotl32, wordsToBytes32 } from "./words";

export const SHA1_IV = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0] as const;

/** The four round constants K_t (t / 20): √2, √3, √5, √10 times 2³⁰, floored. */
export const SHA1_K = [0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6] as const;

export const sha1K = (t: number): number => SHA1_K[Math.floor(t / 20)];

/** f_t(b, c, d): Ch, parity, Maj, parity. */
export function sha1F(t: number, b: number, c: number, d: number): number {
  if (t < 20) return ((b & c) ^ (~b & d)) >>> 0;
  if (t < 40 || t >= 60) return (b ^ c ^ d) >>> 0;
  return ((b & c) ^ (b & d) ^ (c & d)) >>> 0;
}

/** W₀ … W₇₉ from the 16 words of a block. `rotate: false` gives SHA-0. */
export function sha1Schedule(block: readonly number[], rotate = true): number[] {
  const W = block.slice();
  for (let t = 16; t < 80; t++) {
    const x = (W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16]) >>> 0;
    W.push(rotate ? rotl32(x, 1) : x);
  }
  return W;
}

export type Sha1Step = {
  t: number;
  /** a…e before the step */
  before: number[];
  f: number;
  K: number;
  W: number;
  /** ROTL⁵(a) + f + e + K + W */
  temp: number;
  /** a…e after the step */
  after: number[];
};

export type Sha1Block = { words: number[]; W: number[]; steps: Sha1Step[]; before: number[]; after: number[] };

export function sha1Trace(message: Uint8Array, rotate = true) {
  const padded = mdPad(message, SHA_PAD_512);
  let H: number[] = [...SHA1_IV];
  const blocks: Sha1Block[] = [];
  for (let off = 0; off < padded.length; off += 64) {
    const words = blockWords32(padded, off, "be");
    const W = sha1Schedule(words, rotate);
    const before = H.slice();
    let [a, b, c, d, e] = H;
    const steps: Sha1Step[] = [];
    for (let t = 0; t < 80; t++) {
      const f = sha1F(t, b, c, d);
      const K = sha1K(t);
      const temp = add32(rotl32(a, 5), f, e, K, W[t]);
      const regs = [a, b, c, d, e];
      [e, d, c, b, a] = [d, c, rotl32(b, 30), a, temp];
      steps.push({ t, before: regs, f, K, W: W[t], temp, after: [a, b, c, d, e] });
    }
    H = H.map((h, i) => add32(h, [a, b, c, d, e][i]));
    blocks.push({ words, W, steps, before, after: H.slice() });
  }
  return { padded, blocks, digestWords: H, digest: wordsToBytes32(H, "be") };
}

export const sha1 = (message: Uint8Array): Uint8Array => sha1Trace(message).digest;
export const sha0 = (message: Uint8Array): Uint8Array => sha1Trace(message, false).digest;
