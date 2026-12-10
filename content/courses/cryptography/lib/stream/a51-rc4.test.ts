/**
 * A5/1 and RC4 (module 3, lessons a5-1 and rc4) against the slide examples,
 * the professor's solved problems 3–6 and published test vectors:
 * - A5/1: Briceno, Goldberg, Wagner, "A pedagogical implementation of A5/1"
 *   (1999), test vector in its main(): key 12 23 45 67 89 AB CD EF, frame 0x134;
 * - RC4: RFC 6229, "Test Vectors for the Stream Cipher RC4", section 2.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  SLIDE_EXAMPLE,
  a51Clock,
  a51InitSlides,
  a51KeystreamSlides,
  a51LoadReference,
  a51LoadSlides,
  a51Reference,
  a51ShiftAll,
  a51Trace,
  feedback,
  keyBitsFromBytes,
  frameBits,
  keystreamOf,
  majority,
  onesOf,
  packBits,
  registerToString,
  stateFromOnes,
  type Bit,
} from "./a51";
import { encryptFragments, extendKey, ksa, ksaTrace, prgaTrace, rc4Crypt, rc4Keystream, toHex, xorWith, bytesOf } from "./rc4";

const hex = (s: string) => s.trim().split(/\s+/).map((h) => parseInt(h, 16));

describe("A5/1 primitives", () => {
  it("majority table (slide 24)", () => {
    const rows: [Bit, Bit, Bit, Bit][] = [
      [0, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0],
      [0, 1, 1, 1], [1, 0, 1, 1], [1, 1, 0, 1], [1, 1, 1, 1],
    ];
    for (const [a, b, c, F] of rows) expect(majority(a, b, c)).toBe(F);
  });

  it("at least two registers shift on every clock (slide 24)", () => {
    for (const step of a51Trace(SLIDE_EXAMPLE, 200)) expect(step.moved.filter(Boolean).length).toBeGreaterThanOrEqual(2);
  });
});

describe("A5/1 worked example (slides 30–32, Exemplul 2.2.2)", () => {
  const steps = a51Trace(SLIDE_EXAMPLE, 5);

  it("clock bits, majority and shifted registers per clock", () => {
    const table = steps.slice(0, 4).map((s) => ({ z: s.z, u: s.u.join(""), F: s.F, moved: s.moved.map((m, k) => (m ? `R${k + 1}` : "")).filter(Boolean).join(",") }));
    expect(table).toEqual([
      { z: 0, u: "100", F: 0, moved: "R2,R3" },
      { z: 1, u: "110", F: 1, moved: "R1,R2" },
      { z: 1, u: "010", F: 0, moved: "R1,R3" },
      { z: 0, u: "111", F: 1, moved: "R1,R2,R3" },
    ]);
  });

  it("first five keystream bits are 01100", () => {
    expect(keystreamOf(steps)).toBe("01100");
  });

  it("register states after each clock match the theoretical material", () => {
    const show = (k: number) => steps[k].after.map((r) => registerToString(r));
    expect(show(0)).toEqual(["0110 1011 1010 1001 011", "0101 1000 0101 1011 0011 11", "1000 1011 0110 0101 0100 100"]);
    expect(show(1)).toEqual(["1101 0111 0101 0010 110", "1011 0000 1011 0110 0111 11", "1000 1011 0110 0101 0100 100"]);
    expect(show(2)).toEqual(["1010 1110 1010 0101 101", "1011 0000 1011 0110 0111 11", "0001 0110 1100 1010 1001 000"]);
    expect(show(3)).toEqual(["0101 1101 0100 1011 011", "0110 0001 0110 1100 1111 11", "0010 1101 1001 0101 0010 000"]);
  });
});

describe("A5/1 solved problem 3", () => {
  const start = stateFromOnes([[8, 13, 17, 18], [21], [7, 10, 21]]);
  const [s1, s2] = a51Trace(start, 2);

  it("a) z1 = 0, clock bits (1, 0, 1), majority 1, R1 and R3 shift", () => {
    expect(s1.z).toBe(0);
    expect(s1.u).toEqual([1, 0, 1]);
    expect(s1.F).toBe(1);
    expect(s1.moved).toEqual([true, false, true]);
  });

  it("b) feedback b1 = 1, b3 = 0; ones after the first clock", () => {
    expect(s1.fb).toEqual([1, null, 0]);
    expect(s1.after.map(onesOf)).toEqual([[0, 9, 14, 18], [21], [8, 11, 22]]);
  });

  it("c) z2 = 1, clock bits (0, 0, 0), all three shift; first two bits 01", () => {
    expect(s2.z).toBe(1);
    expect(s2.u).toEqual([0, 0, 0]);
    expect(s2.moved).toEqual([true, true, true]);
    expect(keystreamOf([s1, s2])).toBe("01");
  });

  it("feedback is computed from the state before the shift", () => {
    expect(feedback(start[0], 0)).toBe(1);
    expect(feedback(start[2], 2)).toBe(0);
    expect(a51Clock(start).after[1]).toEqual(start[1]);
  });
});

describe("A5/1 reference vector (Briceno, Goldberg, Wagner 1999)", () => {
  const key = hex("12 23 45 67 89 AB CD EF");
  const { atob, btoa } = a51Reference(key, 0x134);

  it("A→B block", () => {
    expect(packBits(atob)).toEqual(hex("53 4E AA 58 2F E8 15 1A B6 E1 85 5A 72 8C 00"));
  });

  it("B→A block", () => {
    expect(packBits(btoa)).toEqual(hex("24 FD 35 A3 5D 5F B6 52 6D 32 F9 06 DF 1A C0"));
  });

  it("the slide loading equals the reference loading plus one regular shift", () => {
    const K = keyBitsFromBytes(key);
    const C = frameBits(0x134);
    expect(a51LoadSlides(K, C)).toEqual(a51ShiftAll(a51LoadReference(K, C)));
  });

  it("the slide model produces 114 bits after 100 warm-up clocks", () => {
    const K = keyBitsFromBytes(key);
    const C = frameBits(0x134);
    expect(a51KeystreamSlides(K, C)).toHaveLength(114);
    expect(a51Trace(a51InitSlides(K, C), 1)[0].z).toBe(a51KeystreamSlides(K, C, 1)[0]);
  });
});

describe("RC4 KSA, solved problem 4 (N = 8, key (1, 3))", () => {
  it("a) extended key", () => {
    expect(extendKey([1, 3], 8)).toEqual([1, 3, 1, 3, 1, 3, 1, 3]);
  });

  it("b) first four steps", () => {
    const steps = ksaTrace([1, 3], 8, 4);
    expect(steps.map((s) => [s.i, s.j, s.S])).toEqual([
      [0, 1, [1, 0, 2, 3, 4, 5, 6, 7]],
      [1, 4, [1, 4, 2, 3, 0, 5, 6, 7]],
      [2, 7, [1, 4, 7, 3, 0, 5, 6, 2]],
      [3, 5, [1, 4, 7, 5, 0, 3, 6, 2]],
    ]);
    expect(steps.map((s) => [s.jBefore, s.Si, s.Ti])).toEqual([
      [0, 0, 1],
      [1, 0, 3],
      [4, 2, 1],
      [7, 3, 3],
    ]);
  });

  it("c) S stays a permutation after every step", () => {
    for (const s of ksaTrace([1, 3], 8)) expect([...s.S].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([...ksa([1, 2, 3, 4, 5])].sort((a, b) => a - b)).toEqual(Array.from({ length: 256 }, (_, i) => i));
  });
});

describe("RC4 PRGA, solved problem 5 (N = 8)", () => {
  const { steps } = prgaTrace({ S: [1, 4, 2, 5, 3, 0, 6, 7], i: 0, j: 0 }, 3);

  it("a) i, j, S, t, z per step; Z = (7, 1, 6)", () => {
    expect(steps.map((s) => [s.i, s.j, s.S, s.t, s.z])).toEqual([
      [1, 4, [1, 3, 2, 5, 4, 0, 6, 7], 7, 7],
      [2, 6, [1, 3, 6, 5, 4, 0, 2, 7], 0, 1],
      [3, 3, [1, 3, 6, 5, 4, 0, 2, 7], 2, 6],
    ]);
  });

  it("b) (5, 2, 7) encrypts to (2, 3, 1)", () => {
    expect(xorWith([5, 2, 7], steps.map((s) => s.z))).toEqual([2, 3, 1]);
  });

  it("c) restarting before every step would always give 7", () => {
    expect(prgaTrace({ S: [1, 4, 2, 5, 3, 0, 6, 7], i: 0, j: 0 }, 1).steps[0].z).toBe(7);
  });
});

describe("RC4 fragments, solved problem 6", () => {
  const Z = [7, 1, 6, 5];
  it("a) continuing the keystream: (3, 2, 4, 4)", () => {
    expect(encryptFragments([4, 3, 2, 1], Z, 2, false)).toEqual([3, 2, 4, 4]);
  });
  it("b) restarting before the second fragment: (3, 2, 5, 0); fragment XOR reveals message XOR", () => {
    const c = encryptFragments([4, 3, 2, 1], Z, 2, true);
    expect(c).toEqual([3, 2, 5, 0]);
    expect([c[0] ^ c[2], c[1] ^ c[3]]).toEqual([6, 2]);
    expect([4 ^ 2, 3 ^ 1]).toEqual([6, 2]);
  });
});

describe("RC4 against RFC 6229", () => {
  const cases: [string, number, string][] = [
    ["01 02 03 04 05", 0, "b2 39 63 05 f0 3d c0 27 cc c3 52 4a 0a 11 18 a8"],
    ["01 02 03 04 05", 16, "69 82 94 4f 18 fc 82 d5 89 c4 03 a4 7a 0d 09 19"],
    ["01 02 03 04 05", 240, "28 cb 11 32 c9 6c e2 86 42 1d ca ad b8 b6 9e ae"],
    ["01 02 03 04 05 06 07 08", 0, "97 ab 8a 1b f0 af b9 61 32 f2 f6 72 58 da 15 a8"],
    ["01 02 03 04 05 06 07 08 09 0a 0b 0c 0d 0e 0f 10", 0, "9a c7 cc 9a 60 9d 1e f7 b2 93 28 99 cd e4 1b 97"],
  ];
  for (const [key, offset, want] of cases) {
    it(`key ${key}, offset ${offset}`, () => {
      expect(toHex(rc4Keystream(hex(key), offset + 16).slice(offset))).toBe(want);
    });
  }

  it("decryption is the same operation", () => {
    const key = hex("01 02 03 04 05");
    const m = bytesOf("Atac la zori");
    expect(rc4Crypt(key, rc4Crypt(key, m))).toEqual(m);
  });
});

describe("m3-quiz answer keys (A5/1 and RC4 section)", () => {
  const quiz = parse(readFileSync(fileURLToPath(new URL("../../modules/03-stream-ciphers/quiz.ro.yaml", import.meta.url)), "utf8")) as {
    questions: { id: string; answer: unknown; options?: string[] }[];
  };
  const answer = (id: string) => {
    const q = quiz.questions.find((x) => x.id === id);
    if (!q) throw new Error(`no question ${id}`);
    return q.answer;
  };

  it("a51-majority: u = (0, 1, 0) shifts R1 and R3", () => {
    const u: [Bit, Bit, Bit] = [0, 1, 0];
    const F = majority(...u);
    expect(F).toBe(0);
    expect(u.map((x) => x === F)).toEqual([true, false, true]);
    expect(answer("a51-majority")).toBe(1);
  });

  it("a51-first-bits: 110, and 0 for z2 if R3 also shifts", () => {
    const start = stateFromOnes([[8, 18], [10, 21], [22]]);
    const steps = a51Trace(start, 3);
    expect(keystreamOf(steps)).toBe(answer("a51-first-bits"));
    expect(steps[0].u).toEqual([1, 1, 0]);
    expect(steps[0].fb).toEqual([1, 1, null]);
    expect(steps.slice(1).map((s) => s.u)).toEqual([[0, 0, 0], [0, 0, 0]]);
    const wrong = a51ShiftAll(start);
    expect(wrong[0][18] ^ wrong[1][21] ^ wrong[2][22]).toBe(0);
  });

  it("a51-warmup-clocks: 64 + 22 + 100", () => {
    expect(answer("a51-warmup-clocks")).toBe(64 + 22 + 100);
  });

  it("rc4-ksa-j: key (2, 5), N = 8: j = 2 then 0 (8 without mod)", () => {
    const [s0, s1] = ksaTrace([2, 5], 8, 2);
    expect(s0.j).toBe(2);
    expect(s0.S).toEqual([2, 1, 0, 3, 4, 5, 6, 7]);
    expect(s1.jBefore + s1.Si + s1.Ti).toBe(8);
    expect(s1.j).toBe(answer("rc4-ksa-j"));
  });

  it("rc4-prga-z: 1 0 7; restarting every step repeats 1", () => {
    const S = [3, 0, 6, 1, 5, 7, 2, 4];
    const { steps } = prgaTrace({ S, i: 0, j: 0 }, 3);
    expect(steps.map((s) => s.z).join(" ")).toBe(answer("rc4-prga-z"));
    expect(steps.map((s) => [s.i, s.j, s.t])).toEqual([[1, 0, 3], [2, 6, 0], [3, 7, 5]]);
    expect(prgaTrace({ S, i: 0, j: 0 }, 1).steps[0].z).toBe(1);
  });

  it("rc4-restart-fragments: the answer is the XOR of the plaintext fragments", () => {
    const q = quiz.questions.find((x) => x.id === "rc4-restart-fragments")!;
    expect(q.options![q.answer as number]).toMatch(/XOR/);
  });
});
