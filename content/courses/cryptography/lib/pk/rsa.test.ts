import { describe, expect, it } from "vitest";
import { gcd, mod, modInverse, modPow } from "./arith";
import { blockLetters, decodeBlock, decrypt, encodeBlock, encodeDigits, encrypt, factorFromPhi, fermatFactor, generateKey, isSmallPrime, maxBlockValue } from "./rsa";
import { inverseTable, squareMultiply } from "./square-multiply";

const key = generateKey(397n, 401n, 343n); // Exemplul 1.4.1, T-ro p. 57

describe("RSA key generation", () => {
  it("Exemplul 1.4.1: n, phi, d", () => {
    expect(key).toEqual({ p: 397n, q: 401n, n: 159197n, phi: 158400n, e: 343n, d: 12007n });
    expect(343n * 12007n).toBe(26n * 158400n + 1n);
  });
  it("lab 4 p. 12: n = 3233, d = 2753, 65 → 2790", () => {
    const k = generateKey(61n, 53n, 17n);
    expect(k).toMatchObject({ n: 3233n, phi: 3120n, d: 2753n });
    expect(encrypt(k, 65n)).toBe(2790n);
    expect(decrypt(k, 2790n)).toBe(65n);
  });
  it("P problem 8: only e = 13 is valid, and the inverse mod n is not d", () => {
    expect([5n, 13n, 12n].map((e) => gcd(e, 60n))).toEqual([5n, 1n, 12n]);
    const k = generateKey(7n, 11n, 13n);
    expect(k).toMatchObject({ n: 77n, phi: 60n, d: 37n });
    expect(modInverse(13n, 77n)).toBe(6n);
    expect(mod(13n * 6n, 60n)).toBe(18n);
    // lesson: m = 2 does not come back with d = 6
    expect(encrypt(k, 2n)).toBe(30n);
    expect(modPow(30n, 37n, 77n)).toBe(2n);
    expect(modPow(30n, 6n, 77n)).toBe(36n);
  });
  it("rejects p = q, composites, e out of range and e sharing a factor", () => {
    expect(() => generateKey(11n, 11n, 3n)).toThrow(/distinct/);
    expect(() => generateKey(9n, 11n, 3n)).toThrow(/prime/);
    expect(() => generateKey(5n, 1n, 3n)).toThrow(/prime/);
    expect(() => generateKey(5n, 11n, 1n)).toThrow(/1 < e/);
    expect(() => generateKey(5n, 11n, 40n)).toThrow(/1 < e/);
    expect(() => generateKey(5n, 11n, 6n)).toThrow(/gcd/);
  });
  it("isSmallPrime", () => {
    expect(Array.from({ length: 30 }, (_, i) => BigInt(i)).filter(isSmallPrime)).toEqual([2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n]);
  });
});

describe("RSA encryption", () => {
  it("Exemplul 1.4.1: No → 1314 → 33677 → No", () => {
    expect(encodeDigits("No", "A00")).toBe("1314");
    expect(encrypt(key, 1314n)).toBe(33677n);
    expect(decrypt(key, 33677n)).toBe(1314n);
    expect(decodeBlock(1314n, 2, "A00")).toBe("NO");
  });
  it("erratum, Figura 1.4.3 (T-ro p. 58): the modulus is 159197, not 59197", () => {
    expect(397n * 401n).toBe(159197n);
    expect(modPow(1314n, 343n, 59197n)).toBe(15064n); // the printed modulus does not give 33677
    expect(modPow(33677n, 12007n, 59197n)).toBe(53243n);
  });
  it("decrypts every m, also those sharing a factor with n", () => {
    for (const k of [generateKey(5n, 11n, 3n), generateKey(7n, 11n, 13n), generateKey(11n, 23n, 7n)])
      for (let m = 0n; m < k.n; m++) expect(decrypt(k, encrypt(k, m))).toBe(m);
  });
  it("refuses m ≥ n and m < 0", () => {
    expect(() => encrypt(key, key.n)).toThrow(RangeError);
    expect(() => encrypt(key, -1n)).toThrow(RangeError);
    expect(() => decrypt(key, key.n)).toThrow(RangeError);
  });
  it("lesson: raw RSA is deterministic, so the number can be found by trying", () => {
    let found = -1n;
    for (let m = 0n; m <= 2525n && found < 0n; m++) if (encrypt(key, m) === 33677n) found = m;
    expect(found).toBe(1314n);
  });
});

describe("block coding", () => {
  it("P problem 10: n = 187, AB fits, BA does not", () => {
    expect(encodeBlock("AB", "space00")).toBe(102n);
    expect(encodeBlock("BA", "space00")).toBe(201n);
    expect(() => encrypt({ n: 187n, e: 7n }, 201n)).toThrow(RangeError);
    expect(mod(201n, 187n)).toBe(14n);
    expect(decodeBlock(14n, 2, "space00")).toBe(" N");
    expect(blockLetters(187n, "space00")).toBe(1);
    expect([1, 2].map((L) => maxBlockValue(L, "space00"))).toEqual([26n, 2626n]);
    expect(decodeBlock(1n, 1, "space00")).toBe("A");
    expect(decodeBlock(0n, 1, "space00")).toBe(" ");
  });
  it("lesson: n = 159197 takes two letters, and leading zeros must come back", () => {
    expect([2, 3].map((L) => maxBlockValue(L, "A00"))).toEqual([2525n, 252525n]);
    expect(blockLetters(159197n, "A00")).toBe(2);
    expect(encodeDigits("AN", "A00")).toBe("0013");
    expect(decodeBlock(13n, 2, "A00")).toBe("AN");
    expect(decodeBlock(13n, 1, "A00")).toBe("N");
    expect(encodeDigits("No", "space00")).toBe("1415"); // the other coding gives another number
  });
  it("matches the closed form 26(100^L − 1)/99", () => {
    for (let L = 1; L < 8; L++) expect(maxBlockValue(L, "space00")).toBe((26n * (100n ** BigInt(L) - 1n)) / 99n);
  });
  it("rejects symbols outside the alphabet", () => {
    expect(() => encodeDigits("Ă", "A00")).toThrow(RangeError);
    expect(() => encodeDigits("A B", "A00")).toThrow(RangeError);
    expect(() => decodeBlock(27n, 1, "space00")).toThrow(RangeError);
    expect(() => decodeBlock(123n, 1, "A00")).toThrow(RangeError);
  });
});

describe("factoring", () => {
  it("lesson: Fermat opens 159197 at the first try", () => {
    expect(fermatFactor(159197n)).toEqual({ a: 399n, b: 2n, p: 397n, q: 401n, tries: 1 });
    expect(399n ** 2n).toBe(159201n);
    expect((2n ** 2047n).toString()).toHaveLength(617);
    expect(398n ** 2n < 159197n).toBe(true);
  });
  it("Fermat on odd numbers: squares, primes and products", () => {
    for (let n = 3n; n < 500n; n += 2n) {
      const { p, q } = fermatFactor(n);
      expect(p * q).toBe(n);
      if (!isSmallPrime(n)) expect(p).toBeGreaterThan(1n);
    }
    expect(() => fermatFactor(10n)).toThrow(RangeError);
  });
  it("lesson: phi(n) gives p and q", () => {
    expect(factorFromPhi(159197n, 158400n)).toEqual({ sum: 798n, difference: 4n, p: 397n, q: 401n });
  });
});

describe("square and multiply", () => {
  it("Exemplul 1.4.2, Tabelul 1.4.1 (T-ro p. 87): 5^596 mod 1234", () => {
    const t = squareMultiply(5n, 596n, 1234n);
    expect(t.rows.map((r) => r.bit).join("")).toBe("0010101001");
    expect(t.rows.map((r) => r.A)).toEqual([5n, 25n, 625n, 681n, 1011n, 369n, 421n, 779n, 947n, 925n]);
    expect(t.rows.map((r) => r.b)).toEqual([1n, 1n, 625n, 625n, 67n, 67n, 1059n, 1059n, 1059n, 1013n]);
    expect(t).toMatchObject({ result: 1013n, squarings: 9, multiplications: 3 });
    expect((5n ** 596n).toString()).toHaveLength(417);
    expect(5n ** 596n % 1234n).toBe(1013n);
    expect(4 + 16 + 64 + 512).toBe(596);
  });
  it("lesson: the bits read backwards give another exponent", () => {
    expect((169).toString(2).padStart(10, "0")).toBe("0010101001");
    expect(squareMultiply(5n, 169n, 1234n).result).toBe(109n);
  });
  it("P problem 9: n = 55, 7 → 13 → 7", () => {
    expect(encrypt({ n: 55n, e: 3n }, 7n)).toBe(13n);
    const t = squareMultiply(13n, 27n, 55n);
    expect(t.rows.map((r) => r.A)).toEqual([13n, 4n, 16n, 36n, 31n]);
    expect(t).toMatchObject({ result: 7n, squarings: 4, multiplications: 3 });
    expect([31n * 36n, 16n * 4n, 9n * 13n].map((x) => x % 55n)).toEqual([16n, 9n, 7n]);
  });
  it("lesson: the exponent reduces mod phi(n), not mod n", () => {
    expect([56n, 1n, 16n].map((k) => squareMultiply(2n, k, 55n).result)).toEqual([31n, 2n, 31n]);
  });
  it("lesson: cost of e = 343, d = 12007 and e = 65537", () => {
    expect(squareMultiply(1314n, 343n, 159197n)).toMatchObject({ result: 33677n, squarings: 8, multiplications: 5 });
    expect(squareMultiply(33677n, 12007n, 159197n)).toMatchObject({ result: 1314n, squarings: 13, multiplications: 9 });
    expect(squareMultiply(1314n, 65537n, 159197n)).toMatchObject({ squarings: 16, multiplications: 1 });
    expect(squareMultiply(2n, 2n ** 2048n - 1n, 159197n)).toMatchObject({ squarings: 2047, multiplications: 2047 });
  });
  it("agrees with modPow, and handles k = 0 and n = 1", () => {
    for (let a = 0n; a < 12n; a++) for (let k = 0n; k < 40n; k++) for (const n of [1n, 2n, 11n, 12n]) expect(squareMultiply(a, k, n).result).toBe(modPow(a, k, n));
    expect(squareMultiply(5n, 0n, 7n)).toMatchObject({ rows: [], result: 1n, squarings: 0, multiplications: 0 });
    expect(() => squareMultiply(5n, -1n, 7n)).toThrow(RangeError);
  });
});

describe("inverse by extended Euclid", () => {
  it("Exemplul 1.4.3 (T-ro p. 90): 11⁻¹ mod 26 = 19, row by row", () => {
    const { rows, t, inverse } = inverseTable(11n, 26n);
    expect(rows.map((r) => [r.q, r.r1, r.r2, r.r, r.t1, r.t2, r.t])).toEqual([
      [2n, 26n, 11n, 4n, 0n, 1n, -2n],
      [2n, 11n, 4n, 3n, 1n, -2n, 5n],
      [1n, 4n, 3n, 1n, -2n, 5n, -7n],
      [3n, 3n, 1n, 0n, 5n, -7n, 26n],
      [null, 1n, 0n, null, -7n, 26n, null],
    ]);
    expect([t, inverse]).toEqual([-7n, 19n]);
    expect(11n * 19n).toBe(8n * 26n + 1n);
  });
  it("lesson: d of Exemplul 1.4.1", () => {
    const { rows, inverse } = inverseTable(343n, 158400n);
    expect(rows.map((r) => r.q)).toEqual([461n, 1n, 4n, 5n, 13n, null]);
    expect(inverse).toBe(12007n);
  });
  it("agrees with modInverse, null when gcd ≠ 1", () => {
    for (let n = 2n; n < 60n; n++) for (let a = 0n; a < n; a++) expect(inverseTable(a, n).inverse).toBe(modInverse(a, n));
    expect(inverseTable(12n, 60n)).toMatchObject({ gcd: 12n, inverse: null });
  });
});

describe("m5-quiz, section M5c", () => {
  it("rsa-compute-d", () => {
    expect(generateKey(11n, 23n, 7n)).toMatchObject({ n: 253n, phi: 220n, d: 63n });
    expect(7n * 63n).toBe(2n * 220n + 1n);
    expect(modInverse(7n, 253n)).toBe(217n);
  });
  it("modexp-power", () => {
    const t = squareMultiply(3n, 50n, 77n);
    expect(t.rows.map((r) => r.A)).toEqual([3n, 9n, 4n, 16n, 25n, 9n]);
    expect(t.rows.map((r) => r.bit).join("")).toBe("010011");
    expect(t.result).toBe(23n);
    expect((19).toString(2).padStart(6, "0")).toBe("010011");
    expect(modPow(3n, 19n, 77n)).toBe(59n);
  });
  it("modexp-inverse", () => {
    expect(inverseTable(37n, 108n)).toMatchObject({ t: -35n, inverse: 73n });
    expect(37n * 73n).toBe(25n * 108n + 1n);
  });
});
