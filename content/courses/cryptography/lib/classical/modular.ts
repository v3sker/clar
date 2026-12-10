/**
 * Modular arithmetic shared by the classical ciphers (module 2) and the
 * public-key module (module 5): residues, gcd, the extended Euclidean
 * algorithm with every step recorded, and the modular inverse.
 *
 * Tema 2 -2026 + Laborator N1, slides 110–111 (Anexa A1): start with
 * r0 = a, r1 = n, x0 = 1, x1 = 0, y0 = 0, y1 = 1; while r1 ≠ 0 take
 * q = ⌊r0 / r1⌋ and update (r0, r1) ← (r1, r0 − q·r1), likewise x and y.
 * At the end r0 = gcd(a, n) and a·x0 + n·y0 = r0.
 */

/** The residue of a modulo n, always in {0, …, n − 1} (also for negative a). */
export function mod(a: number, n: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(n) || n <= 0) throw new RangeError("mod needs integers and n > 0");
  return ((a % n) + n) % n;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

/** One row of the extended Euclidean table, before the update it describes. */
export type EuclidRow = {
  /** Row number, from 0. */
  i: number;
  r0: number;
  r1: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** ⌊r0 / r1⌋, or null on the final row (r1 = 0). */
  q: number | null;
};

export type ExtendedEuclid = {
  /** gcd(a, n). */
  d: number;
  /** Bézout coefficients: a·x + n·y = d. */
  x: number;
  y: number;
  rows: EuclidRow[];
};

/** Extended Euclid exactly as on slide 110, every row kept for the Stepper. */
export function extendedEuclid(a: number, n: number): ExtendedEuclid {
  if (!Number.isInteger(a) || !Number.isInteger(n) || a < 0 || n < 0) throw new RangeError("extendedEuclid needs non-negative integers");
  let [r0, r1, x0, x1, y0, y1] = [a, n, 1, 0, 0, 1];
  const rows: EuclidRow[] = [];
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    rows.push({ i: rows.length, r0, r1, x0, x1, y0, y1, q });
    [r0, r1] = [r1, r0 - q * r1];
    [x0, x1] = [x1, x0 - q * x1];
    [y0, y1] = [y1, y0 - q * y1];
  }
  rows.push({ i: rows.length, r0, r1, x0, x1, y0, y1, q: null });
  return { d: r0, x: x0, y: y0, rows };
}

/** a⁻¹ mod n, or null when gcd(a, n) ≠ 1 (slide 111). */
export function modInverse(a: number, n: number): number | null {
  const { d, x } = extendedEuclid(mod(a, n), n);
  return d === 1 ? mod(x, n) : null;
}

/** The residues a in {0, …, n − 1} with gcd(a, n) = 1, i.e. the invertible ones. */
export function units(n: number): number[] {
  const out: number[] = [];
  for (let a = 0; a < n; a++) if (gcd(a, n) === 1) out.push(a);
  return out;
}

/** Euler's φ(n): how many residues are invertible modulo n. */
export function phi(n: number): number {
  return units(n).length;
}

/**
 * All x in {0, …, n − 1} with a·x ≡ b (mod n). Empty when gcd(a, n) ∤ b;
 * otherwise gcd(a, n) solutions, spaced n / gcd apart.
 */
export function solveLinear(a: number, b: number, n: number): number[] {
  const out: number[] = [];
  for (let x = 0; x < n; x++) if (mod(a * x - b, n) === 0) out.push(x);
  return out;
}
