/**
 * Module 3 assessment (issue #70): every value typed into the problems page
 * (the professor's eight solved problems, Cifruri_fluide_Probleme_rezolvari_
 * variante_evaluare) and every computed answer key in m3-exercises, which uses
 * new numbers chosen for this course. The professor's unsolved evaluation
 * variants (V1–V4) get no answer keys; the last block checks that none of their
 * data was reused.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { asciiCodes, bytesToHex, fromAscii, hexToBytes, toBits, vernam, xorBits } from "./bits";
import { a51Trace, onesOf, stateFromOnes } from "./a51";
import { encryptFragments, extendKey, ksaTrace, prgaTrace, rc4Keystream, toHex, xorWith } from "./rc4";
import { a51Reference, packBits } from "./a51";
import { salsa20Expansion } from "./salsa20";
import { PADDING, STATE_BITS, WARMUP_ROUNDS, onePositions, triviumLoad, triviumTaps, triviumTapsFrom, type Bit } from "./trivium";

const dir = (f: string) => fileURLToPath(new URL(`../../modules/03-stream-ciphers/${f}`, import.meta.url));
const read = (f: string) => readFileSync(dir(f), "utf8");
type Q = { id: string; type: string; answer: unknown; options?: string[]; tags?: string[] };
const quiz = parse(read("quiz.ro.yaml")) as { id: string; questions: Q[] };
const exercises = parse(read("exercises.ro.yaml")) as { id: string; questions: Q[] };
const answer = (id: string) => {
  const q = exercises.questions.find((x) => x.id === id);
  if (!q) throw new Error(`no exercise ${id}`);
  return q.answer;
};
const nums = (xs: readonly number[]) => xs.join(" ");
const bits4 = (s: string) => s.replace(/(.{4})(?=.)/g, "$1 ");

/** The 15 tap bits of problem 7 in the order (66, 93, 91, 92, 171), (162, 177, 175, 176, 264), (243, 288, 286, 287, 69). */
const ORDER = [66, 93, 91, 92, 171, 162, 177, 175, 176, 264, 243, 288, 286, 287, 69];
const taps = (groups: string) => {
  const b = groups.replace(/\s+/g, "").split("").map(Number) as Bit[];
  return triviumTapsFrom(Object.fromEntries(ORDER.map((j, k) => [j, b[k]])));
};
const bitsWithOnes = (n: number, ones: number[]) => Array.from({ length: n }, (_, i) => (ones.includes(i + 1) ? 1 : 0)) as Bit[];

describe("problems page: the professor's solved problems", () => {
  it("problem 1: OK ⊕ (A5, 3C)", () => {
    expect(toBits(0x4f)).toBe("01001111");
    expect(toBits(0xa5)).toBe("10100101");
    const c = vernam(asciiCodes("OK"), [0xa5, 0x3c]);
    expect(bytesToHex(c)).toBe("EA 77");
    expect(fromAscii(vernam(c, [0xa5, 0x3c]))).toBe("OK");
    expect(c.length * 8).toBe(16);
  });
  it("problem 2: reuse", () => {
    const c1 = "10110110", c2 = "01110010", m1 = "01000001";
    expect(xorBits(c1, c2)).toBe("11000100");
    const z = xorBits(c1, m1);
    expect(z).toBe("11110111");
    expect(xorBits(c2, z)).toBe("10000101");
    expect(xorBits("10000101", z)).toBe(c2);
  });
  it("problem 3: A5/1, two clocks", () => {
    const [s1, s2] = a51Trace(stateFromOnes([[8, 13, 17, 18], [21], [7, 10, 21]]), 2);
    expect([s1.z, s1.u, s1.F, s1.moved]).toEqual([0, [1, 0, 1], 1, [true, false, true]]);
    expect(s1.fb).toEqual([1, null, 0]);
    expect(s1.after.map(onesOf)).toEqual([[0, 9, 14, 18], [21], [8, 11, 22]]);
    expect([s2.z, s2.u, s2.F, s2.moved]).toEqual([1, [0, 0, 0], 0, [true, true, true]]);
  });
  it("problem 4: KSA, key (1, 3)", () => {
    expect(extendKey([1, 3], 8)).toEqual([1, 3, 1, 3, 1, 3, 1, 3]);
    const t = ksaTrace([1, 3], 8, 4);
    expect(t.map((s) => s.j)).toEqual([1, 4, 7, 5]);
    expect(t.map((s) => nums(s.S))).toEqual(["1 0 2 3 4 5 6 7", "1 4 2 3 0 5 6 7", "1 4 7 3 0 5 6 2", "1 4 7 5 0 3 6 2"]);
  });
  it("problem 5: PRGA from (1, 4, 2, 5, 3, 0, 6, 7)", () => {
    const { steps } = prgaTrace({ S: [1, 4, 2, 5, 3, 0, 6, 7], i: 0, j: 0 }, 3);
    expect(steps.map((s) => [s.i, s.j, nums(s.S), s.t, s.z])).toEqual([
      [1, 4, "1 3 2 5 4 0 6 7", 7, 7],
      [2, 6, "1 3 6 5 4 0 2 7", 0, 1],
      [3, 3, "1 3 6 5 4 0 2 7", 2, 6],
    ]);
    expect(xorWith([5, 2, 7], [7, 1, 6])).toEqual([2, 3, 1]);
  });
  it("problem 6: fragments", () => {
    expect(encryptFragments([4, 3, 2, 1], [7, 1, 6, 5], 2, false)).toEqual([3, 2, 4, 4]);
    expect(encryptFragments([4, 3, 2, 1], [7, 1, 6, 5], 2, true)).toEqual([3, 2, 5, 0]);
    expect(xorWith([3, 2], [5, 0])).toEqual(xorWith([4, 3], [2, 1]));
  });
  it("problem 7: one Trivium iteration, and the s171 flip", () => {
    const r = taps("10110 11101 01111");
    expect([r.t1, r.t2, r.t3, r.z]).toEqual([1, 0, 1, 0]);
    expect([r.u1, r.u2, r.u3]).toEqual([0, 1, 1]);
    expect(r.zWrongOrder).toBe(0);
    const flipped = taps("10111 11101 01111");
    expect([flipped.z, flipped.u1, flipped.zWrongOrder]).toEqual([0, 1, 1]);
  });
  it("problem 8: loading the all-zero key and IV", () => {
    expect(PADDING).toEqual({ A: 13, B: 4 });
    expect(93 + 84 + 111).toBe(STATE_BITS);
    const s = triviumLoad(bitsWithOnes(80, []), bitsWithOnes(80, []));
    expect(onePositions(s)).toEqual([286, 287, 288]);
    expect(triviumTaps(s).z).toBe(1);
    expect(WARMUP_ROUNDS).toBe(1152);
  });
});

describe("m3-exercises answer keys (new numbers)", () => {
  it("problem 1 type: Vernam", () => {
    expect(answer("vernam-encrypt")).toBe(bytesToHex(vernam(asciiCodes("NU"), [0xd3, 0x6a])));
    expect(answer("vernam-decrypt")).toBe(fromAscii(vernam(hexToBytes("1CA7"), hexToBytes("5FE2"))));
  });
  it("problem 2 type: keystream reuse", () => {
    const c1 = "01101001", c2 = "11010100", m1 = "01010011";
    const z = xorBits(c1, m1);
    expect(answer("reuse-keystream")).toBe(bits4(z));
    expect(answer("reuse-second-message")).toBe(bits4(xorBits(c2, z)));
    expect(xorBits(xorBits(c1, c2), m1)).toBe(xorBits(c2, z));
    expect(fromAscii([parseInt(m1, 2)])).toBe("S");
  });
  it("problem 3 type: A5/1", () => {
    const trace = a51Trace(stateFromOnes([[8, 13, 17], [20, 21], [7, 10, 22]]), 4);
    const q = exercises.questions.find((x) => x.id === "a51-first-clock")!;
    const names = ["R1", "R2", "R3"].filter((_, m) => trace[0].moved[m]);
    expect(q.options![q.answer as number]).toBe(names.join(" și "));
    expect(answer("a51-four-bits")).toBe(trace.map((s) => s.z).join(""));
    expect(answer("a51-r1-after")).toBe(nums(onesOf(trace[0].after[0])));
    expect(trace[0].fb[0]).toBe(0);
    expect(trace[1].moved).toEqual([true, true, true]);
  });
  it("problem 4 type: KSA", () => {
    const t = ksaTrace([3, 6, 1], 8, 4);
    expect(answer("ksa-j-values")).toBe(nums(t.map((s) => s.j)));
    expect(answer("ksa-state")).toBe(nums(t[3].S));
    const big = ksaTrace([7, 1, 9, 3, 5], 256, 4);
    expect(answer("ksa-256-j")).toBe(nums(big.map((s) => s.j)));
    // the distractors named in the explanations
    expect((0 + 2 + 3) % 8).toBe(5); // S₂ taken from the initial array at i = 2
    expect([0, 1, 3, 6]).toEqual([0, 0 + 1, 0 + 1 + 2, 0 + 1 + 2 + 3]); // T_i forgotten
  });
  it("problem 5 type: PRGA", () => {
    const S = [5, 2, 7, 0, 4, 1, 6, 3];
    const { steps } = prgaTrace({ S, i: 0, j: 0 }, 3);
    const z = steps.map((s) => s.z);
    expect(answer("prga-keystream")).toBe(nums(z));
    expect(answer("prga-encrypt")).toBe(nums(xorWith([6, 1, 4], z)));
    expect(S[steps[0].t]).toBe(2); // reading S_t before the swap
    expect((6 + 7) % 8).toBe(5);
  });
  it("problem 6 type: fragments", () => {
    const m = [5, 0, 3, 6], z = [2, 4, 7, 1];
    expect(answer("fragments-continue")).toBe(nums(encryptFragments(m, z, 2, false)));
    const c = encryptFragments(m, z, 2, true);
    expect(answer("fragments-restart")).toBe(nums(c));
    expect(xorWith(c.slice(0, 2), c.slice(2))).toEqual(xorWith(m.slice(0, 2), m.slice(2)));
    expect(xorWith(c.slice(0, 2), c.slice(2))).toEqual([6, 6]);
  });
  it("problem 7 type: one Trivium iteration", () => {
    const r = taps("10111 11110 11010");
    expect(answer("trivium-iter-z")).toBe(r.z);
    expect(answer("trivium-iter-new-bits")).toBe(`${r.u3}${r.u1}${r.u2}`);
    expect(answer("trivium-iter-wrong-order")).toBe(r.zWrongOrder);
    expect(r.zWrongOrder).not.toBe(r.z);
  });
  it("problem 8 type: Trivium loading", () => {
    const s = triviumLoad(bitsWithOnes(80, [3, 75]), bitsWithOnes(80, [20]));
    expect(answer("trivium-load-ones")).toBe(nums(onePositions(s)));
    expect(answer("trivium-load-z")).toBe(triviumTaps(s).z);
  });
  it("every computed exercise is an exam question, and the quiz stays at 25", () => {
    expect(quiz.questions).toHaveLength(25);
    expect(exercises.id).toBe("m3-exercises");
    for (const q of exercises.questions) expect(q.tags).toContain("exam");
    const ids = [...quiz.questions, ...exercises.questions].map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("the professor's unsolved variants stay unsolved", () => {
  // A distinctive datum from each problem's V1–V4: none may appear in our exercises.
  const VARIANT_DATA = [
    "B2, 6D", "F0, 0F", "35, 90", "00, FF, 2A",
    "11001010", "9C", "A1, 5C, F0", "10011100",
    "{8, 13, 16, 18}", "{13, 17, 18}", "{7, 8, 16, 18}", "{8, 17}",
    "(2, 1)", "(3, 0, 2)", "(4, 2)", "(0, 5, 1)",
    "(2, 5, 1, 6, 0, 3, 7, 4)", "(4, 0, 6, 1, 7, 3, 5, 2)", "(6, 2, 4, 0, 7, 1, 3, 5)", "(4, 3, 0, 6, 1, 7, 2, 5)",
    "(3, 6, 1, 4", "(2, 7, 4, 1, 6", "(5, 0, 7, 2", "(4, 1, 3, 6, 2, 5",
    "(1, 1, 1, 0, 1), (0, 1, 1, 1, 0)", "(0, 1, 1, 1, 1), (1, 0, 0, 1, 0)", "(1, 0, 0, 1, 0), (1, 1, 1, 1, 1)", "(0, 0, 1, 1, 0), (0, 1, 0, 0, 1)",
    "K₆₆ = 1", "IV₆₉",
  ];
  it("no variant datum in m3-exercises or the problems page", () => {
    const text = read("exercises.ro.yaml") + read("problems.ro.mdx");
    for (const d of VARIANT_DATA) expect(text, d).not.toContain(d);
  });
});

describe("lab-2: the test-vector table", () => {
  const lab = read("lab-2.ro.mdx");
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  it("RC4, RFC 6229", () => {
    expect(lab).toContain(toHex(rc4Keystream([1, 2, 3, 4, 5], 16)));
  });
  it("A5/1, Briceno-Goldberg-Wagner reference", () => {
    const { atob } = a51Reference([0x12, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef], 0x134);
    expect(lab).toContain(bytesToHex(packBits(atob)));
  });
  it("Salsa20, Exemplul 2.2.3", () => {
    const z = salsa20Expansion([...range(1, 16), ...range(201, 216)], range(101, 116));
    expect(lab).toContain(z.slice(0, 8).join(", "));
  });
});
