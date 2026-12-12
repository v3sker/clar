import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { toHex } from "../sha256";
import { chain, claim, hashTimes, init, short, verify, type VerifierState } from "./lamport";

const P = "mere-verzi-47";
const R = "c41f";
const ID = "ana";
const at = (n: number) => chain(P, R, n)[n];

describe("hash chain", () => {
  it("is SHA-256 applied repeatedly to p ‖ r", () => {
    let v = Buffer.from(P + R);
    const w = chain(P, R, 5);
    expect(toHex(w[0])).toBe(v.toString("hex"));
    for (let j = 1; j <= 5; j++) {
      v = createHash("sha256").update(v).digest();
      expect(toHex(w[j])).toBe(v.toString("hex"));
    }
  });
  it("the values quoted in the lesson", () => {
    expect(chain(P, R, 5).slice(1).map(short)).toMatchInlineSnapshot(`
      [
        "13c0f92a",
        "acb043f2",
        "b947c066",
        "ec2c2a4b",
        "95a46d66",
      ]
    `);
  });
});

describe("verifier (S 30)", () => {
  it("starts at i = 1, n = nMax − 1, H = w_nMax", () => {
    const s = init(ID, P, R, 5);
    expect([s.i, s.n, short(s.H)]).toEqual([1, 4, short(at(5))]);
  });

  it("accepts nMax − 1 sessions in order, walking the chain backwards, then is exhausted", () => {
    let s: VerifierState = init(ID, P, R, 5);
    for (let i = 1; i <= 4; i++) {
      expect([s.i, s.n]).toEqual([i, 5 - i]);
      const res = verify(s, claim(ID, P, R, i, s.n));
      expect(res.reason).toBe("ok");
      expect(toHex(res.state.H)).toBe(toHex(at(5 - i)));
      s = res.state;
    }
    expect([s.i, s.n]).toEqual([5, 0]);
    expect(verify(s, claim(ID, P, R, 5, 0)).reason).toBe("exhausted");
  });

  it("rejects replays, wrong session numbers, wrong ids and wrong values without changing state", () => {
    const first = claim(ID, P, R, 1, 4);
    const s = verify(init(ID, P, R, 5), first).state;
    expect(verify(s, first).reason).toBe("wrong-session");
    expect(verify(s, { ...first, i: 2 }).reason).toBe("wrong-hash"); // old value, renumbered
    expect(verify(s, claim(ID, P, R, 3, 3)).reason).toBe("wrong-session");
    expect(verify(s, claim("ion", P, R, 2, 3)).reason).toBe("wrong-id");
    expect(verify(s, claim(ID, P, R, 2, 2)).reason).toBe("wrong-hash"); // skipped a link
    expect(verify(s, { id: ID, i: 2, pi: s.H }).reason).toBe("wrong-hash");
    for (const msg of [first, { ...first, i: 2 }]) expect(verify(s, msg).state).toBe(s);
  });

  it("small-n attack: a value revealed for a forged low n yields every value above it", () => {
    const s = init(ID, P, R, 5);
    const leaked = claim(ID, P, R, 1, 1).pi; // Eva, posing as B, asked for n = 1
    const forged = verify(s, { id: ID, i: 1, pi: hashTimes(leaked, 3) });
    expect(forged.accepted).toBe(true);
    expect(verify(forged.state, { id: ID, i: 2, pi: hashTimes(leaked, 2) }).accepted).toBe(true);
  });

  it("S 26–31 example sizes: nMax = 1000 gives n = 999, then 998", () => {
    const s = init(ID, P, R, 1000);
    expect(s.n).toBe(999);
    expect(verify(s, claim(ID, P, R, 1, 999)).state.n).toBe(998);
  });

  it("quiz numbers", () => {
    // lamport-hash-count
    expect(500 - 37).toBe(463);
    // lamport-accept: nMax = 20, state (4, 16, w_17): only (4, w_16) passes
    let s = init(ID, P, R, 20);
    for (let i = 1; i <= 3; i++) s = verify(s, claim(ID, P, R, i, s.n)).state;
    expect([s.i, s.n, toHex(s.H)]).toEqual([4, 16, toHex(at(17))]);
    const tries: [number, number][] = [[4, 16], [3, 17], [4, 15], [5, 16]];
    expect(tries.map(([i, n]) => verify(s, claim(ID, P, R, i, n)).accepted)).toEqual([true, false, false, false]);
  });
});
