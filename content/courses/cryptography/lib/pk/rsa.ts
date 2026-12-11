/**
 * Textbook RSA (module 5, lesson `rsa`): key generation with the checks of
 * T-ro p. 51 and lab 4 p. 12, encryption, and text ↔ number block coding.
 * Teaching numbers only: raw RSA without padding is not secure.
 */
import { gcd, modInverse, modPow } from "./arith";

export type RsaKey = { p: bigint; q: bigint; n: bigint; phi: bigint; e: bigint; d: bigint };

/** Trial division: small teaching numbers only. */
export function isSmallPrime(x: bigint): boolean {
  if (x < 2n) return false;
  for (let k = 2n; k * k <= x; k++) if (x % k === 0n) return false;
  return true;
}

/** (p, q, e) → the whole key, or a RangeError naming the broken condition. */
export function generateKey(p: bigint, q: bigint, e: bigint): RsaKey {
  if (!isSmallPrime(p) || !isSmallPrime(q)) throw new RangeError("p and q must be prime");
  if (p === q) throw new RangeError("p and q must be distinct");
  const phi = (p - 1n) * (q - 1n);
  if (e <= 1n || e >= phi) throw new RangeError("e must satisfy 1 < e < phi(n)");
  if (gcd(e, phi) !== 1n) throw new RangeError("gcd(e, phi(n)) must be 1");
  return { p, q, n: p * q, phi, e, d: modInverse(e, phi)! };
}

function checkBlock(m: bigint, n: bigint) {
  if (m < 0n || m >= n) throw new RangeError("RSA needs 0 <= m < n");
}

export function encrypt({ n, e }: Pick<RsaKey, "n" | "e">, m: bigint): bigint {
  checkBlock(m, n);
  return modPow(m, e, n);
}

export function decrypt({ n, d }: Pick<RsaKey, "n" | "d">, c: bigint): bigint {
  checkBlock(c, n);
  return modPow(c, d, n);
}

/* ---------- Text as two-digit codes ---------- */

/**
 * "A00": A = 00 … Z = 25, no space (Exemplul 1.4.1, T-ro p. 57).
 * "space00": space = 00, A = 01 … Z = 26 (T-ro p. 53, P problem 10, S p. 55).
 */
export type Coding = "A00" | "space00";
const SYMBOLS: Record<Coding, string> = { A00: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", space00: " ABCDEFGHIJKLMNOPQRSTUVWXYZ" };

/** "AB" → "0102" (digits, leading zeros kept). */
export function encodeDigits(text: string, coding: Coding): string {
  return [...text.toUpperCase()]
    .map((ch) => {
      const i = SYMBOLS[coding].indexOf(ch);
      if (i < 0) throw new RangeError(`no ${coding} code for "${ch}"`);
      return String(i).padStart(2, "0");
    })
    .join("");
}

export const encodeBlock = (text: string, coding: Coding): bigint => BigInt(encodeDigits(text, coding));

/** The number back to exactly `letters` symbols, restoring the leading zeros. */
export function decodeBlock(m: bigint, letters: number, coding: Coding): string {
  const digits = m.toString().padStart(2 * letters, "0");
  if (digits.length > 2 * letters) throw new RangeError("number too long for the block");
  return (digits.match(/../g) ?? [])
    .map((pair) => {
      const ch = SYMBOLS[coding][Number(pair)];
      if (ch === undefined) throw new RangeError(`no ${coding} symbol for ${pair}`);
      return ch;
    })
    .join("");
}

/** Largest number an L-letter block can take: the last symbol, L times. */
export function maxBlockValue(letters: number, coding: Coding): bigint {
  return BigInt(String(SYMBOLS[coding].length - 1).repeat(letters));
}

/** How many letters fit in a block for any text: the largest L with maxBlockValue(L) < n. */
export function blockLetters(n: bigint, coding: Coding): number {
  let L = 0;
  while (maxBlockValue(L + 1, coding) < n) L++;
  return L;
}

/* ---------- Two ways to open a badly kept key ---------- */

function isqrt(n: bigint): bigint {
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) [x, y] = [y, (y + n / y) / 2n];
  return x;
}

/** Fermat: n = a² − b² = (a − b)(a + b), trying a from ⌈√n⌉ up. Fast when p ≈ q. n must be odd. */
export function fermatFactor(n: bigint): { a: bigint; b: bigint; p: bigint; q: bigint; tries: number } {
  if (n < 3n || n % 2n === 0n) throw new RangeError("fermatFactor needs an odd n >= 3");
  const root = isqrt(n);
  let a = root * root === n ? root : root + 1n;
  for (let tries = 1; ; a++, tries++) {
    const b2 = a * a - n;
    const b = isqrt(b2);
    if (b * b === b2) return { a, b, p: a - b, q: a + b, tries };
  }
}

/** Anyone who learns φ(n) learns p and q: p + q = n − φ(n) + 1. */
export function factorFromPhi(n: bigint, phi: bigint): { sum: bigint; difference: bigint; p: bigint; q: bigint } {
  const sum = n - phi + 1n;
  const difference = isqrt(sum * sum - 4n * n);
  return { sum, difference, p: (sum - difference) / 2n, q: (sum + difference) / 2n };
}
