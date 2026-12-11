import { describe, expect, it } from "vitest";
import { gcd, modInverse, modPow } from "./arith";
import { addedSymmetricKeys, binarySearchSteps, DEMO_DIGITS, demoPrimes, nextPrime, searchExponent, symmetricKeys, trialDivision, userPairs } from "./keycount";
import { maxMessageLength } from "./oaep";

describe("key counts (lesson key-distribution)", () => {
  it("matches the professor: n = 5 (slide 9), n = 12 (problem 1), n = 10^6 (slide 8)", () => {
    expect(symmetricKeys(5)).toBe(10);
    expect(symmetricKeys(12)).toBe(66);
    expect(addedSymmetricKeys(12, 1)).toBe(12);
    expect(symmetricKeys(13)).toBe(78);
    expect(symmetricKeys(1e6)).toBe(499_999_500_000);
  });

  it("agrees with counting the pairs and with before/after subtraction", () => {
    for (let n = 0; n <= 20; n++) {
      expect(userPairs(n)).toHaveLength(symmetricKeys(n));
      for (let u = 0; u <= 6; u++) expect(addedSymmetricKeys(n, u)).toBe(symmetricKeys(n + u) - symmetricKeys(n));
    }
  });

  it("quiz keycount-growth: 30 users, 5 join", () => {
    expect(symmetricKeys(30)).toBe(435);
    expect(symmetricKeys(35)).toBe(595);
    expect(addedSymmetricKeys(30, 5)).toBe(160);
  });

  it("a 1 MB file does not fit RSA-2048: 190 bytes per OAEP block", () => {
    expect(maxMessageLength(2048 / 8)).toBe(190);
    expect(Math.ceil(1_000_000 / 190)).toBe(5264);
  });
});

describe("easy forward, hard backward (lesson trapdoor-functions)", () => {
  it("the opening example: 3139 = 43 · 73", () => {
    expect(trialDivision(3139)).toEqual({ p: 43, q: 73, divisions: 22 });
  });

  it("the demo's pairs are primes of the stated length and trial division finds them", () => {
    const work = DEMO_DIGITS.map((digits) => {
      const { p, q, n } = demoPrimes(digits);
      expect(String(p)).toHaveLength(digits);
      expect(String(q)).toHaveLength(digits);
      for (const x of [p, q]) for (let d = 2; d * d <= x; d++) expect(x % d).not.toBe(0);
      expect(Number.isSafeInteger(n)).toBe(true);
      const found = trialDivision(n);
      expect(found).toMatchObject({ p, q });
      expect(found.divisions).toBe((p + 1) / 2);
      return found.divisions;
    });
    for (let i = 1; i < work.length; i++) expect(work[i] / work[i - 1]).toBeCloseTo(10, 0);
  });

  it("a 150-digit prime needs over 10^148 divisions, at (p + 1)/2 each", () => {
    const smallest = 10n ** 149n;
    expect(String(smallest)).toHaveLength(150);
    expect((smallest + 1n) / 2n > 10n ** 148n).toBe(true);
  });

  it("nextPrime and trialDivision on edge cases", () => {
    expect([1, 2, 8, 9, 24].map(nextPrime)).toEqual([2, 2, 11, 11, 29]);
    expect(trialDivision(10)).toMatchObject({ p: 2, q: 5 });
    expect(trialDivision(49)).toMatchObject({ p: 7, q: 7 });
  });

  it("the discrete logarithm of 21 in base 5 modulo 23", () => {
    expect(searchExponent(5, 21, 23)).toEqual([5, 2, 10, 4, 20, 8, 17, 16, 11, 9, 22, 18, 21]);
  });

  it("quiz dlog-search: 3^x = 7 mod 17", () => {
    expect(searchExponent(3, 7, 17)).toEqual([3, 9, 10, 13, 5, 15, 11, 16, 14, 8, 7]);
  });

  it("phone book: 500 000 names", () => {
    expect(binarySearchSteps(500_000)).toBe(19);
    expect(binarySearchSteps(1)).toBe(1);
    expect(binarySearchSteps(4)).toBe(3);
  });

  it("the RSA function on n = 3139: with and without the trapdoor", () => {
    const [n, e, phi, m] = [3139n, 5n, 42n * 72n, 2026n];
    expect(phi).toBe(3024n);
    expect(gcd(e, phi)).toBe(1n);
    expect(modInverse(e, phi)).toBe(605n);
    const y = modPow(m, e, n);
    expect(y).toBe(2738n);
    expect(modPow(y, 605n, n)).toBe(m);
    // Without p and q, trying x = 1, 2, 3, … first hits y at x = 2026.
    let x = 1n;
    while (modPow(x, e, n) !== y) x++;
    expect(x).toBe(m);
  });
});
