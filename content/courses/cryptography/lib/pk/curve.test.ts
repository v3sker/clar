import { describe, expect, it } from "vitest";
import { modInverse } from "./arith";
import {
  add, addTrace, curve, decodePoint, discriminant, ecElgamalDecrypt, ecElgamalEncrypt, encodeTrace, groupOrder, isOnCurve, multiples, multiply,
  multiplyTrace, mvDecrypt, mvEncrypt, mvGuessFits, negate, points, pt, rhs, samePoint, showPoint, sqrtMod, type Curve, type Point,
} from "./curve";

const hex = (s: string) => BigInt("0x" + s.replace(/\s/g, ""));

/** The lesson's curve. */
const E13 = curve(13, 2, 4);
/** The cryptosystems lesson's curve and keys. */
const E31 = curve(31, 4, 7);
const G = pt(4, 5);
const d = 8n;
const Q = multiply(E31, d, G);

describe("group law, brute force on small curves", () => {
  it.each([E13, curve(13, 2, 8), curve(13, 2, 6), curve(11, 3, 3)])("is an abelian group: %o", (E) => {
    expect(discriminant(E)).not.toBe(0n);
    const all: Point[] = [null, ...points(E)];
    for (const P of all) {
      expect(samePoint(add(E, P, null), P)).toBe(true);
      expect(add(E, P, negate(E, P))).toBeNull();
      for (const R of all) {
        const S = add(E, P, R);
        expect(isOnCurve(E, S)).toBe(true);
        expect(samePoint(S, add(E, R, P))).toBe(true);
        for (const T of all) expect(samePoint(add(E, S, T), add(E, P, add(E, R, T)))).toBe(true);
      }
    }
  });
  it("double-and-add equals repeated addition", () => {
    let P: Point = null;
    for (let k = 0n; k < 60n; k++) {
      expect(samePoint(multiply(E31, k, G), P)).toBe(true);
      P = add(E31, P, G);
    }
  });
  it("Hasse: |#E − (p + 1)| ≤ 2√p for every curve mod 13", () => {
    for (let a = 0; a < 13; a++)
      for (let b = 0; b < 13; b++) {
        const E = curve(13, a, b);
        if (discriminant(E) === 0n) continue;
        expect((groupOrder(E) - 14) ** 2).toBeLessThanOrEqual(4 * 13);
      }
  });
});

describe("P-256 (SEC 2 / FIPS 186 parameters)", () => {
  const P256: Curve = {
    p: 2n ** 256n - 2n ** 224n + 2n ** 192n + 2n ** 96n - 1n,
    a: -3n,
    b: hex("5AC635D8AA3A93E7B3EBBD55769886BC651D06B0CC53B0F63BCE3C3E27D2604B"),
  };
  const base = {
    x: hex("6B17D1F2E12C4247F8BCE6E563A440F277037D812DEB33A0F4A13945D898C296"),
    y: hex("4FE342E2FE1A7F9B8EE7EB4A7C0F9E162BCE33576B315ECECBB6406837BF51F5"),
  };
  const n = hex("FFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551");
  it("n·G = O and (n−1)·G = −G", () => {
    expect(isOnCurve(P256, base)).toBe(true);
    expect(multiply(P256, n, base)).toBeNull();
    expect(samePoint(multiply(P256, n - 1n, base), negate(P256, base))).toBe(true);
  });
  it("RFC 6979 A.2.5 key pair: U = xG", () => {
    expect(multiply(P256, hex("C9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721"), base)).toEqual({
      x: hex("60FED4BA255A9D31C961EB74C6356D68C049B8923B61FA6CE669622E60F29FB6"),
      y: hex("7903FE1008B8BC99A41AE9E95628BC64F2F1B20C2D7E9F5177A3C294D4462299"),
    });
  });
});

describe("lesson elliptic-curves: E_13(2, 4)", () => {
  it("has 16 affine points, order 17, and (0, 2) generates it", () => {
    expect(discriminant(E13)).toBe(9n);
    expect(points(E13)).toHaveLength(16);
    expect(points(E13).filter((P) => P.x === 2n)).toEqual([pt(2, 4), pt(2, 9)]);
    expect(rhs(E13, 1n)).toBe(7n);
    expect(sortedSquares(13n)).toEqual([0n, 1n, 3n, 4n, 9n, 10n, 12n]);
    expect(multiples(E13, pt(0, 2)).map(showPoint).join(" ")).toBe(
      "(0, 2) (10, 6) (12, 1) (2, 9) (7, 6) (5, 10) (9, 7) (8, 8) (8, 5) (9, 6) (5, 3) (7, 7) (2, 4) (12, 12) (10, 7) (0, 11) O",
    );
  });
  it("(0, 2) + (2, 4) and 2·(0, 2) match the rational results reduced mod 13", () => {
    expect(addTrace(E13, pt(0, 2), pt(2, 4))).toMatchObject({ kind: "chord", num: 2n, den: 2n, denInverse: 7n, slope: 1n, third: pt(12, 1), sum: pt(12, 12) });
    expect(addTrace(E13, pt(0, 2), pt(0, 2))).toMatchObject({ kind: "tangent", num: 2n, den: 4n, denInverse: 10n, slope: 7n, sum: pt(10, 6) });
    // over the rationals: (−1, −1) and (1/4, −17/8)
    expect([-1n + 13n, modInverse(4n, 13n), (((-17n * modInverse(8n, 13n)!) % 13n) + 13n) % 13n]).toEqual([12n, 10n, 6n]);
  });
  it("over the reals, the chord and the tangent meet y² = x³ + 2x + 4 where the lesson says", () => {
    const f = (x: number) => x ** 3 + 2 * x + 4;
    expect(f(0)).toBe(4);
    expect(f(2)).toBe(16);
    expect(f(-1)).toBe(1);
    expect(f(1 / 4)).toBeCloseTo((17 / 8) ** 2, 12);
  });
  it("double-and-add for 11 = 1011₂: 3 doublings and 2 additions", () => {
    const t = multiplyTrace(E13, 11n, pt(0, 2));
    expect(t.map((s) => [s.prefix, showPoint(s.doubled), showPoint(s.result)])).toEqual([
      [1n, "(0, 2)", "(0, 2)"], [2n, "(10, 6)", "(10, 6)"], [5n, "(2, 9)", "(7, 6)"], [11n, "(9, 6)", "(5, 3)"],
    ]);
  });
  it("orders: 12 is cyclic for b = 8, 16 is not cyclic for b = 6", () => {
    const orders = (b: number) => [...new Set(points(curve(13, 2, b)).map((P) => multiples(curve(13, 2, b), P).length))].sort((x, y) => x - y);
    expect(groupOrder(curve(13, 2, 8))).toBe(12);
    expect(orders(8)).toEqual([2, 3, 4, 6, 12]);
    expect(groupOrder(curve(13, 2, 6))).toBe(16);
    expect(orders(6)).toEqual([2, 4, 8]);
    expect(orders(4)).toEqual([17]);
  });
  it("quiz: curve-add-x and curve-scalar-mod-n", () => {
    const E = curve(19, 3, 1);
    expect(isOnCurve(E, pt(1, 10)) && isOnCurve(E, pt(7, 2))).toBe(true);
    expect(addTrace(E, pt(1, 10), pt(7, 2))).toMatchObject({ num: 11n, den: 6n, denInverse: 16n, slope: 5n, sum: pt(17, 5) });
    expect(samePoint(multiply(E31, 40n, G), multiply(E31, 17n, G))).toBe(true);
    expect(samePoint(multiply(E31, 40n, G), multiply(E31, 9n, G))).toBe(false);
  });
});

describe("lesson elliptic-curve-cryptosystems: E_31(4, 7)", () => {
  it("keys: order 23, Q = 8G", () => {
    expect(groupOrder(E31)).toBe(23);
    expect(multiples(E31, G)).toHaveLength(23);
    expect(showPoint(Q)).toBe("(12, 4)");
  });
  it("Elgamal on the curve: M = (24, 15), r = 5", () => {
    const e = ecElgamalEncrypt(E31, G, Q, pt(24, 15), 5n);
    expect([e.C1, e.shared, e.C2].map(showPoint)).toEqual(["(5, 11)", "(27, 19)", "(30, 8)"]);
    expect(showPoint(negate(E31, e.shared))).toBe("(27, 12)");
    expect(showPoint(ecElgamalDecrypt(E31, d, e.C1, e.C2).M)).toBe("(24, 15)");
  });
  it("x = 14 (the letter N) is on no point", () => {
    expect(rhs(E31, 14n)).toBe(17n);
    expect(points(E31).some((P) => P.x === 14n)).toBe(false);
  });
  it("encodes N = 14 with K = 20 on E_547(4, 2)", () => {
    const E = curve(547, 4, 2);
    expect(discriminant(E)).not.toBe(0n);
    expect(groupOrder(E)).toBe(541);
    expect(encodeTrace(E, 14n, 20n)).toEqual([
      { j: 0n, x: 280n, rhs: 371n, y: null }, { j: 1n, x: 281n, rhs: 112n, y: null }, { j: 2n, x: 282n, rhs: 445n, y: 136n },
    ]);
    for (let m = 1n; m <= 26n; m++) {
      const last = encodeTrace(E, m, 20n).at(-1)!;
      expect(last.y).not.toBeNull();
      expect(decodePoint({ x: last.x, y: last.y! }, 20n)).toBe(m);
    }
    expect(sqrtMod(371n, 547n)).toBeNull();
  });
  it("Menezes–Vanstone: NU = (14, 21), r = 6; r = 4 gives a zero coordinate", () => {
    expect(mvEncrypt(E31, G, Q, [14n, 21n], 4n)).toBeNull();
    expect(showPoint(multiply(E31, 4n, Q))).toBe("(0, 10)");
    const e = mvEncrypt(E31, G, Q, [14n, 21n], 6n)!;
    expect([showPoint(e.C1), showPoint(e.shared), e.c]).toEqual(["(27, 12)", "(24, 15)", [26n, 5n]]);
    expect(mvDecrypt(E31, d, e.C1, e.c)).toEqual({ shared: pt(24, 15), inverses: [22n, 29n], m: [14n, 21n] });
  });
  it("Menezes–Vanstone leaks: only 12 of the 676 letter pairs fit the ciphertext", () => {
    const fits: string[] = [];
    for (let a = 1n; a <= 26n; a++) for (let b = 1n; b <= 26n; b++) if (mvGuessFits(E31, [26n, 5n], [a, b])) fits.push(`${a},${b}`);
    expect(fits).toContain("14,21");
    expect(fits).not.toContain("4,1"); // DA
    expect(fits).toHaveLength(12);
  });
  it("every keyed message decrypts", () => {
    for (let r = 1n; r < 23n; r++) {
      for (const M of points(E31)) {
        const e = ecElgamalEncrypt(E31, G, Q, M, r);
        expect(samePoint(ecElgamalDecrypt(E31, d, e.C1, e.C2).M, M)).toBe(true);
      }
      const e = mvEncrypt(E31, G, Q, [3n, 19n], r);
      if (e) expect(mvDecrypt(E31, d, e.C1, e.c).m).toEqual([3n, 19n]);
    }
  });
  it("quiz: mv-decrypt", () => {
    const e = mvEncrypt(E31, G, Q, [15n, 11n], 9n)!;
    expect([showPoint(e.C1), showPoint(e.shared), e.c]).toEqual(["(0, 10)", "(11, 7)", [10n, 15n]]);
    expect(mvDecrypt(E31, d, e.C1, e.c)).toMatchObject({ inverses: [17n, 9n], m: [15n, 11n] });
    expect((10n * 11n) % 31n).toBe(17n); // multiplied instead of inverting
  });
});

function sortedSquares(p: bigint) {
  const s = new Set<bigint>();
  for (let x = 0n; x < p; x++) s.add((x * x) % p);
  return [...s].sort((a, b) => (a < b ? -1 : 1));
}
