import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256 as legacySha256 } from "../sha256";
import { sha0, sha1, sha1F, sha1K, sha1Schedule, sha1Trace } from "./sha1";
import { IV224, IV256, IV384, IV512, K256, K512, SHA2, iv512t, sha224, sha256, sha256Schedule, sha256Trace, ch32, maj32 } from "./sha2";
import { SHA_PAD_1024, SHA_PAD_512, hex32, hex64, paddingPlan, rotl32, toHex, utf8 } from "./words";

const h = (f: (m: Uint8Array) => Uint8Array, s: string) => toHex(f(utf8(s)));
const node = (alg: string, m: Uint8Array) => createHash(alg).update(m).digest("hex");
const FOX = "The quick brown fox jumps over the lazy dog";
const COG = "The quick brown fox jumps over the lazy cog";

describe("SHA-1", () => {
  it("known vectors", () => {
    expect(h(sha1, "abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(h(sha1, "")).toBe("da39a3ee5e6b4b0d3255bfef95601890afd80709");
    expect(h(sha1, FOX)).toBe("2fd4e1c67a2d28fced849ee1bb76e7391b93eb12");
    expect(h(sha1, COG)).toBe("de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3");
    expect(h(sha1, "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe("84983e441c3bd26ebaae4aa1f95129e5e54670f1");
  });
  it("agrees with node:crypto on random inputs", () => {
    for (let n = 0; n < 200; n += 7) {
      const m = randomBytes(n);
      expect(toHex(sha1(m))).toBe(node("sha1", m));
    }
  });
  it("constants and f_t", () => {
    expect(sha1K(0)).toBe(0x5a827999);
    expect(sha1K(79)).toBe(0xca62c1d6);
    expect(sha1F(0, 0xff00ff00, 0x0f0f0f0f, 0x12345678)).toBe(((0xff00ff00 & 0x0f0f0f0f) ^ (~0xff00ff00 & 0x12345678)) >>> 0);
  });
  it("schedule keeps the 16 words and rotates by 1", () => {
    const block = Array.from({ length: 16 }, (_, i) => (i * 0x01010101) >>> 0);
    const W = sha1Schedule(block);
    expect(W.length).toBe(80);
    const x = (block[13] ^ block[8] ^ block[2] ^ block[0]) >>> 0;
    expect(W[16]).toBe(((x << 1) | (x >>> 31)) >>> 0);
  });
  it("slide erratum (T-ro p. 72): the schedule without the rotation is SHA-0, not SHA-1", () => {
    const abc = utf8("abc");
    expect(toHex(sha0(abc))).toBe("0164b8a914cd2a5e74c4f7ff082c4d97f1edf880");
    expect(toHex(sha0(abc))).not.toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(toHex(sha1Trace(abc, false).digest)).toBe(toHex(sha0(abc)));
  });
});

describe("SHA-2 constants and IVs are generated from roots of primes", () => {
  it("K256 / K512", () => {
    expect([hex32(K256[0]), hex32(K256[1]), hex32(K256[63])]).toEqual(["428a2f98", "71374491", "c67178f2"]);
    expect([hex64(K512[0]), hex64(K512[1]), hex64(K512[79])]).toEqual(["428a2f98d728ae22", "7137449123ef65cd", "6c44198c4a475817"]);
  });
  it("IVs", () => {
    expect(IV256.map(hex32).join("")).toBe("6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19");
    expect(IV224.map(hex32).join("")).toBe("c1059ed8367cd5073070dd17f70e5939ffc00b316858151164f98fa7befa4fa4");
    expect(hex64(IV512[0])).toBe("6a09e667f3bcc908");
    expect(hex64(IV384[0])).toBe("cbbb9d5dc1059ed8");
  });
  it("SHA-512/t IVs (§5.3.6)", () => {
    expect(iv512t(256).map(hex64).join("")).toBe(
      "22312194fc2bf72c9f555fa3c84c64c22393b86b6f53b151963877195940eabd96283ee2a88effe3be5e1e25538639922b0199fc2c85b8aa0eb72ddc81c52ca2",
    );
    expect(hex64(iv512t(224)[0])).toBe("8c3d37c819544da2");
  });
});

describe("SHA-2 digests", () => {
  const vectors: Record<string, [string, string]> = {
    "SHA-224": ["abc", "23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7"],
    "SHA-256": ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
  };
  it("FIPS vectors for abc", () => {
    for (const [name, [m, d]] of Object.entries(vectors)) expect(h(SHA2[name as keyof typeof SHA2], m)).toBe(d);
    expect(h(SHA2["SHA-512"], "abc")).toBe(
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    );
    expect(h(SHA2["SHA-512/256"], "abc")).toBe("53048e2681941ef99b2e29b76b4c7dabe4c2d0c634fc6d46e0e2f13107e7af23");
    expect(h(SHA2["SHA-512/224"], "abc")).toBe("4634270f707b6a54daae7530460842e20e37ed265ceee9a43e8924aa");
  });
  it("dog / cog", () => {
    expect(h(sha256, FOX)).toBe("d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592");
    expect(h(sha256, COG)).not.toBe(h(sha256, FOX));
  });
  it("every variant agrees with node:crypto on random inputs", () => {
    const algs: Record<string, string> = {
      "SHA-224": "sha224",
      "SHA-256": "sha256",
      "SHA-384": "sha384",
      "SHA-512": "sha512",
      "SHA-512/224": "sha512-224",
      "SHA-512/256": "sha512-256",
    };
    for (const n of [0, 1, 55, 56, 63, 64, 111, 112, 119, 127, 128, 129, 300]) {
      const m = randomBytes(n);
      for (const [name, alg] of Object.entries(algs)) expect(toHex(SHA2[name as keyof typeof SHA2](m))).toBe(node(alg, m));
    }
  });
  it("agrees with the module-1 lib/sha256.ts", () => {
    for (const n of [0, 3, 55, 56, 64, 100, 1000]) {
      const m = randomBytes(n);
      expect(toHex(sha256(m))).toBe(toHex(legacySha256(m)));
    }
  });
  it("SHA-224 is not SHA-256 truncated (S 126)", () => {
    const m = utf8("abc");
    expect(toHex(sha224(m))).not.toBe(toHex(sha256(m).slice(0, 28)));
  });
});

describe("parameter table of the lesson", () => {
  it("digest sizes and block counts", () => {
    const m = utf8("x");
    const bits = (name: keyof typeof SHA2) => 8 * SHA2[name](m).length;
    expect(["SHA-224", "SHA-256", "SHA-384", "SHA-512", "SHA-512/224", "SHA-512/256"].map((n) => bits(n as keyof typeof SHA2))).toEqual([224, 256, 384, 512, 224, 256]);
    expect(sha256Trace(m).blocks[0].steps.length).toBe(64);
    expect(paddingPlan(800, SHA_PAD_1024).k).toBe(95); // quiz m6-quiz#sha512-padding-100
    expect(paddingPlan(800, SHA_PAD_512).k).toBe(159);
    expect(rotl32(0x80000001, 1)).toBe(3); // quiz m6-quiz#sha1-rotl1
    expect(ch32(0xf0, 0x3c, 0xa5) & 255).toBe(0x35); // quiz m6-quiz#sha2-ch-value
  });
});

describe("traces", () => {
  it("schedule extends 16 words to 64 and the last register state is the digest", () => {
    const tr = sha256Trace(utf8("clar"));
    expect(tr.blocks.length).toBe(1);
    expect(sha256Schedule(tr.blocks[0].words)).toEqual(tr.blocks[0].W);
    expect(tr.blocks[0].steps[63].after.map((x, i) => (x + tr.blocks[0].before[i]) >>> 0)).toEqual(tr.digestWords);
  });
  it("Ch picks y where x is 1 and z where x is 0; Maj is the bitwise majority", () => {
    expect(ch32(0xff00ff00, 0x12345678, 0x9abcdef0)).toBe(((0x12345678 & 0xff00ff00) | (0x9abcdef0 & 0x00ff00ff)) >>> 0);
    expect(maj32(0xf0, 0xcc, 0xaa)).toBe(0xe8);
  });
  it("SHA-1 trace ends in the digest", () => {
    const tr = sha1Trace(utf8("hash"));
    expect(toHex(tr.digest)).toBe(node("sha1", Buffer.from("hash")));
    expect(tr.blocks[0].steps.length).toBe(80);
  });
});
