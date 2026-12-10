/**
 * Module 4, lesson sp-and-feistel: a Feistel network on two t-bit halves
 * (slides 24–30; solved problem 4). Halves and subkeys are numbers.
 *
 *   L_i = R_{i−1},  R_i = L_{i−1} ⊕ f(R_{i−1}, K_i),  C = R_r ∥ L_r.
 */

export type RoundFn = (r: number, k: number) => number;

/** f(R, K) = R AND K, the non-invertible round function of problem 4. */
export const andF: RoundFn = (r, k) => r & k;
/** f(R, K) = R OR K (problem 4, variant V3 uses this form). */
export const orF: RoundFn = (r, k) => r | k;

export type FeistelRound = { i: number; k: number; f: number; l: number; r: number };
export type FeistelTrace = { l0: number; r0: number; rounds: FeistelRound[]; /** Left and right halves of the output after the final swap. */ out: [number, number] };

function check(v: number, t: number, name: string) {
  if (!Number.isInteger(v) || v < 0 || v >= 2 ** t) throw new Error(`${name}=${v} does not fit in ${t} bits`);
}

/** Encrypt (L0, R0) with subkeys K1…Kr; out = (R_r, L_r). */
export function feistelEncrypt(l0: number, r0: number, keys: number[], f: RoundFn, t = 4): FeistelTrace {
  check(l0, t, "L0");
  check(r0, t, "R0");
  const mask = 2 ** t - 1;
  let l = l0;
  let r = r0;
  const rounds: FeistelRound[] = keys.map((k, idx) => {
    check(k, t, `K${idx + 1}`);
    const fv = f(r, k) & mask;
    [l, r] = [r, l ^ fv];
    return { i: idx + 1, k, f: fv, l, r };
  });
  return { l0, r0, rounds, out: [r, l] };
}

export type FeistelBackRound = { i: number; k: number; f: number; /** L_{i−1} */ l: number; /** R_{i−1} */ r: number };

/**
 * Decrypt with the inverse relations of slide 28, round r down to 1:
 * R_{i−1} = L_i, L_{i−1} = R_i ⊕ f(L_i, K_i). The ciphertext is (R_r, L_r).
 * f is only evaluated, never inverted.
 */
export function feistelDecrypt(cLeft: number, cRight: number, keys: number[], f: RoundFn, t = 4): { rounds: FeistelBackRound[]; out: [number, number] } {
  const mask = 2 ** t - 1;
  let r = cLeft; // R_r
  let l = cRight; // L_r
  const rounds: FeistelBackRound[] = [];
  for (let i = keys.length; i >= 1; i--) {
    const k = keys[i - 1];
    const fv = f(l, k) & mask;
    [l, r] = [r ^ fv, l];
    rounds.push({ i, k, f: fv, l, r });
  }
  return { rounds, out: [l, r] };
}

/** Pairs of inputs x < y with f(x, k) = f(y, k): f(·, k) is not injective when any exist. */
export function fCollisions(f: RoundFn, k: number, t = 4): [number, number][] {
  const seen = new Map<number, number>();
  const out: [number, number][] = [];
  for (let x = 0; x < 2 ** t; x++) {
    const y = f(x, k);
    if (seen.has(y)) out.push([seen.get(y)!, x]);
    else seen.set(y, x);
  }
  return out;
}

/** "B" style hex digit(s) for a t-bit half. */
export const hexHalf = (v: number, t = 4) => v.toString(16).toUpperCase().padStart(Math.ceil(t / 4), "0");
/** "1011" for a t-bit half. */
export const binHalf = (v: number, t = 4) => v.toString(2).padStart(t, "0");

/**
 * Lesson serpent-and-twofish, beyond the slides: Twofish's 32-bit
 * pseudo-Hadamard transform (Schneier et al., "Twofish: A 128-Bit Block
 * Cipher", 1998, section 3.4): a' = a + b, b' = a + 2b (mod 2^32).
 */
const M32 = 2n ** 32n;
const mod32 = (x: bigint) => Number(((x % M32) + M32) % M32);
export function pht(a: number, b: number): [number, number] {
  return [mod32(BigInt(a) + BigInt(b)), mod32(BigInt(a) + 2n * BigInt(b))];
}
/** Inverse PHT: b = b' − a', a = a' − b (mod 2^32). */
export function phtInverse(a2: number, b2: number): [number, number] {
  const b = mod32(BigInt(b2) - BigInt(a2));
  return [mod32(BigInt(a2) - BigInt(b)), b];
}
