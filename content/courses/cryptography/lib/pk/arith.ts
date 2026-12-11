/**
 * BigInt modular arithmetic shared by every public-key lesson (module 5).
 * Values only: step-by-step traces for the Steppers live in each lesson's own
 * lib file. For small numbers with the full Euclid table, see
 * ../classical/modular.ts.
 */

/** The residue of a modulo n, always in [0, n) (also for negative a). */
export function mod(a: bigint, n: bigint): bigint {
  if (n <= 0n) throw new RangeError("mod needs n > 0");
  const r = a % n;
  return r < 0n ? r + n : r;
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

/** a⁻¹ mod n by extended Euclid, or null when gcd(a, n) ≠ 1. */
export function modInverse(a: bigint, n: bigint): bigint | null {
  let [r0, r1, t0, t1] = [n, mod(a, n), 0n, 1n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return r0 === 1n ? mod(t0, n) : null;
}

/** a^k mod n, k ≥ 0, by repeated squaring (least significant bit first). */
export function modPow(a: bigint, k: bigint, n: bigint): bigint {
  if (k < 0n) throw new RangeError("modPow needs k ≥ 0");
  let base = mod(a, n);
  let out = mod(1n, n);
  for (let e = k; e > 0n; e >>= 1n) {
    if (e & 1n) out = (out * base) % n;
    base = (base * base) % n;
  }
  return out;
}
