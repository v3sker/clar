/**
 * Arithmetic in GF(2^8), the field AES works in (Material teoretic - Tema N4,
 * ru p. 101 and p. 121; FIPS-197 §4). A byte b7…b0 is the polynomial
 * b7·x^7 + … + b1·x + b0 with bits as coefficients; addition is XOR and
 * multiplication is taken modulo m(x) = x^8 + x^4 + x^3 + x + 1 (0x11b).
 */

/** m(x) = x^8 + x^4 + x^3 + x + 1. */
export const AES_MODULUS = 0x11b;

/** Addition (and subtraction) in GF(2^8): XOR. */
export const add = (a: number, b: number) => (a ^ b) & 0xff;

/** Multiplication by x ({02}): shift left, and XOR {1b} when a bit fell out of the byte. */
export function xtime(a: number): number {
  const s = (a & 0xff) << 1;
  return s & 0x100 ? (s ^ AES_MODULUS) & 0xff : s;
}

/** Carry-less product of two bytes: the polynomial product before reduction (up to degree 14). */
export function clmul(a: number, b: number): number {
  let r = 0;
  for (let i = 0; i < 8; i++) if ((b >> i) & 1) r ^= (a & 0xff) << i;
  return r;
}

/** Remainder of a polynomial (bits as coefficients) modulo m(x). */
export function reduce(p: number): number {
  let r = p;
  for (let d = 14; d >= 8; d--) if ((r >> d) & 1) r ^= AES_MODULUS << (d - 8);
  return r;
}

/** Product a·b in GF(2^8). */
export const mul = (a: number, b: number) => reduce(clmul(a, b));

/** a^e in GF(2^8), e ≥ 0. */
export function pow(a: number, e: number): number {
  let r = 1;
  let base = a & 0xff;
  for (let k = e; k > 0; k >>= 1) {
    if (k & 1) r = mul(r, base);
    base = mul(base, base);
  }
  return r;
}

/** Multiplicative inverse; by the AES convention {00} maps to {00}. a^254 = a^-1 because a^255 = 1. */
export const inverse = (a: number) => ((a & 0xff) === 0 ? 0 : pow(a, 254));

/** Degrees of the nonzero coefficients, highest first: 0x57 → [6, 4, 2, 1, 0]. */
export function degrees(p: number): number[] {
  const out: number[] = [];
  for (let d = 15; d >= 0; d--) if ((p >> d) & 1) out.push(d);
  return out;
}

/** A polynomial as text: 0x57 → "x^6 + x^4 + x^2 + x + 1". */
export function polyToString(p: number): string {
  if (p === 0) return "0";
  return degrees(p)
    .map((d) => (d === 0 ? "1" : d === 1 ? "x" : `x^${d}`))
    .join(" + ");
}

/** Two-digit lowercase hex. */
export const hex2 = (b: number) => (b & 0xff).toString(16).padStart(2, "0");
