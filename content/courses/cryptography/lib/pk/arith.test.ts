import { describe, expect, it } from "vitest";
import { gcd, mod, modInverse, modPow } from "./arith";

describe("public-key arithmetic against the professor's worked examples", () => {
  it("Exemplul 1.4.2 (Tema N5, p. 87): 5^596 mod 1234 = 1013", () => {
    expect(modPow(5n, 596n, 1234n)).toBe(1013n);
  });

  it("Exemplul 1.4.3 (Tema N5, p. 90): 11⁻¹ mod 26 = 19", () => {
    expect(modInverse(11n, 26n)).toBe(19n);
  });

  it("Exemplul 1.4.1 (Tema N5, p. 57): RSA with p = 397, q = 401, e = 343", () => {
    const n = 397n * 401n;
    expect(n).toBe(159197n);
    expect(modInverse(343n, 396n * 400n)).toBe(12007n);
    expect(modPow(1314n, 343n, n)).toBe(33677n);
    expect(modPow(33677n, 12007n, n)).toBe(1314n);
  });

  it("slide 29 (Tema 5, 2026): the Merkle–Hellman inverse of 25236 mod 55207 is 1061", () => {
    expect(gcd(55207n, 25236n)).toBe(1n);
    expect(modInverse(25236n, 55207n)).toBe(1061n);
  });

  it("solved problem 8 (and quiz rsa-d-modulus): 13⁻¹ is 37 mod φ(77) = 60, but 6 mod 77", () => {
    expect(modInverse(13n, 60n)).toBe(37n);
    expect(modInverse(13n, 77n)).toBe(6n);
    expect(mod(13n * 6n, 60n)).toBe(18n);
  });
});

describe("edge cases", () => {
  it("no inverse when gcd ≠ 1", () => {
    expect(modInverse(10n, 40n)).toBeNull();
    expect(modInverse(0n, 7n)).toBeNull();
  });

  it("negative residues, k = 0 and n = 1", () => {
    expect(mod(-7n, 26n)).toBe(19n);
    expect(modPow(5n, 0n, 7n)).toBe(1n);
    expect(modPow(5n, 0n, 1n)).toBe(0n);
  });

  it("rejects a negative exponent and a non-positive modulus", () => {
    expect(() => modPow(2n, -1n, 7n)).toThrow(RangeError);
    expect(() => mod(1n, 0n)).toThrow(RangeError);
  });
});
