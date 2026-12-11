/**
 * Traces for the lesson `modular-exponentiation`:
 * - "Repeated square and multiply", T-ro p. 86, bits from the least significant;
 * - the inverse by extended Euclid with one coefficient column, T-ro p. 89.
 */
import { mod } from "./arith";

/** Row i of Tabelul 1.4.1: the bit kᵢ, A = a^(2^i) mod n, and b after the step. */
export type SquareMultiplyRow = { i: number; bit: 0 | 1; A: bigint; b: bigint };

export type SquareMultiplyTrace = {
  a: bigint;
  k: bigint;
  n: bigint;
  /** Empty for k = 0, where the algorithm stops at b = 1. */
  rows: SquareMultiplyRow[];
  result: bigint;
  /** Modular squarings (t) and multiplications A·b; the first 1-bit only copies A. */
  squarings: number;
  multiplications: number;
};

export function squareMultiply(a: bigint, k: bigint, n: bigint): SquareMultiplyTrace {
  if (k < 0n) throw new RangeError("squareMultiply needs k >= 0");
  const rows: SquareMultiplyRow[] = [];
  let A = mod(a, n);
  let b = mod(1n, n);
  let ones = 0;
  for (let e = k, i = 0; e > 0n; e >>= 1n, i++) {
    if (i > 0) A = mod(A * A, n);
    const bit = e & 1n ? 1 : 0;
    if (bit) {
      b = mod(A * b, n);
      ones++;
    }
    rows.push({ i, bit, A, b });
  }
  return { a, k, n, rows, result: b, squarings: Math.max(rows.length - 1, 0), multiplications: Math.max(ones - 1, 0) };
}

/** One row of the table of T-ro p. 90; the last row has r2 = 0 and no q, r, t. */
export type InverseRow = { q: bigint | null; r1: bigint; r2: bigint; r: bigint | null; t1: bigint; t2: bigint; t: bigint | null };

export function inverseTable(a: bigint, n: bigint): { rows: InverseRow[]; gcd: bigint; t: bigint; inverse: bigint | null } {
  let [r1, r2, t1, t2] = [n, mod(a, n), 0n, 1n];
  const rows: InverseRow[] = [];
  while (r2 > 0n) {
    const q = r1 / r2;
    const r = r1 - q * r2;
    const t = t1 - q * t2;
    rows.push({ q, r1, r2, r, t1, t2, t });
    [r1, r2, t1, t2] = [r2, r, t2, t];
  }
  rows.push({ q: null, r1, r2, r: null, t1, t2, t: null });
  return { rows, gcd: r1, t: t1, inverse: r1 === 1n ? mod(t1, n) : null };
}
