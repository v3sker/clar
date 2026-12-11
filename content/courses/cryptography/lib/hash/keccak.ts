/**
 * Module 6 (hash-functions), lesson sponge-and-sha-3: Keccak-f[1600], the
 * sponge construction and SHA3-224/256/384/512, in the notation of FIPS 202
 * (2015). This lesson is a gap: the slides do not cover it.
 *
 * The state is 25 lanes of 64 bits, lane (x, y) at index x + 5y. Round
 * constants and rotation offsets are computed from their definitions in
 * FIPS 202 (§3.2.2, §3.2.5, Algorithm 5), not typed in; tests check the whole
 * function against node:crypto and the FIPS 202 vectors.
 */
import { MASK64, rotr64 } from "./words";

export type State = readonly bigint[];
export const LANES = 25;
export const idx = (x: number, y: number): number => (((x % 5) + 5) % 5) + 5 * (((y % 5) + 5) % 5);

/** The five steps of one round, in the order they are applied. */
export const STEPS = ["θ", "ρ", "π", "χ", "ι"] as const;
export type StepName = (typeof STEPS)[number];

/** rc(t), the output bit of the LFSR x^8 + x^6 + x^5 + x^4 + 1 (FIPS 202, Algorithm 5). */
function rcBit(t: number): number {
  if (t % 255 === 0) return 1;
  let R = 1; // 8-bit register, bit i = coefficient of x^i
  for (let i = 1; i <= t % 255; i++) {
    R <<= 1;
    if (R & 0x100) R ^= 0x171; // 1 0111 0001
  }
  return R & 1;
}

/** RC[i], i = 0..23: bit 2^j − 1 of the constant is rc(j + 7i), j = 0..6. */
export const ROUND_CONSTANTS: readonly bigint[] = Array.from({ length: 24 }, (_, i) => {
  let rc = 0n;
  for (let j = 0; j <= 6; j++) if (rcBit(j + 7 * i)) rc |= 1n << BigInt(2 ** j - 1);
  return rc;
});

/** ρ offsets (FIPS 202, Algorithm 2): lane (0,0) stays; the others follow (x, y) → (y, 2x + 3y). */
export const RHO_OFFSETS: readonly number[] = (() => {
  const r = new Array<number>(25).fill(0);
  let [x, y] = [1, 0];
  for (let t = 0; t < 24; t++) {
    r[idx(x, y)] = (((t + 1) * (t + 2)) / 2) % 64;
    [x, y] = [y, (2 * x + 3 * y) % 5];
  }
  return r;
})();

export const rotl = (v: bigint, n: number): bigint => rotr64(v, (64 - n) % 64);

export function theta(A: State): bigint[] {
  const C = Array.from({ length: 5 }, (_, x) => A[idx(x, 0)] ^ A[idx(x, 1)] ^ A[idx(x, 2)] ^ A[idx(x, 3)] ^ A[idx(x, 4)]);
  const D = Array.from({ length: 5 }, (_, x) => C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1));
  return A.map((v, i) => v ^ D[i % 5]);
}

export const rho = (A: State): bigint[] => A.map((v, i) => rotl(v, RHO_OFFSETS[i]));

export function pi(A: State): bigint[] {
  const B = new Array<bigint>(25).fill(0n);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[idx(y, 2 * x + 3 * y)] = A[idx(x, y)];
  return B;
}

export function chi(A: State): bigint[] {
  return A.map((v, i) => {
    const x = i % 5;
    const y = Math.floor(i / 5);
    return v ^ (~A[idx(x + 1, y)] & MASK64 & A[idx(x + 2, y)]);
  });
}

export const iota = (A: State, round: number): bigint[] => A.map((v, i) => (i === 0 ? v ^ ROUND_CONSTANTS[round] : v));

export type RoundTrace = { round: number; input: bigint[]; steps: { name: StepName; state: bigint[] }[]; output: bigint[] };

/** One round R = ι ∘ χ ∘ π ∘ ρ ∘ θ, keeping the state after each step. */
export function roundTrace(A: State, round: number): RoundTrace {
  const t = theta(A);
  const r = rho(t);
  const p = pi(r);
  const c = chi(p);
  const i = iota(c, round);
  return {
    round,
    input: [...A],
    steps: [
      { name: "θ", state: t },
      { name: "ρ", state: r },
      { name: "π", state: p },
      { name: "χ", state: c },
      { name: "ι", state: i },
    ],
    output: i,
  };
}

/** Keccak-f[1600]: 24 rounds. */
export function keccakF(A: State): bigint[] {
  let s = [...A];
  for (let i = 0; i < 24; i++) s = roundTrace(s, i).output;
  return s;
}

/* ---------- bytes ↔ lanes ---------- */

export const zeroState = (): bigint[] => new Array<bigint>(25).fill(0n);

/** XOR `bytes` (little-endian lanes, as in FIPS 202 §B.1) into the first bytes of the state. */
export function xorInto(A: State, bytes: Uint8Array): bigint[] {
  const out = [...A];
  bytes.forEach((b, i) => {
    out[i >> 3] ^= BigInt(b) << BigInt(8 * (i & 7));
  });
  return out;
}

/** The first `n` bytes of the state, lane by lane, least significant byte first. */
export function stateBytes(A: State, n: number): Uint8Array {
  return Uint8Array.from({ length: n }, (_, i) => Number((A[i >> 3] >> BigInt(8 * (i & 7))) & 255n));
}

/* ---------- sponge ---------- */

export type SpongeParams = { name: string; r: number; c: number; d: number };

/** SHA-3 parameters (FIPS 202, §6.1): b = 1600 = r + c, c = 2d, in bits. */
export const SHA3: Record<224 | 256 | 384 | 512, SpongeParams> = {
  224: { name: "SHA3-224", r: 1152, c: 448, d: 224 },
  256: { name: "SHA3-256", r: 1088, c: 512, d: 256 },
  384: { name: "SHA3-384", r: 832, c: 768, d: 384 },
  512: { name: "SHA3-512", r: 576, c: 1024, d: 512 },
};

/**
 * pad10*1 after the SHA-3 domain bits 01 (FIPS 202, §5.1), for a
 * whole number of message bytes: the bytes are 0x06, 0x00…, 0x80, or a
 * single 0x86 when only one byte is left in the block.
 */
export function sha3Pad(message: Uint8Array, rateBytes: number): Uint8Array {
  const blocks = Math.floor(message.length / rateBytes) + 1;
  const out = new Uint8Array(blocks * rateBytes);
  out.set(message);
  out[message.length] ^= 0x06;
  out[out.length - 1] ^= 0x80;
  return out;
}

export type SpongeTrace = {
  params: SpongeParams;
  padded: Uint8Array;
  /** One entry per absorbed block: the block, the state after XOR and after Keccak-f. */
  absorb: { block: Uint8Array; xored: bigint[]; permuted: bigint[] }[];
  digest: Uint8Array;
};

/** SHA-3 as a sponge, keeping the state around every call of Keccak-f. */
export function spongeTrace(message: Uint8Array, bits: 224 | 256 | 384 | 512 = 256): SpongeTrace {
  const params = SHA3[bits];
  const rate = params.r / 8;
  const padded = sha3Pad(message, rate);
  let s = zeroState();
  const absorb: SpongeTrace["absorb"] = [];
  for (let off = 0; off < padded.length; off += rate) {
    const block = padded.subarray(off, off + rate);
    const xored = xorInto(s, block);
    s = keccakF(xored);
    absorb.push({ block, xored, permuted: s });
  }
  // d ≤ 512 < r for SHA-3-224…512 except SHA3-512 (d = 512 = r): one squeeze is always enough.
  return { params, padded, absorb, digest: stateBytes(s, params.d / 8) };
}

export const sha3 = (message: Uint8Array, bits: 224 | 256 | 384 | 512 = 256): Uint8Array => spongeTrace(message, bits).digest;

/** Number of Keccak-f calls to hash n bytes: ⌊n / r⌋ + 1 (the padding always adds a block when n is a multiple of r). */
export const permutationCalls = (nBytes: number, bits: 224 | 256 | 384 | 512 = 256): number => Math.floor(nBytes / (SHA3[bits].r / 8)) + 1;
