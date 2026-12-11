import { describe, expect, it } from "vitest";
import { gcd, mod, modPow } from "./arith";
import { decrypt, discreteLog, encrypt, multiplicativeOrder, primeFactors, primitiveRootCheck, publicKey, recoverFromReusedR } from "./elgamal";

describe("primitive roots", () => {
  it("lesson: p = 59, 2 is a primitive root, 3 only generates 29 values", () => {
    expect(primeFactors(58n)).toEqual([2n, 29n]);
    expect(primitiveRootCheck(2n, 59n)).toEqual({
      checks: [{ q: 2n, exponent: 29n, value: 58n }, { q: 29n, exponent: 2n, value: 4n }],
      primitive: true,
    });
    expect(primitiveRootCheck(3n, 59n).checks.map((c) => c.value)).toEqual([1n, 9n]);
    expect(multiplicativeOrder(3n, 59n)).toBe(29n);
  });
  it("agrees with the brute-force order for every residue", () => {
    for (const p of [11n, 13n, 53n, 59n, 61n])
      for (let a = 1n; a < p; a++) expect(primitiveRootCheck(a, p).primitive).toBe(multiplicativeOrder(a, p) === p - 1n);
  });
});

describe("Elgamal", () => {
  const key = publicKey(59n, 2n, 17n);
  it("lesson example: d = 17, M = 20, r = 11", () => {
    expect(key.beta).toBe(33n);
    expect(encrypt(key, 20n, 11n)).toEqual({ c1: 42n, mask: 50n, c2: 56n });
    expect(decrypt(59n, 17n, 42n, 56n)).toEqual({ mask: 50n, maskInverse: 13n, M: 20n });
    expect(modPow(42n, 59n - 1n - 17n, 59n)).toBe(13n); // c₁^(p−1−d) is the same inverse
    expect(discreteLog(2n, 33n, 59n)).toBe(17n);
  });
  it("lesson: the same M with another r looks different", () => {
    expect(encrypt(key, 20n, 23n)).toMatchObject({ c1: 47n, c2: 6n });
  });
  it("lesson: a reused r gives the second message away", () => {
    expect(encrypt(key, 14n, 11n)).toMatchObject({ c1: 42n, c2: 51n });
    expect(recoverFromReusedR(59n, 20n, 56n, 51n)).toBe(14n);
    expect(mod(20n * 51n, 59n)).toBe(17n);
    expect(mod(56n * 39n, 59n)).toBe(1n);
  });
  it("lesson: doubling c₂ doubles the message", () => {
    expect(mod(2n * 56n, 59n)).toBe(53n);
    expect(decrypt(59n, 17n, 42n, 53n).M).toBe(40n);
  });
  it("decrypts every message for every d and r", () => {
    const p = 23n;
    expect(primitiveRootCheck(5n, p).primitive).toBe(true);
    for (let d = 1n; d < p - 1n; d++)
      for (let r = 1n; r < p - 1n; r++)
        for (let M = 1n; M < p; M++) {
          const { c1, c2 } = encrypt(publicKey(p, 5n, d), M, r);
          expect(decrypt(p, d, c1, c2).M).toBe(M);
        }
  });
  it("rejects M outside 1..p−1 and has no logarithm of 0", () => {
    expect(() => encrypt(key, 0n, 5n)).toThrow(RangeError);
    expect(() => encrypt(key, 59n, 5n)).toThrow(RangeError);
    expect(discreteLog(2n, 0n, 59n)).toBeNull();
    expect(discreteLog(3n, 2n, 59n)).toBeNull();
  });
  it("quiz: elgamal-decrypt and elgamal-reused-r", () => {
    expect(primitiveRootCheck(2n, 53n).primitive).toBe(true);
    expect(encrypt(publicKey(53n, 2n, 7n), 30n, 5n)).toEqual({ c1: 32n, mask: 18n, c2: 10n });
    expect(decrypt(53n, 7n, 32n, 10n)).toEqual({ mask: 18n, maskInverse: 3n, M: 30n });
    expect(mod(10n * 18n, 53n)).toBe(21n); // forgot the inverse
    const k = publicKey(53n, 2n, 15n);
    expect([encrypt(k, 30n, 9n).c2, encrypt(k, 19n, 9n).c2]).toEqual([47n, 28n]);
    expect(recoverFromReusedR(53n, 30n, 47n, 28n)).toBe(19n);
    expect(mod(47n * 44n, 53n)).toBe(1n);
    expect(gcd(47n, 53n)).toBe(1n);
  });
});
