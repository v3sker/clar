import { describe, expect, it } from "vitest";
import {
  add32,
  add64,
  blockWords32,
  fromHex,
  hamming,
  hex32,
  hex64,
  lengthField,
  MD_PAD,
  mdPad,
  not32,
  paddingPlan,
  rotl32,
  rotr32,
  rotr64,
  SHA_PAD_1024,
  SHA_PAD_512,
  shr32,
  toHex,
  utf8,
  wordsToBytes32,
} from "./words";

describe("32-bit and 64-bit words", () => {
  it("adds modulo 2^32 and 2^64", () => {
    expect(add32(0xffffffff, 1)).toBe(0);
    expect(add32(0x67452301, 0xefcdab89, 0x98badcfe)).toBe((0x67452301 + 0xefcdab89 + 0x98badcfe) % 2 ** 32);
    expect(add64(0xffffffffffffffffn, 2n)).toBe(1n);
  });

  it("rotates and shifts without losing or inventing bits", () => {
    expect(hex32(rotl32(0x80000001, 1))).toBe("00000003");
    expect(hex32(rotr32(0x00000003, 1))).toBe("80000001");
    expect(rotl32(0x12345678, 0)).toBe(0x12345678);
    expect(hex32(shr32(0x80000001, 1))).toBe("40000000");
    expect(hex32(not32(0x0f0f0f0f))).toBe("f0f0f0f0");
    expect(hex64(rotr64(1n, 1))).toBe("8000000000000000");
  });
});

describe("byte order (Problema 10: ABCD; Laboratorul 5, pp. 9 and 13: abc)", () => {
  it("ABCD gives X0 = 0x44434241 in MD5 and W0 = 0x41424344 in SHA-1", () => {
    const md5 = mdPad(utf8("ABCD"), MD_PAD);
    const sha = mdPad(utf8("ABCD"), SHA_PAD_512);
    expect(toHex(md5.slice(0, 8))).toBe("4142434480000000");
    expect(toHex(md5.slice(56))).toBe("2000000000000000");
    expect(toHex(sha.slice(56))).toBe("0000000000000020");
    expect(hex32(blockWords32(md5, 0, "le")[0])).toBe("44434241");
    expect(hex32(blockWords32(sha, 0, "be")[0])).toBe("41424344");
  });

  it("abc gives X[0] = 0x80636261 in MD5, W0 = 0x61626380 and W15 = 0x18 in SHA-256", () => {
    expect(hex32(blockWords32(mdPad(utf8("abc"), MD_PAD), 0, "le")[0])).toBe("80636261");
    const w = blockWords32(mdPad(utf8("abc"), SHA_PAD_512), 0, "be");
    expect(hex32(w[0])).toBe("61626380");
    expect(hex32(w[15])).toBe("00000018");
  });

  it("writes words back in either order", () => {
    expect(toHex(wordsToBytes32([0x67452301], "le"))).toBe("01234567");
    expect(toHex(wordsToBytes32([0x67452301], "be"))).toBe("67452301");
  });
});

describe("padding plans from the professor's materials", () => {
  it("abc: k = 423 for SHA-256 and 871 for SHA-512, one block (slides 34 and 111, Problema 1)", () => {
    expect(paddingPlan(24, SHA_PAD_512)).toEqual({ bitLength: 24, k: 423, totalBits: 512, blocks: 1 });
    expect(paddingPlan(24, SHA_PAD_1024)).toEqual({ bitLength: 24, k: 871, totalBits: 1024, blocks: 1 });
  });

  it("67 bytes: k = 423, 1024 bits, length field 18 02 00… / …02 18 (slides 157–159, Problema 2, lab p. 7)", () => {
    expect(paddingPlan(536, MD_PAD)).toEqual({ bitLength: 536, k: 423, totalBits: 1024, blocks: 2 });
    expect(toHex(lengthField(536n, MD_PAD))).toBe("1802000000000000");
    expect(toHex(lengthField(536n, SHA_PAD_512))).toBe("0000000000000218");
    const padded = mdPad(new Uint8Array(67), MD_PAD);
    expect(padded.length).toBe(128);
    expect(padded[67]).toBe(0x80);
    expect(padded.slice(68, 120).every((b) => b === 0)).toBe(true); // 52 zero bytes
  });

  it("MD4, 63 bytes: k = 455 and the length 504 = F8 01 00… (slide 52)", () => {
    expect(paddingPlan(504, MD_PAD)).toMatchObject({ k: 455, blocks: 2 });
    expect(toHex(lengthField(504n, MD_PAD))).toBe("f801000000000000");
  });

  it("the edge cases of Problema 9 and the lab table (p. 7)", () => {
    const rows = [55, 56, 63, 64, 67].map((n) => {
      const { k, blocks } = paddingPlan(8 * n, SHA_PAD_512);
      return [n, 8 * n, k, blocks];
    });
    expect(rows).toEqual([
      [55, 440, 7, 1],
      [56, 448, 511, 2],
      [63, 504, 455, 2],
      [64, 512, 447, 2],
      [67, 536, 423, 2],
    ]);
    expect(toHex(lengthField(448n, SHA_PAD_512))).toBe("00000000000001c0");
  });

  it("the general formula of Problema 1: k = (447 − ℓ) mod 512", () => {
    for (let l = 0; l < 2048; l += 8) expect(paddingPlan(l, SHA_PAD_512).k).toBe((((447 - l) % 512) + 512) % 512);
  });
});

describe("Hamming distance (Problema 7)", () => {
  it("A53C and B6D0 differ in 8 of 16 bits", () => {
    expect(hamming(fromHex("a53c"), fromHex("b6d0"))).toBe(8);
  });
});
