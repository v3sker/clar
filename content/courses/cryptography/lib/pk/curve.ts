/**
 * Elliptic curves E_p(a, b): y² = x³ + ax + b over a prime field, and the
 * cryptosystems built on them (module 5, gap lessons; SEC 1 §2.2.1,
 * Menezes–Vanstone 1993). Affine coordinates; `null` is the point at infinity.
 * For teaching: nothing here is constant-time.
 */
import { mod, modInverse, modPow } from "./arith";

export type Curve = { p: bigint; a: bigint; b: bigint };
export type Affine = { x: bigint; y: bigint };
export type Point = Affine | null;

export const O: Point = null;

export const pt = (x: number | bigint, y: number | bigint): Affine => ({ x: BigInt(x), y: BigInt(y) });
export const curve = (p: number | bigint, a: number | bigint, b: number | bigint): Curve => ({ p: BigInt(p), a: BigInt(a), b: BigInt(b) });
export const samePoint = (P: Point, Q: Point) => (P === null || Q === null ? P === Q : P.x === Q.x && P.y === Q.y);
export const showPoint = (P: Point) => (P === null ? "O" : `(${P.x}, ${P.y})`);

/** 4a³ + 27b² mod p; 0 means the cubic has a repeated root and there is no group. */
export const discriminant = ({ p, a, b }: Curve) => mod(4n * a ** 3n + 27n * b * b, p);

/** x³ + ax + b mod p. */
export const rhs = ({ p, a, b }: Curve, x: bigint) => mod(x ** 3n + a * x + b, p);

export const isOnCurve = (E: Curve, P: Point) => P === null || mod(P.y * P.y, E.p) === rhs(E, P.x);

export const negate = (E: Curve, P: Point): Point => (P === null ? null : { x: P.x, y: mod(-P.y, E.p) });

/** All affine points, by brute force, sorted by x then y (small p only). */
export function points(E: Curve): Affine[] {
  const out: Affine[] = [];
  for (let x = 0n; x < E.p; x++) for (let y = 0n; y < E.p; y++) if (isOnCurve(E, { x, y })) out.push({ x, y });
  return out;
}

/** #E: the affine points plus O. */
export const groupOrder = (E: Curve) => points(E).length + 1;

export type AddStep =
  | { kind: "identity" | "opposite"; sum: Point }
  | { kind: "chord" | "tangent"; num: bigint; den: bigint; denInverse: bigint; slope: bigint; third: Affine; sum: Affine };

/** P + Q with the intermediate values. `third` is the third intersection of the line; `sum` is its mirror image. */
export function addTrace(E: Curve, P: Point, Q: Point): AddStep {
  const { p, a } = E;
  if (P === null) return { kind: "identity", sum: Q };
  if (Q === null) return { kind: "identity", sum: P };
  if (P.x === Q.x && mod(P.y + Q.y, p) === 0n) return { kind: "opposite", sum: null };
  const tangent = P.x === Q.x;
  const num = mod(tangent ? 3n * P.x * P.x + a : Q.y - P.y, p);
  const den = mod(tangent ? 2n * P.y : Q.x - P.x, p);
  const denInverse = modInverse(den, p)!;
  const slope = mod(num * denInverse, p);
  const x = mod(slope * slope - P.x - Q.x, p);
  const y = mod(slope * (P.x - x) - P.y, p);
  return { kind: tangent ? "tangent" : "chord", num, den, denInverse, slope, third: { x, y: mod(-y, p) }, sum: { x, y } };
}

export const add = (E: Curve, P: Point, Q: Point): Point => addTrace(E, P, Q).sum;

export type ScalarStep = { bit: string; prefix: bigint; doubled: Point; result: Point };

/** Left-to-right double-and-add. Step 0 is the leading 1; `prefix` is the multiple reached so far. */
export function multiplyTrace(E: Curve, k: bigint, P: Point): ScalarStep[] {
  if (k <= 0n) throw new RangeError("multiplyTrace needs k ≥ 1");
  const steps: ScalarStep[] = [{ bit: "1", prefix: 1n, doubled: P, result: P }];
  for (const bit of k.toString(2).slice(1)) {
    const last = steps[steps.length - 1];
    const doubled = add(E, last.result, last.result);
    steps.push({ bit, prefix: 2n * last.prefix + BigInt(bit), doubled, result: bit === "1" ? add(E, doubled, P) : doubled });
  }
  return steps;
}

export const multiply = (E: Curve, k: bigint, P: Point): Point => (k === 0n || P === null ? null : multiplyTrace(E, k, P).at(-1)!.result);

/** P, 2P, 3P, … up to and including O. Its length is the order of P. */
export function multiples(E: Curve, P: Point): Point[] {
  const out: Point[] = [P];
  while (out[out.length - 1] !== null) out.push(add(E, out[out.length - 1], P));
  return out;
}

/** Elgamal on the curve: C₁ = rG, C₂ = M + rQ, where Q = dG. */
export function ecElgamalEncrypt(E: Curve, G: Point, Q: Point, M: Point, r: bigint) {
  const shared = multiply(E, r, Q);
  return { C1: multiply(E, r, G), shared, C2: add(E, M, shared) };
}

export function ecElgamalDecrypt(E: Curve, d: bigint, C1: Point, C2: Point) {
  const shared = multiply(E, d, C1);
  return { shared, M: add(E, C2, negate(E, shared)) };
}

/** A square root of v mod p for p ≡ 3 (mod 4), the smaller of the two, or null. */
export function sqrtMod(v: bigint, p: bigint): bigint | null {
  if (p % 4n !== 3n) throw new RangeError("sqrtMod needs p ≡ 3 (mod 4)");
  const s = modPow(v, (p + 1n) / 4n, p);
  if (mod(s * s, p) !== mod(v, p)) return null;
  return s <= p - s ? s : p - s;
}

export type EncodeTry = { j: bigint; x: bigint; rhs: bigint; y: bigint | null };

/** Koblitz encoding: try x = mK + j for j = 0, 1, …, K−1 until x³ + ax + b is a square. Decode with ⌊x / K⌋. */
export function encodeTrace(E: Curve, m: bigint, K: bigint): EncodeTry[] {
  if ((m + 1n) * K > E.p) throw new RangeError("encodeTrace needs (m + 1)K ≤ p");
  const out: EncodeTry[] = [];
  for (let j = 0n; j < K; j++) {
    const x = m * K + j;
    const v = rhs(E, x);
    const y = sqrtMod(v, E.p);
    out.push({ j, x, rhs: v, y });
    if (y !== null) break;
  }
  return out;
}

export const decodePoint = (P: Affine, K: bigint) => P.x / K;

/** Menezes–Vanstone: rQ = (k₁, k₂) masks the pair (m₁, m₂) by multiplication mod p. Null if k₁k₂ = 0: pick another r. */
export function mvEncrypt(E: Curve, G: Point, Q: Point, m: [bigint, bigint], r: bigint) {
  const shared = multiply(E, r, Q);
  if (shared === null || shared.x === 0n || shared.y === 0n) return null;
  return { C1: multiply(E, r, G), shared, c: [mod(shared.x * m[0], E.p), mod(shared.y * m[1], E.p)] as [bigint, bigint] };
}

export function mvDecrypt(E: Curve, d: bigint, C1: Point, c: [bigint, bigint]) {
  const shared = multiply(E, d, C1);
  if (shared === null) throw new RangeError("invalid ciphertext");
  const inverses = [modInverse(shared.x, E.p)!, modInverse(shared.y, E.p)!] as [bigint, bigint];
  return { shared, inverses, m: [mod(c[0] * inverses[0], E.p), mod(c[1] * inverses[1], E.p)] as [bigint, bigint] };
}

/** The leak in Menezes–Vanstone: a guess m is possible only if (c₁/m₁, c₂/m₂) lies on the curve. No key needed. */
export function mvGuessFits(E: Curve, c: [bigint, bigint], m: [bigint, bigint]) {
  return isOnCurve(E, { x: mod(c[0] * modInverse(m[0], E.p)!, E.p), y: mod(c[1] * modInverse(m[1], E.p)!, E.p) });
}
