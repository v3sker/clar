/**
 * Module 4a (lessons block-cipher-concept, sp-and-feistel, serpent-and-twofish)
 * against the slides (Criptografie_Tema_4_prezentare_2026, slides 4–33), the
 * professor's solved problems 1–4 (Cifruri_bloc_Probleme_rezolvari_variante_evaluare),
 * the values shown in the lessons, and the m4-quiz answer keys of this section.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { andF, feistelDecrypt, feistelEncrypt, fCollisions, hexHalf, orF, pht, phtInverse } from "./feistel";
import { blockCount, padOneZeros, padZeros, unpadOneZeros, zeroPadBytes } from "./padding";
import {
  PROBLEM3_ROUND,
  bitsToHex,
  collisions,
  hamming,
  hexToBits,
  invertPerm,
  invertSbox,
  isBijective,
  permute,
  spRound,
  spRoundInverse,
  spRounds,
  substitute,
  xorBits,
} from "./sp";

describe("padding (slides 6–7, problem 1)", () => {
  it("problem 1a: 13 bytes under DES and AES-128", () => {
    expect(blockCount(13, 8)).toBe(2);
    expect(zeroPadBytes(13, 8)).toBe(3);
    expect(blockCount(13, 16)).toBe(1);
    expect(zeroPadBytes(13, 16)).toBe(3);
    // block lengths in bytes, as in the lesson
    expect(64 / 8).toBe(8);
    expect(128 / 8).toBe(16);
  });

  it("problem 1b: zero padding makes 101 and 1010 the same block", () => {
    expect(padZeros("101", 8)).toBe("10100000");
    expect(padZeros("1010", 8)).toBe("10100000");
  });

  it("problem 1c: one bit 1 then zeros tells them apart and is undone", () => {
    expect(padOneZeros("101", 8)).toBe("10110000");
    expect(padOneZeros("1010", 8)).toBe("10101000");
    expect(unpadOneZeros("10110000")).toBe("101");
    expect(unpadOneZeros("10101000")).toBe("1010");
  });

  it("a full block gets a whole extra block; skipping it would collide with the empty message", () => {
    expect(padOneZeros("10011010", 8)).toBe("1001101010000000");
    expect(padOneZeros("", 8)).toBe("10000000");
    expect(unpadOneZeros(padOneZeros("10000000", 8))).toBe("10000000");
  });

  it("messages ending in zeros: zero padding cannot be undone", () => {
    expect(padZeros("11", 8)).toBe(padZeros("110", 8));
    expect(padZeros("11", 8)).toBe("11000000");
  });
});

describe("avalanche (slides 13–15, problem 2)", () => {
  it("problem 2a: the messages differ in one bit", () => {
    expect(xorBits("10110000", "10110001")).toBe("00000001");
    expect(hamming("10110000", "10110001")).toBe(1);
  });

  it("problem 2b: cipher A changes 4 bits (9A), cipher B one (01)", () => {
    const a = xorBits(hexToBits("A6"), hexToBits("3C"));
    expect(a).toBe("10011010");
    expect(bitsToHex(a)).toBe("9A");
    expect(hamming(hexToBits("A6"), hexToBits("3C"))).toBe(4);
    expect(bitsToHex(xorBits(hexToBits("A6"), hexToBits("A7")))).toBe("01");
    expect(hamming(hexToBits("A6"), hexToBits("A7"))).toBe(1);
    expect(hexToBits("A6")).toBe("10100110");
    expect(hexToBits("3C")).toBe("00111100");
    expect(hexToBits("A7")).toBe("10100111");
  });
});

describe("SP round (slides 17–22, problem 3)", () => {
  it("problem 3a: C = π(S(P ⊕ K)) = 001011", () => {
    expect(spRound("001101", "010011")).toEqual({ p: "001101", k: "010011", x: "011110", s: "011001", c: "001011" });
  });

  it("problem 3b: inverses and recovery", () => {
    expect(invertSbox(PROBLEM3_ROUND.sbox)).toEqual([2, 6, 5, 3, 7, 1, 0, 4]);
    expect(invertPerm(PROBLEM3_ROUND.perm)).toEqual([1, 3, 5, 2, 4, 6]);
    expect(spRoundInverse("001011", "010011")).toEqual({ c: "001011", k: "010011", s: "011001", x: "011110", p: "001101" });
  });

  it("the round is a bijection on all 64 blocks for a fixed key", () => {
    const all = Array.from({ length: 64 }, (_, v) => v.toString(2).padStart(6, "0"));
    const out = new Set(all.map((p) => spRound(p, "010011").c));
    expect(out.size).toBe(64);
    for (const p of all) expect(spRoundInverse(spRound(p, "101010").c, "101010").p).toBe(p);
  });

  it("problem 3c: a non-bijective S-box gives two messages one ciphertext", () => {
    const bad = [6, 5, 0, 3, 7, 2, 1, 1];
    expect(isBijective(bad)).toBe(false);
    expect(collisions(bad)).toEqual([[6, 7]]);
    expect(() => invertSbox(bad)).toThrow();
    const r = { ...PROBLEM3_ROUND, sbox: bad };
    const k = "000000";
    // groups 6 = 110 and 7 = 111 in the second position, first group fixed
    expect(spRound("000110", k, r).c).toBe(spRound("000111", k, r).c);
  });

  it("our demo (slide 22): a one-bit difference spreads to 2, then 4 of 6 bits", () => {
    const a = spRounds("001101", "010011", 2);
    const b = spRounds("001100", "010011", 2);
    expect(a).toEqual(["001101", "001011", "011110"]);
    expect(b).toEqual(["001100", "011010", "110011"]);
    expect(a.map((x, i) => hamming(x, b[i]))).toEqual([1, 2, 4]);
    // after round 1 the S-box output differs in bits 4 and 6; π moves bit 4 to position 2 (group 1)
    expect(xorBits(spRound("001101", "010011").s, spRound("001100", "010011").s)).toBe("000101");
    expect(xorBits(a[1], b[1])).toBe("010001");
  });

  it("helpers reject malformed input", () => {
    expect(() => xorBits("01", "011")).toThrow();
    expect(() => substitute("0101", PROBLEM3_ROUND.sbox, 3)).toThrow();
    expect(() => permute("010", [1, 1, 2])).toThrow();
  });
});

describe("Feistel network (slides 24–30, problem 4)", () => {
  const keys = [0xa, 0x5];

  it("problem 4a: states after two rounds and C = 7B", () => {
    const t = feistelEncrypt(9, 6, keys, andF);
    expect(t.rounds.map((r) => [r.f, r.l, r.r])).toEqual([
      [0x2, 0x6, 0xb],
      [0x1, 0xb, 0x7],
    ]);
    expect(t.out.map((v) => hexHalf(v)).join("")).toBe("7B");
  });

  it("problem 4b: decryption with the inverse relations gives 96", () => {
    const d = feistelDecrypt(7, 0xb, keys, andF);
    expect(d.rounds.map((r) => [r.i, r.f, r.l, r.r])).toEqual([
      [2, 0x1, 0x6, 0xb],
      [1, 0x2, 0x9, 0x6],
    ]);
    expect(d.out).toEqual([9, 6]);
  });

  it("slide 28: the same structure with reversed subkeys decrypts", () => {
    const [cl, cr] = feistelEncrypt(9, 6, keys, andF).out;
    expect(feistelEncrypt(cl, cr, [...keys].reverse(), andF).out).toEqual([9, 6]);
  });

  it("problem 4c: f(·, A) is not injective, yet every 8-bit block decrypts", () => {
    expect(andF(0, 0xa)).toBe(0);
    expect(andF(1, 0xa)).toBe(0);
    expect(fCollisions(andF, 0xa)[0]).toEqual([0, 1]);
    const seen = new Set<string>();
    for (let l = 0; l < 16; l++)
      for (let r = 0; r < 16; r++) {
        const [cl, cr] = feistelEncrypt(l, r, keys, andF).out;
        seen.add(`${cl},${cr}`);
        expect(feistelDecrypt(cl, cr, keys, andF).out).toEqual([l, r]);
        expect(feistelDecrypt(...(feistelEncrypt(l, r, [3, 0xc, 6], orF).out as [number, number]), [3, 0xc, 6], orF).out).toEqual([l, r]);
      }
    expect(seen.size).toBe(256);
  });

  it("lesson text: f(6, A) = 2, R₁ = 9 ⊕ 2 = B, f(B, 5) = 1, R₂ = 6 ⊕ 1 = 7; without the final swap it would read B7", () => {
    expect(andF(6, 0xa)).toBe(2);
    expect(9 ^ 2).toBe(0xb);
    expect(andF(0xb, 5)).toBe(1);
    expect(6 ^ 1).toBe(7);
    const last = feistelEncrypt(9, 6, keys, andF).rounds[1];
    expect(`${hexHalf(last.l)}${hexHalf(last.r)}`).toBe("B7");
  });
});

describe("Serpent and Twofish (designers' papers)", () => {
  it("Serpent: 32 S-box copies per round, each S-box in 4 rounds, 33 subkeys", () => {
    expect(128 / 4).toBe(32);
    expect(32 / 8).toBe(4);
    const uses = Array.from({ length: 8 }, (_, s) => Array.from({ length: 32 }, (_, i) => i % 8).filter((x) => x === s).length);
    expect(uses).toEqual([4, 4, 4, 4, 4, 4, 4, 4]);
  });

  it("Serpent pads short keys with one 1 then zeros to 256 bits", () => {
    expect(padOneZeros("1".repeat(128), 256)).toHaveLength(256);
    expect(padOneZeros("1".repeat(128), 256)).not.toBe(padOneZeros("1".repeat(127), 256));
  });

  it("Twofish PHT example: a = 3, b = 2³² − 1 → (2, 1), and back", () => {
    expect(pht(3, 0xffffffff)).toEqual([2, 1]);
    expect(phtInverse(2, 1)).toEqual([3, 0xffffffff]);
    for (const [a, b] of [[0, 0], [5, 2 ** 32 - 2], [0x12345678, 0x9abcdef0]]) expect(phtInverse(...pht(a, b))).toEqual([a, b]);
  });
});

describe("m4-quiz answer keys (concept / SP / Feistel / Serpent-Twofish section)", () => {
  // Questions moved to exercises.ro.yaml (m4-exercises) keep their ids; read both files.
  const load = (file: string) =>
    parse(readFileSync(fileURLToPath(new URL(`../../modules/04-block-ciphers/${file}`, import.meta.url)), "utf8")) as {
      questions: { id: string; answer: unknown; options?: string[] }[];
    };
  const quiz = { questions: [...load("quiz.ro.yaml").questions, ...load("exercises.ro.yaml").questions] };
  const q = (id: string) => {
    const x = quiz.questions.find((y) => y.id === id);
    if (!x) throw new Error(`no question ${id}`);
    return x;
  };
  const bits = (s: unknown) => String(s).replace(/\s+/g, "");

  it("block-pad-bytes", () => {
    expect(blockCount(21, 16)).toBe(2);
    expect(zeroPadBytes(21, 16)).toBe(q("block-pad-bytes").answer);
    expect(21 % 16).toBe(5);
    expect(zeroPadBytes(21, 8)).toBe(3);
  });

  it("block-pad-one-zeros", () => {
    expect(padOneZeros("110", 8)).toBe(bits(q("block-pad-one-zeros").answer));
    expect(padZeros("11", 8)).toBe("11000000");
    expect(padZeros("110", 8)).toBe("11000000");
  });

  it("block-avalanche-hamming", () => {
    expect(xorBits(hexToBits("5D"), hexToBits("E8"))).toBe("10110101");
    expect(hamming(hexToBits("5D"), hexToBits("E8"))).toBe(q("block-avalanche-hamming").answer);
    expect((0xe8 - 0x5d).toString(16).toUpperCase()).toBe("8B");
  });

  it("block-ideal-avalanche", () => {
    expect(128 / 2).toBe(q("block-ideal-avalanche").answer);
  });

  it("sp-round-ciphertext", () => {
    const t = spRound("110100", "011010");
    expect(t.x).toBe("101110");
    expect(t.s).toBe("010001");
    expect(t.c).toBe(q("sp-round-ciphertext").answer);
  });

  it("sp-sbox-bijective and feistel-why-invertible point at the right option", () => {
    const a = q("sp-sbox-bijective");
    expect(a.options![a.answer as number]).toMatch(/același criptotext/);
    const b = q("feistel-why-invertible");
    expect(b.options![b.answer as number]).toMatch(/deja cunoscută/);
  });

  it("feistel-ciphertext", () => {
    const t = feistelEncrypt(5, 0xc, [7, 3], andF);
    expect(t.rounds.map((r) => [r.f, r.l, r.r])).toEqual([
      [4, 0xc, 1],
      [1, 1, 0xd],
    ]);
    expect(t.out.map((v) => hexHalf(v)).join("")).toBe(q("feistel-ciphertext").answer);
  });

  it("serpent-sbox-rounds and finalists-structure", () => {
    expect(32 / 8).toBe(q("serpent-sbox-rounds").answer);
    const f = q("finalists-structure");
    expect(f.options![f.answer as number]).toBe("Serpent: rețea SP; Twofish: rețea Feistel.");
  });

  it("twofish-pht", () => {
    expect(pht(5, 2 ** 32 - 2)[1]).toBe(q("twofish-pht").answer);
  });
});
