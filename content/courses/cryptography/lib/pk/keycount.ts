/**
 * Module 5, lessons key-distribution and trapdoor-functions: how many keys a
 * network needs, and how much work it takes to undo an easy computation by
 * plain search. Tested in concepts.test.ts.
 */
import { modPow } from "./arith";

/** One secret key per unordered pair of users: n(n − 1)/2. */
export const symmetricKeys = (n: number): number => (n * (n - 1)) / 2;

/** New secret keys when u users join a network of n: n·u + u(u − 1)/2. */
export const addedSymmetricKeys = (n: number, u: number): number => n * u + symmetricKeys(u);

/** Every pair of users (i < j), one edge of the key graph each. */
export function userPairs(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
}

/**
 * The smallest prime factor of n ≥ 2, trying 2, then 3, 5, 7, 9, …
 * `divisions` counts the candidates tried, the successful one included.
 */
export function trialDivision(n: number): { p: number; q: number; divisions: number } {
  if (n % 2 === 0) return { p: 2, q: n / 2, divisions: 1 };
  let divisions = 1;
  for (let d = 3; d * d <= n; d += 2) {
    divisions++;
    if (n % d === 0) return { p: d, q: n / d, divisions };
  }
  return { p: n, q: 1, divisions };
}

export function nextPrime(from: number): number {
  let n = Math.max(2, from);
  while (trialDivision(n).p !== n) n++;
  return n;
}

/** The prime pairs of the factoring demo, by number of digits (2 to 7). */
export const DEMO_DIGITS = [2, 3, 4, 5, 6, 7] as const;
export function demoPrimes(digits: number): { p: number; q: number; n: number } {
  const p = nextPrime(Number("4271893".slice(0, digits)));
  const q = nextPrime(Number("7390145".slice(0, digits)));
  return { p, q, n: p * q };
}

/** g¹, g², … mod p until y appears; the length of the list is the exponent found. */
export function searchExponent(g: number, y: number, p: number): number[] {
  const tried: number[] = [];
  for (let x = 1; x < p; x++) {
    tried.push(Number(modPow(BigInt(g), BigInt(x), BigInt(p))));
    if (tried[x - 1] === y) return tried;
  }
  throw new RangeError(`${y} is not a power of ${g} modulo ${p}`);
}

/** Comparisons a binary search needs, at worst, in a sorted list of n entries. */
export const binarySearchSteps = (n: number): number => Math.floor(Math.log2(n)) + 1;
