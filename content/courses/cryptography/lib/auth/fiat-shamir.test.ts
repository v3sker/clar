import { describe, expect, it } from "vitest";
import { modInverse } from "../pk/arith";
import { accepts, cheatCommit, cheatRound, extract, honestRound, impersonationBound, publicKey, sides, simulate, units, type Bit, type Round } from "./fiat-shamir";

const n = 391n; // 17 · 23
const s = 29n;
const v = publicKey(s, n);
const E: Bit[] = [0, 1];
const key = (t: Round) => `${t.x},${t.e},${t.y}`;

describe("Fiat–Shamir", () => {
  it("the lesson's numbers", () => {
    expect(n).toBe(17n * 23n);
    expect(v).toBe(59n);
    expect(honestRound(s, 47n, 0, n)).toEqual({ x: 254n, e: 0, y: 47n });
    expect(honestRound(s, 47n, 1, n)).toEqual({ x: 254n, e: 1, y: 190n });
    expect(sides(honestRound(s, 47n, 1, n), v, n)).toEqual({ left: 128n, right: 128n });
  });

  it("completeness: every honest round with every r and e is accepted", () => {
    for (const r of units(n)) for (const e of E) expect(accepts(honestRound(s, r, e, n), v, n)).toBe(true);
  });

  it("each cheating strategy passes its own challenge and fails the other", () => {
    const z = 52n;
    for (const guess of E) {
      const other: Bit = guess === 0 ? 1 : 0;
      expect(accepts(cheatRound(z, guess, guess, v, n), v, n)).toBe(true);
      expect(accepts(cheatRound(z, guess, other, v, n), v, n)).toBe(false);
    }
    // the values the lesson prints
    expect(cheatCommit(z, 0, v, n)).toBe(358n);
    expect(cheatCommit(z, 1, v, n)).toMatchInlineSnapshot(`185n`);
    expect(sides(cheatRound(z, 0, 1, v, n), v, n)).toMatchInlineSnapshot(`
      {
        "left": 358n,
        "right": 8n,
      }
    `);
    expect(sides(cheatRound(z, 1, 0, v, n), v, n)).toMatchInlineSnapshot(`
      {
        "left": 358n,
        "right": 185n,
      }
    `);
  });

  it("the simulator's transcripts pass, and are distributed exactly like honest ones", () => {
    const honest: string[] = [];
    const fake: string[] = [];
    for (const a of units(n))
      for (const e of E) {
        honest.push(key(honestRound(s, a, e, n)));
        const t = simulate(e, a, v, n);
        expect(accepts(t, v, n)).toBe(true);
        fake.push(key(t));
      }
    expect(fake.sort()).toEqual(honest.sort());
  });

  it("answering both challenges for one x gives away a square root of v", () => {
    for (const r of [2n, 47n, 100n]) {
      const root = extract(honestRound(s, r, 0, n).y, honestRound(s, r, 1, n).y, n);
      expect(publicKey(root, n)).toBe(v);
    }
  });

  it("rejects x or y that share a factor with n", () => {
    expect(accepts({ x: 0n, e: 0, y: 0n }, v, n)).toBe(false);
    expect(accepts({ x: 289n, e: 0, y: 17n }, v, n)).toBe(false);
  });

  it("impersonation bound 2^-t (S 86)", () => {
    expect(impersonationBound(20)).toBe(1 / 1_048_576);
    expect(impersonationBound(20).toExponential(2)).toBe("9.54e-7");
    expect(impersonationBound(10)).toBeLessThan(0.001);
    expect(impersonationBound(9)).toBeGreaterThan(0.001);
  });

  it("quiz numbers", () => {
    // fs-response: n = 437 = 19 · 23, s = 52, r = 83, e = 1
    const m = 19n * 23n;
    expect(m).toBe(437n);
    expect(honestRound(52n, 83n, 1, m).y).toBe(383n);
    expect(accepts(honestRound(52n, 83n, 1, m), publicKey(52n, m), m)).toBe(true);
  });
});

describe("worked inverses quoted in the lessons", () => {
  it("v⁻¹ and the simulator table", () => {
    expect(modInverse(v, n)).toMatchInlineSnapshot(`338n`);
    expect([simulate(1, 190n, v, n), simulate(0, 101n, v, n), simulate(1, 101n, v, n)].map(key)).toMatchInlineSnapshot(`
      [
        "254,1,190",
        "35,0,101",
        "100,1,101",
      ]
    `);
    expect([sides(simulate(0, 101n, v, n), v, n), sides(simulate(1, 101n, v, n), v, n)]).toMatchInlineSnapshot(`
      [
        {
          "left": 35n,
          "right": 35n,
        },
        {
          "left": 35n,
          "right": 35n,
        },
      ]
    `);
    expect(extract(47n, 190n, n)).toBe(s);
  });
});
