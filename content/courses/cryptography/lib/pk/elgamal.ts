/** Classical Elgamal over Z_p* (module 5, lesson `elgamal`; HAC §8.4). Notation: β = α^d mod p, public key (p, α, β). */
import { mod, modInverse, modPow } from "./arith";

/** Distinct prime factors, by trial division (small teaching numbers only). */
export function primeFactors(n: bigint): bigint[] {
  const out: bigint[] = [];
  let m = n;
  for (let q = 2n; q * q <= m; q++) {
    if (m % q !== 0n) continue;
    out.push(q);
    while (m % q === 0n) m /= q;
  }
  if (m > 1n) out.push(m);
  return out;
}

export type RootCheck = { q: bigint; exponent: bigint; value: bigint };

/** α is a primitive root mod the prime p iff α^((p−1)/q) ≠ 1 for every prime q | p−1. */
export function primitiveRootCheck(alpha: bigint, p: bigint): { checks: RootCheck[]; primitive: boolean } {
  const checks = primeFactors(p - 1n).map((q) => {
    const exponent = (p - 1n) / q;
    return { q, exponent, value: modPow(alpha, exponent, p) };
  });
  return { checks, primitive: mod(alpha, p) !== 0n && checks.every((c) => c.value !== 1n) };
}

/** Multiplicative order of a mod p, by brute force. */
export function multiplicativeOrder(a: bigint, p: bigint): bigint {
  if (mod(a, p) === 0n) throw new RangeError("0 has no multiplicative order");
  let k = 1n;
  for (let x = mod(a, p); x !== 1n; x = mod(x * a, p)) k++;
  return k;
}

export type ElgamalPublicKey = { p: bigint; alpha: bigint; beta: bigint };

export function publicKey(p: bigint, alpha: bigint, d: bigint): ElgamalPublicKey {
  return { p, alpha, beta: modPow(alpha, d, p) };
}

/** Encrypts M with the random exponent r; `mask` = β^r is the shared value. */
export function encrypt({ p, alpha, beta }: ElgamalPublicKey, M: bigint, r: bigint) {
  if (M <= 0n || M >= p) throw new RangeError("Elgamal needs 0 < M < p");
  const mask = modPow(beta, r, p);
  return { c1: modPow(alpha, r, p), mask, c2: mod(M * mask, p) };
}

export function decrypt(p: bigint, d: bigint, c1: bigint, c2: bigint) {
  const mask = modPow(c1, d, p);
  const maskInverse = modInverse(mask, p)!;
  return { mask, maskInverse, M: mod(c2 * maskInverse, p) };
}

/** Two messages sent with the same r: M₂ = M₁ · c₂′ · c₂⁻¹, with no key needed. */
export function recoverFromReusedR(p: bigint, M1: bigint, c2: bigint, c2prime: bigint): bigint {
  return mod(M1 * c2prime * modInverse(c2, p)!, p);
}

/** The smallest x ≥ 0 with α^x = y mod p, by trying them all, or null. */
export function discreteLog(alpha: bigint, y: bigint, p: bigint): bigint | null {
  let v = 1n;
  for (let x = 0n; x < p - 1n; x++) {
    if (v === mod(y, p)) return x;
    v = mod(v * alpha, p);
  }
  return null;
}
