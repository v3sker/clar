/**
 * SHA-2 (FIPS 180-4 §6.2–6.7): SHA-224/256 on 32-bit words, SHA-384/512 and
 * SHA-512/t on 64-bit BigInts. Constants and initial values are generated
 * from the roots of the first primes (§4.2, §5.3), not typed in; SHA-512/t IVs
 * follow §5.3.6. The 32-bit engine also returns a per-block trace.
 */
import {
  MASK64,
  SHA_PAD_1024,
  SHA_PAD_512,
  add32,
  add64,
  blockWords32,
  blockWords64,
  mdPad,
  not32,
  not64,
  rotr32,
  rotr64,
  shr32,
  shr64,
  utf8,
  wordsToBytes32,
  wordsToBytes64,
} from "./words";

/* ---------- constants from roots of primes ---------- */

export function firstPrimes(n: number): number[] {
  const out: number[] = [];
  for (let c = 2; out.length < n; c++) if (out.every((p) => c % p)) out.push(c);
  return out;
}

/** ⌊∛n⌋ and ⌊√n⌋ for BigInt (Newton / bisection, exact). */
function iroot(n: bigint, k: bigint): bigint {
  let lo = 0n;
  let hi = 1n << (BigInt(n.toString(2).length) / k + 1n);
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n;
    if (mid ** k <= n) lo = mid;
    else hi = mid - 1n;
  }
  return lo;
}

/** First `bits` bits of the fractional part of the k-th root of p. */
function fracRoot(p: number, k: bigint, bits: number): bigint {
  const b = BigInt(bits);
  const scaled = iroot(BigInt(p) << (k * b), k);
  return scaled & ((1n << b) - 1n);
}

/** K₀ … K₆₃ for SHA-224/256: cube roots of the first 64 primes, 32 bits. */
export const K256: number[] = firstPrimes(64).map((p) => Number(fracRoot(p, 3n, 32)));
/** K₀ … K₇₉ for SHA-384/512: cube roots of the first 80 primes, 64 bits. */
export const K512: bigint[] = firstPrimes(80).map((p) => fracRoot(p, 3n, 64));

const SQRT32 = (i: number) => Number(fracRoot(firstPrimes(16)[i], 2n, 32));
const SQRT64 = (i: number) => fracRoot(firstPrimes(16)[i], 2n, 64);

export type Variant = "SHA-224" | "SHA-256" | "SHA-384" | "SHA-512" | "SHA-512/224" | "SHA-512/256";

export const IV256 = Array.from({ length: 8 }, (_, i) => SQRT32(i));
/** SHA-224: the low 32 bits of the SHA-384 initial words (square roots of the 9th–16th primes). */
export const IV224 = Array.from({ length: 8 }, (_, i) => Number(SQRT64(8 + i) & 0xffffffffn));
export const IV512 = Array.from({ length: 8 }, (_, i) => SQRT64(i));
export const IV384 = Array.from({ length: 8 }, (_, i) => SQRT64(8 + i));

/** SHA-512/t generation function (§5.3.6): SHA-512 from IV ⊕ a5a5…a5 over "SHA-512/t". */
export function iv512t(t: number): bigint[] {
  const start = IV512.map((x) => x ^ 0xa5a5a5a5a5a5a5a5n);
  const digest = hash512(utf8(`SHA-512/${t}`), start, 64);
  const words: bigint[] = [];
  for (let i = 0; i < 8; i++) {
    let x = 0n;
    for (let j = 0; j < 8; j++) x = (x << 8n) | BigInt(digest[8 * i + j]);
    words.push(x);
  }
  return words;
}

/* ---------- the six functions ---------- */

export const ch32 = (x: number, y: number, z: number): number => ((x & y) ^ (not32(x) & z)) >>> 0;
export const maj32 = (x: number, y: number, z: number): number => ((x & y) ^ (x & z) ^ (y & z)) >>> 0;
export const bigSigma0_256 = (x: number): number => (rotr32(x, 2) ^ rotr32(x, 13) ^ rotr32(x, 22)) >>> 0;
export const bigSigma1_256 = (x: number): number => (rotr32(x, 6) ^ rotr32(x, 11) ^ rotr32(x, 25)) >>> 0;
export const smallSigma0_256 = (x: number): number => (rotr32(x, 7) ^ rotr32(x, 18) ^ shr32(x, 3)) >>> 0;
export const smallSigma1_256 = (x: number): number => (rotr32(x, 17) ^ rotr32(x, 19) ^ shr32(x, 10)) >>> 0;

const ch64 = (x: bigint, y: bigint, z: bigint) => (x & y) ^ (not64(x) & z);
const maj64 = (x: bigint, y: bigint, z: bigint) => (x & y) ^ (x & z) ^ (y & z);
const bigSigma0_512 = (x: bigint) => rotr64(x, 28) ^ rotr64(x, 34) ^ rotr64(x, 39);
const bigSigma1_512 = (x: bigint) => rotr64(x, 14) ^ rotr64(x, 18) ^ rotr64(x, 41);
const smallSigma0_512 = (x: bigint) => rotr64(x, 1) ^ rotr64(x, 8) ^ shr64(x, 7);
const smallSigma1_512 = (x: bigint) => rotr64(x, 19) ^ rotr64(x, 61) ^ shr64(x, 6);

/* ---------- 32-bit engine with trace ---------- */

/** W₀ … W₆₃ from the 16 words of a block. */
export function sha256Schedule(block: readonly number[]): number[] {
  const W = block.slice();
  for (let t = 16; t < 64; t++) W.push(add32(smallSigma1_256(W[t - 2]), W[t - 7], smallSigma0_256(W[t - 15]), W[t - 16]));
  return W;
}

export type Sha256Step = {
  t: number;
  /** a…h before the step */
  before: number[];
  K: number;
  W: number;
  T1: number;
  T2: number;
  /** a…h after the step */
  after: number[];
};

export type Sha256Block = { words: number[]; W: number[]; steps: Sha256Step[]; before: number[]; after: number[] };

export function sha256Trace(message: Uint8Array, iv: readonly number[] = IV256, outWords = 8) {
  const padded = mdPad(message, SHA_PAD_512);
  let H = iv.slice();
  const blocks: Sha256Block[] = [];
  for (let off = 0; off < padded.length; off += 64) {
    const words = blockWords32(padded, off, "be");
    const W = sha256Schedule(words);
    const before = H.slice();
    let [a, b, c, d, e, f, g, h] = H;
    const steps: Sha256Step[] = [];
    for (let t = 0; t < 64; t++) {
      const T1 = add32(h, bigSigma1_256(e), ch32(e, f, g), K256[t], W[t]);
      const T2 = add32(bigSigma0_256(a), maj32(a, b, c));
      const regs = [a, b, c, d, e, f, g, h];
      [h, g, f, e, d, c, b, a] = [g, f, e, add32(d, T1), c, b, a, add32(T1, T2)];
      steps.push({ t, before: regs, K: K256[t], W: W[t], T1, T2, after: [a, b, c, d, e, f, g, h] });
    }
    H = H.map((x, i) => add32(x, [a, b, c, d, e, f, g, h][i]));
    blocks.push({ words, W, steps, before, after: H.slice() });
  }
  return { padded, blocks, digestWords: H, digest: wordsToBytes32(H.slice(0, outWords), "be") };
}

export const sha256 = (m: Uint8Array): Uint8Array => sha256Trace(m).digest;
export const sha224 = (m: Uint8Array): Uint8Array => sha256Trace(m, IV224, 7).digest;

/* ---------- 64-bit engine ---------- */

function hash512(message: Uint8Array, iv: readonly bigint[], outBytes: number): Uint8Array {
  const padded = mdPad(message, SHA_PAD_1024);
  let H = iv.slice();
  for (let off = 0; off < padded.length; off += 128) {
    const W = blockWords64(padded, off);
    for (let t = 16; t < 80; t++) W.push(add64(smallSigma1_512(W[t - 2]), W[t - 7], smallSigma0_512(W[t - 15]), W[t - 16]));
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 80; t++) {
      const T1 = add64(h, bigSigma1_512(e), ch64(e, f, g), K512[t], W[t]);
      const T2 = add64(bigSigma0_512(a), maj64(a, b, c));
      [h, g, f, e, d, c, b, a] = [g, f, e, add64(d, T1), c, b, a, add64(T1, T2)];
    }
    H = H.map((x, i) => add64(x, [a, b, c, d, e, f, g, h][i]));
  }
  return wordsToBytes64(H).slice(0, outBytes);
}

export const sha512 = (m: Uint8Array): Uint8Array => hash512(m, IV512, 64);
export const sha384 = (m: Uint8Array): Uint8Array => hash512(m, IV384, 48);
export const sha512_224 = (m: Uint8Array): Uint8Array => hash512(m, iv512t(224), 28);
export const sha512_256 = (m: Uint8Array): Uint8Array => hash512(m, iv512t(256), 32);

export const SHA2: Record<Variant, (m: Uint8Array) => Uint8Array> = {
  "SHA-224": sha224,
  "SHA-256": sha256,
  "SHA-384": sha384,
  "SHA-512": sha512,
  "SHA-512/224": sha512_224,
  "SHA-512/256": sha512_256,
};

/** Parameters of the family (FIPS 180-4 table 1), derived from the code above. */
export const SHA2_PARAMS = {
  "SHA-1": { word: 32, block: 512, state: 160, digest: 160, rounds: 80, length: 64 },
  "SHA-256": { word: 32, block: 512, state: 256, digest: 256, rounds: 64, length: 64 },
  "SHA-512": { word: 64, block: 1024, state: 512, digest: 512, rounds: 80, length: 128 },
} as const;

export { MASK64 };
