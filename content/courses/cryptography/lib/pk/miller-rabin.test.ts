import { describe, expect, it } from "vitest";
import { modPow } from "./arith";
import { millerRabinTrace, passesMillerRabin, passingBases, primeGap, primesUpTo, searchPrime, splitOdd } from "./miller-rabin";

const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

describe("Miller–Rabin", () => {
  it("agrees with the sieve for every odd n < 10 000 (bases 2, 3 and 5)", () => {
    const primes = new Set(primesUpTo(10_000));
    for (let n = 7; n < 10_000; n += 2) {
      const all = [2n, 3n, 5n].every((a) => passesMillerRabin(BigInt(n), a));
      expect(all, String(n)).toBe(primes.has(n));
    }
  });

  it("a prime passes for every base", () => {
    for (const p of [3n, 5n, 41n, 73n, 97n, 257n, 1009n]) expect(passingBases(p).length).toBe(Number(p) - 1);
  });

  it("known large values: 2^127 − 1 is prime, 2^128 + 1 is not", () => {
    for (const a of BASES) expect(passesMillerRabin(2n ** 127n - 1n, a)).toBe(true);
    expect(passesMillerRabin(2n ** 128n + 1n, 3n)).toBe(false);
  });

  it("rejects even n and bases outside [1, n − 1]", () => {
    expect(() => splitOdd(10n)).toThrow(RangeError);
    expect(() => millerRabinTrace(25n, 25n)).toThrow(RangeError);
  });
});

describe("lesson miller-rabin, worked chains", () => {
  it("41, base 3: 38, 9, 40 (prime)", () => {
    expect(millerRabinTrace(41n, 3n)).toMatchObject({ s: 3, d: 5n, chain: [38n, 9n, 40n], outcome: "reaches-minus-1", passes: true });
  });

  it("561, base 2: Fermat is fooled, the chain finds a root of 1 and a factor", () => {
    expect(561n).toBe(3n * 11n * 17n);
    expect(modPow(2n, 560n, 561n)).toBe(1n);
    expect(millerRabinTrace(561n, 2n)).toMatchObject({ s: 4, d: 35n, chain: [263n, 166n, 67n, 1n], outcome: "root-of-1", passes: false, factor: 33n });
    // a Carmichael number: a^560 ≡ 1 for every a coprime with 561
    for (let a = 1n; a < 561n; a++) if (a % 3n && a % 11n && a % 17n) expect(modPow(a, 560n, 561n)).toBe(1n);
    expect(passingBases(561n).length).toBe(10);
  });

  it("25: strong pseudoprime to base 7, caught by base 2, 4 passing bases of 24", () => {
    expect(millerRabinTrace(25n, 7n)).toMatchObject({ s: 3, d: 3n, chain: [18n, 24n], passes: true });
    expect(millerRabinTrace(25n, 2n)).toMatchObject({ s: 3, d: 3n, chain: [8n, 14n, 21n], outcome: "never-minus-1", passes: false });
    expect(passingBases(25n)).toEqual([1n, 7n, 18n, 24n]);
  });

  it("at most a quarter of the bases pass for every odd composite n < 1000 (HAC Fact 4.23)", () => {
    const primes = new Set(primesUpTo(1000));
    for (let n = 9; n < 1000; n += 2) if (!primes.has(n)) expect(passingBases(BigInt(n)).length * 4, String(n)).toBeLessThanOrEqual(n - 1);
  });

  it("the search from 1000 (method of p. 95): four candidates fall to small factors, 1009 is prime", () => {
    const found = searchPrime(1000n, [2n, 3n]);
    expect(found.map((c) => [c.n, c.smallFactor])).toEqual([[1001n, 7n], [1003n, 17n], [1005n, 3n], [1007n, 19n], [1009n, undefined]]);
    expect(found[4].trace).toMatchObject({ s: 4, d: 63n, chain: [192n, 540n, 1008n], passes: true });
    expect(primesUpTo(1009)).toContain(1009);
  });
});

describe("numbers from Materialul teoretic - Tema N5 (ro)", () => {
  it("p. 60: about 1 in 710 integers of 1024 bits, 355 tests over odd ones", () => {
    expect(Math.round(primeGap(1024))).toBe(710);
    expect(Math.round(primeGap(1024) / 2)).toBe(355);
  });

  it("p. 93: 44 bases give an error below 2^-80 (4^-44 = 2^-88; 40 are enough)", () => {
    expect(4n ** 44n).toBe(2n ** 88n);
    expect(4n ** 40n).toBe(2n ** 80n);
  });

  it("slide-erratum, p. 94: 256 is not prime; the last prime of the list is 251, the 54th", () => {
    const small = primesUpTo(256);
    expect(small).not.toContain(256);
    expect(small.at(-1)).toBe(251);
    expect(small.length).toBe(54);
  });

  it("p. 95: dividing by the primes up to 256 removes about 80% of the odd candidates", () => {
    const survive = primesUpTo(256).slice(1).reduce((x, p) => x * (1 - 1 / p), 1);
    expect(Math.round((1 - survive) * 100)).toBe(80);
  });
});

describe("m5-quiz questions of this lesson", () => {
  it("mr-chain-73: 73 − 1 = 2³ · 9, base 5 gives 10, 27, 72", () => {
    expect(millerRabinTrace(73n, 5n)).toMatchObject({ s: 3, d: 9n, chain: [10n, 27n, 72n], passes: true });
    expect(modPow(5n, 36n, 73n)).toBe(72n);
  });
});
