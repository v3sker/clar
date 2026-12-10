/**
 * Module 3, lessons bits-and-xor, one-time-pad and keystream-generators:
 * the professor's worked examples (Tema 3 - 2026, Materialul teoretic -
 * Tema N3, problems 1–2), every value typed into those lessons and every
 * answer key in their section of m3-quiz, recomputed with ./bits and ./lfsr.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  asciiCodes,
  bitsToBytes,
  bytesToBits,
  bytesToHex,
  fromAscii,
  fromBits,
  groupBits,
  hamming,
  hexToBytes,
  textToBits,
  toBits,
  toHex,
  vernam,
  xorBits,
  xorBytes,
} from "./bits";
import { cell, lfsrClock, lfsrKeystream, lfsrPeriod, lfsrPeriods, lfsrRun, visiblePeriod } from "./lfsr";

const dir = (f: string) => fileURLToPath(new URL(`../../modules/03-stream-ciphers/${f}`, import.meta.url));
const read = (f: string) => readFileSync(dir(f), "utf8");
type Q = { id: string; type: string; answer: unknown; options?: string[]; tags?: string[] };
const quiz = parse(read("quiz.ro.yaml")) as { id: string; questions: Q[] };
const answer = (id: string) => {
  const q = quiz.questions.find((x) => x.id === id);
  if (!q) throw new Error(`no question ${id}`);
  return q.answer;
};
const norm = (s: unknown) => String(s).replace(/\s+/g, "").toUpperCase();

describe("bits: conversions", () => {
  it("ASCII table of slide 4", () => {
    expect(asciiCodes("Aa0 ")).toEqual([65, 97, 48, 32]);
    expect(["A", "a", "0", " "].map((c) => toBits(asciiCodes(c)[0]))).toEqual(["01000001", "01100001", "00110000", "00100000"]);
  });
  it("95 printable characters, codes 32–126 (slide 4)", () => {
    expect(126 - 32 + 1).toBe(95);
  });
  it("round trips and errors", () => {
    expect(fromAscii(asciiCodes("OK"))).toBe("OK");
    expect(fromBits("0100 1111")).toBe(0x4f);
    expect(hexToBytes("4f4B")).toEqual([0x4f, 0x4b]);
    expect(bitsToBytes(bytesToBits([0x4f, 0x4b]))).toEqual([0x4f, 0x4b]);
    expect(groupBits("01001111", 4)).toBe("0100 1111");
    expect(toHex(0x0a)).toBe("0A");
    expect(() => toBits(256)).toThrow();
    expect(() => asciiCodes("ș")).toThrow();
    expect(() => xorBits("01", "011")).toThrow();
    expect(() => hexToBytes("4")).toThrow();
  });
  it("XOR identities: x ⊕ x = 0, x ⊕ 0 = x, (m ⊕ z) ⊕ z = m for every pair of bytes", () => {
    for (let m = 0; m < 256; m++)
      for (let z = 0; z < 256; z++) {
        expect(vernam(vernam([m], [z]), [z])).toEqual([m]);
      }
    expect(xorBits("10110", "10110")).toBe("00000");
    expect(xorBits("10110", "00000")).toBe("10110");
  });
  it("XOR truth table of slide 7", () => {
    expect(["00", "01", "10", "11"].map((p) => xorBits(p[0], p[1]))).toEqual(["0", "1", "1", "0"]);
  });
});

describe("professor's worked examples", () => {
  it("Vernam byte of slide 9", () => {
    expect(xorBits("11001010", "01100111")).toBe("10101101");
    expect(xorBits("10101101", "01100111")).toBe("11001010");
    // positions (1-based) where the key has a 1: those bits of m flip
    expect([..."01100111"].flatMap((b, i) => (b === "1" ? [i + 1] : []))).toEqual([2, 3, 6, 7, 8]);
  });
  it("9-bit example of Materialul teoretic p. 13", () => {
    expect(xorBits("110010101", "101001110")).toBe("011011011");
  });
  it("problem 1: OK ⊕ (A5, 3C) = (EA, 77), and back", () => {
    const m = asciiCodes("OK");
    expect(bytesToHex(m)).toBe("4F 4B");
    expect(m).toEqual([79, 75]);
    expect(bytesToBits(m)).toBe("01001111 01001011");
    const c = vernam(m, hexToBytes("A5 3C"));
    expect(bytesToHex(c)).toBe("EA 77");
    expect(toBits(c[0])).toBe("11101010");
    expect(fromAscii(vernam(c, hexToBytes("A5 3C")))).toBe("OK");
    expect(c.length * 8).toBe(16);
  });
  it("problem 2: keystream reuse", () => {
    const c1 = "10110110", c2 = "01110010", m1 = "01000001";
    expect(xorBits(c1, c2)).toBe("11000100");
    const z = xorBits(c1, m1);
    expect(z).toBe("11110111");
    const m2 = xorBits(c2, z);
    expect(m2).toBe("10000101");
    expect(xorBits(m2, z)).toBe(c2);
    expect(xorBits(m1, m2)).toBe(xorBits(c1, c2));
  });
});

describe("lfsr", () => {
  it("one clock: output b0, feedback XOR of taps into b_{n−1}", () => {
    const s = lfsrClock("1001", [0, 1]);
    expect(s).toEqual({ before: "1001", out: 1, tapped: [1, 0], feedback: 1, after: "1100" });
    expect(cell("1000", 3)).toBe(1);
    expect(cell("1000", 0)).toBe(0);
  });
  it("the output satisfies s_{t+4} = s_t ⊕ s_{t+1} for feedback b0 ⊕ b1", () => {
    const z = lfsrKeystream("1001", [0, 1], 40);
    for (let t = 0; t + 4 < z.length; t++) expect(Number(z[t + 4])).toBe(Number(z[t]) ^ Number(z[t + 1]));
  });
  it("4 consecutive output bits are the state, read b0 first", () => {
    for (const st of lfsrRun("1001", [0, 1], 15)) {
      expect(lfsrKeystream(st.before, [0, 1], 4)).toBe([...st.before].reverse().join(""));
    }
  });
  it("all-zero state is a fixed point; maximum period 2^n − 1", () => {
    expect(lfsrClock("0000", [0, 1]).after).toBe("0000");
    expect([...lfsrPeriods(4, [0, 1])]).toEqual([[15, 15]]);
    expect(2 ** 4 - 1).toBe(15);
  });
});

describe("values written in the lessons", () => {
  const has = (f: string, ...values: string[]) => {
    const text = read(f).replace(/\s+/g, " ");
    for (const v of values) expect(text, `${f} should contain ${v}`).toContain(v);
  };
  it("bits-and-xor", () => {
    const f = "bits-and-xor.ro.mdx";
    has(f, "01001111 01001011", "| O | 79 | 4F | 0100 1111 |", "| K | 75 | 4B | 0100 1011 |");
    has(f, `"${toBits(0x4f)}"`, `"${toBits(0xa5)}"`, `"${toBits(0xea)}"`);
    has(f, "`4B` ⊕ `3C` = `77`", "`EA 77`");
    expect(toHex(0x4b ^ 0x3c)).toBe("77");
    expect(0x4f + 0xa5).toBe(244);
    expect(toHex(0x4f + 0xa5)).toBe("F4");
    has(f, "244 (`F4`)");
    expect(vernam([0x4f], [0x00])).toEqual([0x4f]);
    expect(vernam([0x4f], [0xff])).toEqual([0xb0]);
  });
  it("one-time-pad", () => {
    const f = "one-time-pad.ro.mdx";
    has(f, '"11001010"', '"01100111"', '"10101101"', "`110010101` ⊕ `101001110` = `011011011`");
    has(f, '"11000100"', '"11110111"', '"10000101"', "`10000101` ⊕ `11110111` = `01110010`");
    // Scene: ATAC and PACE under the same keystream (our numbers)
    const z = hexToBytes("3E 91 5C D7");
    const c1 = vernam(asciiCodes("ATAC"), z);
    const c2 = vernam(asciiCodes("PACE"), z);
    expect(bytesToHex(asciiCodes("ATAC"))).toBe("41 54 41 43");
    expect(bytesToHex(c1)).toBe("7F C5 1D 94");
    expect(bytesToHex(c2)).toBe("6E D0 1F 92");
    const x = xorBytes(c1, c2);
    expect(bytesToHex(x)).toBe("11 15 02 06");
    expect(fromAscii(xorBytes(x, asciiCodes("ATAC")))).toBe("PACE");
    has(f, "3E 91 5C D7", "41 54 41 43", "7F C5 1D 94", "6E D0 1F 92", "11 15 02 06");
  });
  it("keystream-generators", () => {
    const f = "keystream-generators.ro.mdx";
    const short = lfsrKeystream("0110", [0, 2], 14);
    expect(short).toBe("01101101101101");
    expect(visiblePeriod(short)).toBe(3);
    expect(lfsrPeriod("0110", [0, 2])).toBe(3);
    expect([...lfsrPeriods(4, [0, 2])].sort()).toEqual([[3, 3], [6, 12]]);
    has(f, ">01101101101101<");
    const full = lfsrKeystream("1001", [0, 1], 15);
    expect(full).toBe("100110101111000");
    expect(lfsrPeriod("1001", [0, 1])).toBe(15);
    has(f, ">100110101111000<", 'state="1001" taps={[0, 1]} count={15}');
    // one flipped ciphertext bit (bit 4) flips one plaintext bit
    const c = "10101101";
    const flipped = "10111101";
    expect(hamming(c, flipped)).toBe(1);
    const m = xorBits(flipped, "01100111");
    expect(m).toBe("11011010");
    expect(xorBits(m, "11001010")).toBe("00010000");
    has(f, '"10111101"', '"11011010"', '"11001010"');
  });
});

describe("m3-quiz answer keys (bits, OTP, generators)", () => {
  it("ascii-bits: Z = 90", () => {
    expect(asciiCodes("Z")).toEqual([90]);
    expect(norm(answer("ascii-bits"))).toBe(toBits(90));
  });
  it("vernam-hex: Hi ⊕ (5A, C3)", () => {
    expect(bytesToHex(asciiCodes("Hi"))).toBe("48 69");
    expect(norm(answer("vernam-hex"))).toBe(bytesToHex(vernam(asciiCodes("Hi"), [0x5a, 0xc3]), ""));
    expect(toHex(0x48 + 0x5a)).toBe("A2"); // the add-with-carry distractor in explain
  });
  it("reuse-xor and reuse-recover: D and N under Z = 10011010", () => {
    const z = "10011010";
    const m1 = textToBits("D", "");
    const m2 = textToBits("N", "");
    const c1 = xorBits(m1, z);
    const c2 = xorBits(m2, z);
    expect([c1, c2]).toEqual(["11011110", "11010100"]);
    expect(norm(answer("reuse-xor"))).toBe(xorBits(c1, c2));
    expect(xorBits(c1, m1)).toBe(z);
    expect(norm(answer("reuse-recover"))).toBe(m2);
    expect(m1).toBe("01000100");
  });
  it("lfsr-keystream: 0011, feedback b0 ⊕ b1", () => {
    expect(norm(answer("lfsr-keystream"))).toBe(lfsrKeystream("0011", [0, 1], 8));
    expect(lfsrRun("0011", [0, 1], 8).map((s) => s.before)).toEqual(["0011", "0001", "1000", "0100", "0010", "1001", "1100", "0110"]);
  });
  it("lfsr-period: 0001, feedback b0 ⊕ b2", () => {
    expect(answer("lfsr-period")).toBe(lfsrPeriod("0001", [0, 2]));
    expect(lfsrRun("0001", [0, 2], 6).map((s) => s.before)).toEqual(["0001", "1000", "0100", "1010", "0101", "0010"]);
  });
  it("our questions don't use the professor's unsolved variants", () => {
    const section = read("quiz.ro.yaml").split("# --- A5/1")[0];
    for (const v of ["B2", "6D", "F0, 0F", "7D", "D9", "35, 90", "11001010, c₂", "00110111", "9C", "E1", "A1, 5C", "10011100", "11001001"])
      expect(section, v).not.toContain(v);
  });
});
