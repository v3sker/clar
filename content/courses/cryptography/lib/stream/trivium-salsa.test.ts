/**
 * M3c: Trivium and Salsa20 against the professor's material (Tema 3,
 * Materialul teoretic - Tema N3, solved problems 7–8) and official vectors.
 * The professor's unsolved evaluation variants (V1–V4) get no answer keys.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  ALL_TAPS,
  PADDING,
  STATE_BITS,
  WARMUP_ROUNDS,
  at,
  onePositions,
  triviumInit,
  triviumKeystream,
  triviumLoad,
  triviumStep,
  triviumTapsFrom,
  type Bit,
} from "./trivium";
import {
  SIGMA,
  TAU,
  add,
  chachaQuarterround,
  columnround,
  doubleround,
  expansionInput,
  hex8,
  hexBytes,
  le64,
  littleendian,
  littleendianInv,
  parseHexBytes,
  quarterround,
  quarterroundSteps,
  rol,
  rowround,
  salsa20Expansion,
  salsa20Hash,
  salsa20Keystream,
  salsa20Xor,
} from "./salsa20";

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const zeros80 = "0".repeat(80);
const tapRecord = (pos: number[], bits: number[]): Record<number, Bit> =>
  Object.fromEntries(pos.map((p, i) => [p, bits[i] as Bit]));

describe("Trivium: structure (Tema 3, slides 57–71)", () => {
  it("has 93 + 84 + 111 = 288 state bits, 15 taps, 1152 warm-up rounds", () => {
    expect(STATE_BITS).toBe(288);
    expect(93 + 84 + 111).toBe(288);
    expect(ALL_TAPS).toHaveLength(15);
    expect(WARMUP_ROUNDS).toBe(1152);
  });

  it("loads K ‖ 0^13, IV ‖ 0^4, 0^108 ‖ 111", () => {
    const k = "1" + "0".repeat(78) + "1";
    const iv = "0".repeat(79) + "1";
    const s = triviumLoad(k, iv);
    expect(onePositions(s)).toEqual([1, 80, 173, 286, 287, 288]);
    expect(PADDING).toEqual({ A: 13, B: 4 });
    // At least 288 − 160 − 3 = 125 zeros (theory p. 84).
    expect(triviumLoad(zeros80, zeros80).filter((b) => b === 0).length).toBe(285);
    expect(288 - 160 - 3).toBe(125);
  });

  it("shifts each register right: u3 → s1, u1 → s94, u2 → s178 (slide 64)", () => {
    const s = triviumLoad("10".repeat(40), "01".repeat(40));
    const st = triviumStep(s);
    expect(at(st.after, 1)).toBe(st.u3);
    expect(at(st.after, 94)).toBe(st.u1);
    expect(at(st.after, 178)).toBe(st.u2);
    for (const j of [...range(2, 93), ...range(95, 177), ...range(179, 288)]) expect(at(st.after, j)).toBe(at(s, j - 1));
  });

  it("the warm-up formula of slide 70 equals one generation step with the output dropped", () => {
    let s = triviumLoad("1100".repeat(20), "0110".repeat(20));
    for (let i = 0; i < 50; i++) {
      const g = (j: number) => at(s, j);
      const t1 = g(66) ^ (g(91) & g(92)) ^ g(93) ^ g(171);
      const t2 = g(162) ^ (g(175) & g(176)) ^ g(177) ^ g(264);
      const t3 = g(243) ^ (g(286) & g(287)) ^ g(288) ^ g(69);
      const st = triviumStep(s);
      expect([st.u1, st.u2, st.u3]).toEqual([t1, t2, t3]);
      s = st.after;
    }
  });

  it("is deterministic and depends on the IV", () => {
    const k = "1011".repeat(20);
    const a = triviumKeystream(triviumInit(k, zeros80), 64).z.join("");
    const b = triviumKeystream(triviumInit(k, zeros80), 64).z.join("");
    const c = triviumKeystream(triviumInit(k, "0".repeat(79) + "1"), 64).z.join("");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("a new bit is first read 65 shifts after it enters: 64 iterations can run in parallel (slide 72)", () => {
    const starts = [1, 94, 178];
    const regStart = (p: number) => starts.filter((x) => x <= p).at(-1)!;
    const firstUse = Math.min(...ALL_TAPS.map((p) => p - regStart(p)));
    expect(firstUse).toBe(65);
    expect(firstUse - 1).toBeGreaterThanOrEqual(64);
  });
});

describe("Trivium: solved problem 7 (one iteration)", () => {
  const pos = [66, 93, 91, 92, 171, 162, 177, 175, 176, 264, 243, 288, 286, 287, 69];
  const bits = [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1];
  it("a) t1, t2, t3 = 1, 0, 1 and z = 0", () => {
    const r = triviumTapsFrom(tapRecord(pos, bits));
    expect([r.t1, r.t2, r.t3, r.z]).toEqual([1, 0, 1, 0]);
  });
  it("b) u1, u2, u3 = 0, 1, 1; (s'1, s'94, s'178) = (1, 0, 1)", () => {
    const r = triviumTapsFrom(tapRecord(pos, bits));
    expect([r.u1, r.u2, r.u3]).toEqual([0, 1, 1]);
    expect([r.u3, r.u1, r.u2]).toEqual([1, 0, 1]);
  });
  it("c) u1 ⊕ u2 ⊕ u3 = 0 here, but flipping s171 keeps z = 0 and makes it 1", () => {
    const r = triviumTapsFrom(tapRecord(pos, bits));
    expect(r.zWrongOrder).toBe(0);
    const flipped = tapRecord(pos, bits);
    flipped[171] = 1;
    const f = triviumTapsFrom(flipped);
    expect(f.z).toBe(0);
    expect(f.u1).toBe(1);
    expect(f.zWrongOrder).toBe(1);
  });
});

describe("Trivium: solved problem 8 (initialization)", () => {
  it("13 and 4 padding zeros, 288 bits, ones only at 286–288, z = 1 before warm-up", () => {
    const s = triviumLoad(zeros80, zeros80);
    expect(PADDING).toEqual({ A: 13, B: 4 });
    expect(s).toHaveLength(288);
    expect(onePositions(s)).toEqual([286, 287, 288]);
    expect(triviumStep(s).z).toBe(1);
  });
});

describe("Salsa20: operations (slides 75, 78)", () => {
  it("adds mod 2^32 and rotates left", () => {
    expect(add(0xffffffff, 2)).toBe(1);
    expect(rol(0x80000001, 1)).toBe(3);
    expect(rol(0x00000001, 7)).toBe(0x80);
  });
  it("littleendian puts b0 in the low byte and is invertible", () => {
    expect(hex8(littleendian([101, 120, 112, 97]))).toBe("61707865");
    expect(littleendianInv(0x61707865)).toEqual([101, 120, 112, 97]);
  });
  it("σ and τ spell 'expand 32-byte k' and 'expand 16-byte k' (slides 88–89)", () => {
    expect(SIGMA).toEqual([[101, 120, 112, 97], [110, 100, 32, 51], [50, 45, 98, 121], [116, 101, 32, 107]]);
    expect(TAU).toEqual([[101, 120, 112, 97], [110, 100, 32, 49], [54, 45, 98, 121], [116, 101, 32, 107]]);
    expect(String.fromCharCode(...SIGMA.flat())).toBe("expand 32-byte k");
    expect(String.fromCharCode(...TAU.flat())).toBe("expand 16-byte k");
  });
});

describe("Salsa20: rounds", () => {
  it("quarterround steps follow slide 81 and match the formula of slide 79", () => {
    const y = [0x61707865, 0x04030201, 0x08070605, 0x0c0b0a09];
    const { z, steps } = quarterroundSteps(y);
    const z1 = (y[1] ^ rol(add(y[0], y[3]), 7)) >>> 0;
    const z2 = (y[2] ^ rol(add(z1, y[0]), 9)) >>> 0;
    const z3 = (y[3] ^ rol(add(z2, z1), 13)) >>> 0;
    const z0 = (y[0] ^ rol(add(z3, z2), 18)) >>> 0;
    expect(z).toEqual([z0, z1, z2, z3]);
    expect(steps.map((s) => [s.target, s.r])).toEqual([[1, 7], [2, 9], [3, 13], [0, 18]]);
  });
  it("quarterround(0, 0, 0, 0) = 0: ARX has no constants of its own", () => {
    expect(quarterround([0, 0, 0, 0])).toEqual([0, 0, 0, 0]);
  });
  it("rowround and columnround are transposes of each other", () => {
    const x = Array.from({ length: 16 }, (_, i) => (i * 0x9e3779b9) >>> 0);
    const t = (m: number[]) => Array.from({ length: 16 }, (_, i) => m[4 * (i % 4) + Math.floor(i / 4)]);
    expect(columnround(x)).toEqual(t(rowround(t(x))));
    expect(doubleround(x)).toEqual(rowround(columnround(x)));
  });
});

describe("Salsa20: official vectors", () => {
  it("Salsa20/8 core of RFC 7914, section 8", () => {
    const input = parseHexBytes(`7e879a214f3ec9867ca940e641718f26baee555b8c61c1b50df846116dcd3b1d
      ee24f319df9b3d8514121e4b5ac5aa3276021d2909c74829edebc68db8b8c25e`);
    const output = `a41f859c6608cc993b81cacb020cef05044b2181a2fd337dfd7b1c6396682f29
      b4393168e3c9e6bcfe6bc5b7a06d96bae424cc102c91745c24ad673dc7618f81`.replace(/\s+/g, "");
    expect(hexBytes(salsa20Hash(input, 4))).toBe(output);
  });

  it("Exemplul 2.2.3 (theory p. 69): expansion with k0 = 1…16, k1 = 201…216, n = 101…116", () => {
    const k = [...range(1, 16), ...range(201, 216)];
    const n = range(101, 116);
    expect(expansionInput(k, n)).toEqual([
      101, 120, 112, 97, ...range(1, 16), 110, 100, 32, 51, ...range(101, 116), 50, 45, 98, 121, ...range(201, 216), 116, 101, 32, 107,
    ]);
    expect(salsa20Expansion(k, n)).toEqual([
      69, 37, 68, 39, 41, 15, 107, 193, 255, 139, 122, 6, 170, 233, 217, 98, 89, 144, 182, 106, 21, 51, 200, 65, 239,
      49, 222, 34, 215, 114, 40, 126, 104, 197, 7, 225, 197, 153, 31, 2, 102, 78, 76, 176, 84, 245, 246, 184, 177, 160,
      133, 130, 6, 72, 149, 119, 192, 195, 132, 236, 234, 103, 246, 74,
    ]);
  });
});

describe("Salsa20: encryption (slides 90–95)", () => {
  const k = range(1, 32);
  const v = [3, 1, 4, 1, 5, 9, 2, 6];
  it("encodes the counter in 8 little-endian bytes", () => {
    expect(le64(0)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(le64(1)).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    expect(le64(258)).toEqual([2, 1, 0, 0, 0, 0, 0, 0]);
  });
  it("needs ⌈l/64⌉ blocks; block b is the expansion of v ‖ LE64(b)", () => {
    const z = salsa20Keystream(k, v, 130);
    expect(z).toHaveLength(130);
    expect(z.slice(64, 128)).toEqual(salsa20Expansion(k, [...v, ...le64(1)]));
    expect(z.slice(128)).toEqual(salsa20Expansion(k, [...v, ...le64(2)]).slice(0, 2));
  });
  it("decrypts with the same call", () => {
    const m = [..."Salsa20 cripteaza octet cu octet"].map((c) => c.charCodeAt(0));
    expect(salsa20Xor(k, v, salsa20Xor(k, v, m))).toEqual(m);
  });
});

describe("ChaCha quarterround (slide 96)", () => {
  it("differs from the Salsa20 quarterround on the same input", () => {
    const y = [1, 2, 3, 4];
    expect(chachaQuarterround(y)).not.toEqual(quarterround(y));
  });
});


describe("m3-quiz: Trivium and Salsa20 answer keys", () => {
  const quiz = parse(readFileSync(fileURLToPath(new URL("../../modules/03-stream-ciphers/quiz.ro.yaml", import.meta.url)), "utf8"));
  const answer = (id: string) => (quiz.questions as { id: string; answer: unknown }[]).find((q) => q.id === id)?.answer;
  const pos = [66, 93, 91, 92, 171, 162, 177, 175, 176, 264, 243, 288, 286, 287, 69];
  const ours = triviumTapsFrom(tapRecord(pos, [0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1]));

  it("trivium-z and trivium-feedback", () => {
    expect([ours.t1, ours.t2, ours.t3]).toEqual([1, 0, 0]);
    expect(answer("trivium-z")).toBe(ours.z);
    expect(answer("trivium-feedback")).toBe(`${ours.u3}${ours.u1}${ours.u2}`);
  });
  it("trivium-iv-position", () => {
    const iv = "0".repeat(9) + "1" + "0".repeat(70);
    expect(onePositions(triviumLoad(zeros80, iv))).toEqual([103, 286, 287, 288]);
    expect(answer("trivium-iv-position")).toBe(103);
  });
  it("salsa-littleendian", () => {
    expect(answer("salsa-littleendian")).toBe(hex8(littleendian([16, 32, 48, 64])));
  });
  it("salsa-arx-line", () => {
    const { steps } = quarterroundSteps([0xffffffff, 0x000000ff, 0, 0x00000002]);
    expect(answer("salsa-arx-line")).toBe(hex8(steps[0].result));
  });
  it("salsa-blocks and salsa12-doublerounds", () => {
    expect(answer("salsa-blocks")).toBe(Math.ceil(200 / 64));
    expect(salsa20Keystream(range(1, 16), range(1, 8), 200)).toHaveLength(200);
    expect(answer("salsa12-doublerounds")).toBe(12 / 2);
  });
});
