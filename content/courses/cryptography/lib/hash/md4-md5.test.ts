import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { md4Hex, md4Run, MD4_ORDER, MD4_SHIFTS } from "./md4";
import { md5, md5Blocks, md5Hex, md5Index, md5Run, MD5_K, MD5_SHIFTS } from "./md5";
import { hex32, lengthField, MD_PAD, mdPad, paddingPlan, toHex, utf8 } from "./words";

const FOX = "The quick brown fox jumps over the lazy dog";
const FOG = "The quick brown fox jumps over the lazy cog";
const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

describe("MD4 (slide 58; RFC 1320 test suite)", () => {
  it.each([
    ["", "31d6cfe0d16ae931b73c59d7e0c089c0"], // S 58
    ["abc", "a448017aaf21d8525fc10ae87aa6729d"], // S 58
    ["a", "bde52cb31de33e46245e05fbdbd6fb24"],
    ["message digest", "d9130a8164549fe818874806e1c7014b"],
    ["abcdefghijklmnopqrstuvwxyz", "d79e1c308aa5bbcdeea8ed63df412da9"],
    [ALNUM, "043f8582f241db351ce627e153e7f0e4"],
    ["12345678901234567890123456789012345678901234567890123456789012345678901234567890", "e33b4ddc9c38f2199c3e7b164fcc0536"],
  ])("MD4(%j)", (m, h) => {
    expect(md4Hex(utf8(m))).toBe(h);
  });

  it("has 48 steps: each word once per round, rotations repeat every four steps", () => {
    const { first } = md4Run(utf8("abc"));
    expect(first).toHaveLength(48);
    for (const order of MD4_ORDER) expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(first[16].s).toBe(MD4_SHIFTS[1][0]);
    expect(first[47].round).toBe(3);
  });

  it("a MD4 step is (A,B,C,D) ← (D,T,B,C)", () => {
    const { first } = md4Run(utf8(FOX));
    for (const st of first) expect(st.after).toEqual([st.before[3], st.rotated, st.before[1], st.before[2]]);
  });
});

describe("MD5 (slides 74–75; RFC 1321 test suite; node:crypto)", () => {
  it.each([
    ["", "d41d8cd98f00b204e9800998ecf8427e"], // S 74
    ["abc", "900150983cd24fb0d6963f7d28e17f72"], // S 74
    [FOX, "9e107d9d372bb6826bd81d3542a419d6"], // S 75
    [FOG, "1055d3e698d289f2af8663725127bd4b"], // S 75
    ["a", "0cc175b9c0f1b6a831c399e269772661"],
    ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"],
    [ALNUM, "d174ab98d277d9f5a5611c2c9f419d9f"],
  ])("MD5(%j)", (m, h) => {
    expect(md5Hex(utf8(m))).toBe(h);
  });

  it("matches node:crypto on random inputs of every length around the block edges", () => {
    for (const n of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 500]) {
      const m = new Uint8Array(randomBytes(n));
      expect(toHex(md5(m))).toBe(createHash("md5").update(m).digest("hex"));
    }
  });

  it("generates K[j] = floor(2^32 |sin(j+1)|): the first and last constants", () => {
    expect(MD5_K).toHaveLength(64);
    expect(hex32(MD5_K[0])).toBe("d76aa478");
    expect(hex32(MD5_K[1])).toBe("e8c7b756");
    expect(hex32(MD5_K[63])).toBe("eb86d391");
  });

  it("indexes the words as on slide 67", () => {
    expect([0, 15, 16, 17, 31, 32, 47, 48, 49, 63].map(md5Index)).toEqual([0, 15, 1, 6, 12, 5, 2, 0, 7, 9]);
    for (let r = 0; r < 4; r++) {
      expect(new Set(Array.from({ length: 16 }, (_, i) => md5Index(16 * r + i))).size).toBe(16);
    }
    expect(MD5_SHIFTS[3]).toEqual([6, 10, 15, 21]);
  });

  it("a MD5 step is (A,B,C,D) ← (D, B+T, B, C): the register B is added", () => {
    const { first } = md5Run(utf8("hash"));
    expect(first).toHaveLength(64);
    for (const st of first) {
      expect(st.after[0]).toBe(st.before[3]);
      expect(st.after[1]).toBe((st.before[1] + st.rotated) >>> 0);
      expect(st.after[2]).toBe(st.before[1]);
      expect(st.after[3]).toBe(st.before[2]);
    }
  });
});

describe("slide error: T-ro p. 125 writes the MD5 length big-endian", () => {
  const msg = new Uint8Array(67).fill(0x61); // 67 bytes, ℓ = 536 = 0x218 (S 157–159)

  it("pads 67 bytes to two blocks with k = 423 (S 158)", () => {
    const p = paddingPlan(536, MD_PAD);
    expect(p.k).toBe(423);
    expect(p.blocks).toBe(2);
    expect(mdPad(msg, MD_PAD)).toHaveLength(128);
  });

  it("MD5 stores the length as 18 02 00 00 00 00 00 00 (S 159)", () => {
    expect(toHex(mdPad(msg, MD_PAD).slice(120))).toBe("1802000000000000");
  });

  it("the big-endian field (…0218) gives a wrong digest", () => {
    const good = mdPad(msg, MD_PAD);
    const bad = good.slice();
    bad.set(lengthField(536n, { ...MD_PAD, endian: "be" }), 120);
    expect(toHex(bad.slice(120))).toBe("0000000000000218");
    expect(toHex(md5Blocks(good).digest)).toBe(createHash("md5").update(msg).digest("hex"));
    expect(toHex(md5Blocks(bad).digest)).not.toBe(createHash("md5").update(msg).digest("hex"));
  });
});
