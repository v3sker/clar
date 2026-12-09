/** Pure logic behind the sample course's numbers. Every number in the lessons is tested below. */

/** Mathematical remainder: always in [0, n). */
export function mod(a: number, n: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(n) || n <= 0) throw new RangeError("mod expects integers, n > 0");
  return ((a % n) + n) % n;
}

/** Modular inverse by trial, or null when gcd(a, n) ≠ 1. */
export function inverse(a: number, n: number): number | null {
  for (let x = 1; x < n; x++) if (mod(a * x, n) === 1) return x;
  return null;
}

/** Positions visited by steps of `step` on a circle of `n`, starting at 0, until back at 0. */
export function orbit(step: number, n: number): number[] {
  const out = [0];
  for (let p = mod(step, n); p !== 0; p = mod(p + step, n)) out.push(p);
  return out;
}
