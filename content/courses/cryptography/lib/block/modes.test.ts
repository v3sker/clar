import { describe, expect, it } from "vitest";
import { hexToBits } from "./bits";
import { decryptBlock, encryptBlock } from "./des";
import {
  aesCipher,
  blockDiffs,
  cbcDecrypt,
  cbcEncrypt,
  cfb,
  ctr,
  desCipher,
  ecb,
  encryptBytes,
  flipBit,
  fromHex,
  hex,
  increment,
  ofb,
  ofbKeystream,
  padlockBitmap,
  PICTURE,
  repeatedBlocks,
  toyCipher,
  type BlockCipher,
} from "./modes";
import { desxDecrypt, desxEncrypt, desxKeyBits, desxTrace, tripleDecrypt, tripleEncrypt, tripleKeyBits, tripleTrace } from "./triple";

const lower = (blocks: string[]) => blocks.map((b) => hex(b).toLowerCase());
const one = (h: string) => hexToBits(h);

/* ---------- NIST SP 800-38A, Appendix F, AES-128 ---------- */

const KEY = "2b7e151628aed2a6abf7158809cf4f3c";
const IV = one("000102030405060708090a0b0c0d0e0f");
const PT = fromHex(
  "6bc1bee22e409f96e93d7e117393172a ae2d8a571e03ac9c9eb76fac45af8e51 30c81c46a35ce411e5fbc1191a0a52ef f69f2445df4f9b17ad2b417be66c3710".replace(/ /g, ""),
  128,
);
const aes = aesCipher(KEY);

describe("NIST SP 800-38A vectors (AES-128)", () => {
  it("F.1.1 / F.1.2 ECB", () => {
    const c = ecb(aes, PT).out;
    expect(lower(c)).toEqual(["3ad77bb40d7a3660a89ecaf32466ef97", "f5d3d58503b9699de785895a96fdbaaf", "43b1cd7f598ece23881b00e3ed030688", "7b0c785e27e8ad3f8223207104725dd4"]);
    expect(ecb(aes, c, { decrypt: true }).out).toEqual(PT);
  });

  it("F.2.1 / F.2.2 CBC, with the input blocks x_i ⊕ c_{i−1}", () => {
    const enc = cbcEncrypt(aes, IV, PT);
    expect(lower(enc.steps.map((s) => s.input))).toEqual(["6bc0bce12a459991e134741a7f9e1925", "d86421fb9f1a1eda505ee1375746972c", "604ed7ddf32efdff7020d0238b7c2a5d", "8521f2fd3c8eef2cdc3da7e5c44ea206"]);
    expect(lower(enc.out)).toEqual(["7649abac8119b246cee98e9b12e9197d", "5086cb9b507219ee95db113a917678b2", "73bed6b8e3c1743b7116e69e22229516", "3ff1caa1681fac09120eca307586e1a7"]);
    expect(cbcDecrypt(aes, IV, enc.out).out).toEqual(PT);
  });

  it("F.3.13 / F.3.14 CFB128", () => {
    const enc = cfb(aes, IV, PT, 128);
    expect(lower(enc.out)).toEqual(["3b3fd92eb72dad20333449f8e83cfb4a", "c8a64537a0b3a93fcde3cdad9f1ce58b", "26751f67a3cbb140b1808cf187a4f4df", "c04b05357c5d1c0eeac4c66f9ff7f2e6"]);
    expect(lower(enc.steps.map((s) => s.O)).slice(0, 2)).toEqual(["50fe67cc996d32b6da0937e99bafec60", "668bcf60beb005a35354a201dab36bda"]);
    expect(cfb(aes, IV, enc.out, 128, { decrypt: true }).out).toEqual(PT);
  });

  it("F.3.7 CFB8, first five segments: the register shifts in one ciphertext byte at a time", () => {
    const segs = fromHex("6bc1bee22e", 8);
    const enc = cfb(aes, IV, segs, 8);
    expect(lower(enc.out)).toEqual(["3b", "79", "42", "4c", "9c"]);
    expect(lower(enc.steps.map((s) => s.I))).toEqual([
      "000102030405060708090a0b0c0d0e0f",
      "0102030405060708090a0b0c0d0e0f3b",
      "02030405060708090a0b0c0d0e0f3b79",
      "030405060708090a0b0c0d0e0f3b7942",
      "0405060708090a0b0c0d0e0f3b79424c",
    ]);
    expect(cfb(aes, IV, enc.out, 8, { decrypt: true }).out).toEqual(segs);
  });

  it("F.4.1 / F.4.2 OFB, and the keystream O_i does not depend on the plaintext", () => {
    const enc = ofb(aes, IV, PT);
    expect(lower(enc.out)).toEqual(["3b3fd92eb72dad20333449f8e83cfb4a", "7789508d16918f03f53c52dac54ed825", "9740051e9c5fecf64344f7a82260edcc", "304c6528f659c77866a510d9c1d6ae5e"]);
    expect(lower(ofbKeystream(aes, IV, 4))).toEqual(["50fe67cc996d32b6da0937e99bafec60", "d9a4dada0892239f6b8b3d7680e15674", "a78819583f0308e7a6bf36b1386abf23", "c6d3416d29165c6fcb8e51a227ba994e"]);
    expect(ofb(aes, IV, enc.out, { decrypt: true }).out).toEqual(PT);
  });

  it("F.5.1 / F.5.2 CTR, with the counter blocks", () => {
    const T1 = one("f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff");
    const enc = ctr(aes, T1, PT);
    expect(lower(enc.steps.map((s) => s.I))).toEqual(["f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff", "f0f1f2f3f4f5f6f7f8f9fafbfcfdff00", "f0f1f2f3f4f5f6f7f8f9fafbfcfdff01", "f0f1f2f3f4f5f6f7f8f9fafbfcfdff02"]);
    expect(lower(enc.out)).toEqual(["874d6191b620e3261bef6864990db6ce", "9806f66b7970fdff8617187bb9fffdff", "5ae4df3edbd5d35e5b4f09020db03eab", "1e031dda2fbe03d1792170a0f3009cee"]);
    expect(ctr(aes, T1, enc.out, { decrypt: true }).out).toEqual(PT);
  });

  it("the CFB128 and OFB first blocks coincide: both are x₁ ⊕ E_K(IV)", () => {
    expect(cfb(aes, IV, PT, 128).out[0]).toBe(ofb(aes, IV, PT).out[0]);
  });
});

/* ---------- round trips with DES and the toy cipher ---------- */

const ciphers: BlockCipher[] = [desCipher("AABB09182736CCDD"), toyCipher(0x5a)];

describe.each(ciphers)("round trips with $name", (c) => {
  const blocks = Array.from({ length: 5 }, (_, i) => one(((0x3c + 37 * i) & 0xff).toString(16).padStart(2, "0").repeat(c.n / 8)));
  const iv = one("c4".repeat(c.n / 8));
  it("ECB, CBC", () => {
    expect(ecb(c, ecb(c, blocks).out, { decrypt: true }).out).toEqual(blocks);
    expect(cbcDecrypt(c, iv, cbcEncrypt(c, iv, blocks).out).out).toEqual(blocks);
  });
  it("CFB for every segment size that divides the message", () => {
    const msg = blocks.join("");
    for (const s of [1, 4, c.n / 2, c.n]) {
      const segs = msg.match(new RegExp(`.{${s}}`, "g"))!;
      expect(cfb(c, iv, cfb(c, iv, segs, s).out, s, { decrypt: true }).out.join("")).toBe(msg);
    }
  });
  it("OFB and CTR, with a short last segment", () => {
    const segs = [...blocks, blocks[0].slice(0, 4)];
    expect(ofb(c, iv, ofb(c, iv, segs).out, { decrypt: true }).out).toEqual(segs);
    expect(ctr(c, iv, ctr(c, iv, segs).out, { decrypt: true }).out).toEqual(segs);
  });
});

/* ---------- the worked examples of the lessons (toy cipher, K = 5A, IV = C4) ---------- */

describe("toy cipher E_K(x) = (x ⊕ K) <<< 3", () => {
  const t = toyCipher(0x5a);
  const msg = fromHex("A73CA7", 8);
  const iv = one("C4");
  it("is a permutation of the 256 bytes and D_K inverts E_K", () => {
    const outs = new Set<string>();
    for (let x = 0; x < 256; x++) {
      const b = x.toString(2).padStart(8, "0");
      outs.add(t.encrypt(b));
      expect(t.decrypt(t.encrypt(b))).toBe(b);
    }
    expect(outs.size).toBe(256);
    expect(hex(t.encrypt(one("A7")))).toBe("EF"); // A7 ⊕ 5A = FD = 1111 1101 → 1110 1111
  });
  it("ECB: identical blocks give identical ciphertext blocks", () => {
    expect(ecb(t, msg).out.map(hex)).toEqual(["EF", "33", "EF"]);
  });
  it("CBC: the same message, no repeated block", () => {
    const enc = cbcEncrypt(t, iv, msg);
    expect(enc.steps.map((s) => hex(s.input))).toEqual(["63", "F5", "DA"]);
    expect(enc.out.map(hex)).toEqual(["C9", "7D", "04"]);
  });
  it("CFB with s = 4 (one hex digit per segment)", () => {
    const enc = cfb(t, iv, fromHex("A73CA7", 4), 4);
    expect(enc.steps.map((s) => hex(s.I))).toEqual(["C4", "45", "58", "82", "20", "07"]);
    expect(enc.steps.map((s) => hex(s.O))).toEqual(["F4", "F8", "10", "C6", "D3", "EA"]);
    expect(enc.out.map(hex).join("")).toBe("582079");
  });
  it("OFB and CTR", () => {
    const o = ofb(t, iv, msg);
    expect(o.steps.map((s) => hex(s.O))).toEqual(["F4", "75", "79"]);
    expect(o.out.map(hex)).toEqual(["53", "49", "DE"]);
    const k = ctr(t, iv, msg);
    expect(k.steps.map((s) => hex(s.I))).toEqual(["C4", "C5", "C6"]);
    expect(k.steps.map((s) => hex(s.O))).toEqual(["F4", "FC", "E4"]);
    expect(k.out.map(hex)).toEqual(["53", "C0", "43"]);
  });
  it("OFB with a reused (K, IV): c ⊕ c′ = x ⊕ x′ (slide 124)", () => {
    const other = fromHex("00FF10", 8);
    const a = ofb(t, iv, msg).out;
    const b = ofb(t, iv, other).out;
    const x = (u: string, v: string) => (parseInt(u, 2) ^ parseInt(v, 2)).toString(16).toUpperCase().padStart(2, "0");
    expect(a.map((ai, i) => x(ai, b[i]))).toEqual(msg.map((m, i) => x(m, other[i])));
    expect(a.map((ai, i) => x(ai, b[i]))).toEqual(["A7", "C3", "B7"]);
  });
});

describe("increment (SP 800-38A B.1)", () => {
  it("wraps modulo 2^n", () => {
    expect(hex(increment(one("FF")))).toBe("00");
    expect(hex(increment(one("0FFF")))).toBe("1000");
  });
});

/* ---------- transmission errors (AES-128, SP 800-38A data) ---------- */

describe("one flipped ciphertext bit", () => {
  it("CBC: x₁ is garbled, x₂ has the same single bit flipped, x₃ is intact", () => {
    const c = cbcEncrypt(aes, IV, PT).out;
    const bad = [flipBit(c[0], 5), ...c.slice(1)];
    const x = cbcDecrypt(aes, IV, bad).out;
    expect(blockDiffs(PT, x).slice(0, 3)).toEqual([64, 1, 0]);
    expect(hex(x[1]).toLowerCase()).toBe("aa2d8a571e03ac9c9eb76fac45af8e51");
  });
  it("CFB128: x₁ gets the single bit, x₂ is garbled, x₃ is intact", () => {
    const c = cfb(aes, IV, PT, 128).out;
    const x = cfb(aes, IV, [flipBit(c[0], 5), ...c.slice(1)], 128, { decrypt: true }).out;
    expect(blockDiffs(PT, x)).toEqual([1, 71, 0, 0]);
  });
  it("CFB8: the bad byte stays in the register for n/s = 16 more segments", () => {
    const segs = fromHex("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e51", 8);
    const c = cfb(aes, IV, segs, 8).out;
    const x = cfb(aes, IV, [c[0], flipBit(c[1], 0), ...c.slice(2)], 8, { decrypt: true }).out;
    const hit = blockDiffs(segs, x).map((d) => d > 0);
    expect(hit[0]).toBe(false);
    expect(blockDiffs(segs, x)[1]).toBe(1);
    expect(hit.lastIndexOf(true)).toBe(1 + 16);
  });
  it("OFB and CTR: only the flipped bit", () => {
    const o = ofb(aes, IV, PT).out;
    expect(blockDiffs(PT, ofb(aes, IV, [flipBit(o[0], 5), ...o.slice(1)], { decrypt: true }).out)).toEqual([1, 0, 0, 0]);
    const T1 = one("f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff");
    const k = ctr(aes, T1, PT).out;
    expect(blockDiffs(PT, ctr(aes, T1, [flipBit(k[0], 5), ...k.slice(1)], { decrypt: true }).out)).toEqual([1, 0, 0, 0]);
  });
  it("ECB: only the block that was hit, garbled", () => {
    const c = ecb(aes, PT).out;
    const d = blockDiffs(PT, ecb(aes, [flipBit(c[0], 5), ...c.slice(1)], { decrypt: true }).out);
    expect(d).toEqual([62, 0, 0, 0]);
  });
});

/* ---------- ECB vs CBC picture ---------- */

describe("padlock picture", () => {
  const des = desCipher("AABB09182736CCDD");
  const pic = padlockBitmap();
  it("has 64 × 48 one-byte pixels: 384 DES blocks", () => {
    expect(pic.length).toBe(PICTURE.width * PICTURE.height);
    expect(pic.length / 8).toBe(384);
  });
  it("ECB keeps every repeated block repeated, CBC (IV 0123456789ABCDEF) leaves none", () => {
    expect(repeatedBlocks(pic, 64)).toBe(357);
    expect(repeatedBlocks(encryptBytes(des, pic, "ecb"), 64)).toBe(357);
    expect(repeatedBlocks(encryptBytes(des, pic, "cbc", one("0123456789ABCDEF")), 64)).toBe(0);
  });
});

/* ---------- 3DES and DES-X ---------- */

const M = "123456ABCD132536";
const K1 = "AABB09182736CCDD";
const K2 = "22234512987ABB23";
const K3 = "133457799BBCDFF1";

describe("3DES (slides 94–97)", () => {
  it("DES-EDE3: stage 1 is the professor's DES example (Table 2.3.5), then D_K2, then E_K3", () => {
    const t = tripleTrace(M, [K1, K2, K3]);
    expect(t.stages.map((s) => `${s.op}${s.keyIndex}`)).toEqual(["E1", "D2", "E3"]);
    expect(t.stages.map((s) => s.output)).toEqual(["C0B7A8D05F3A829C", "3C80091678A48F4D", "A26D97354F3FDAA6"]);
    expect(t.stages[1].output).toBe(decryptBlock("C0B7A8D05F3A829C", K2));
  });

  it("solved problem 8a: M = D_K1(E_K2(D_K3(C)))", () => {
    const C = tripleEncrypt(M, [K1, K2, K3]);
    const d = tripleTrace(C, [K1, K2, K3], { decrypt: true });
    expect(d.stages.map((s) => `${s.op}${s.keyIndex}`)).toEqual(["D3", "E2", "D1"]);
    expect(d.output).toBe(M);
    expect(decryptBlock(encryptBlock(decryptBlock(C, K3), K2), K1)).toBe(M);
  });

  it("solved problem 8b: K1 = K2 gives C = E_K3(M); K1 = K2 = K3 gives single DES", () => {
    expect(tripleEncrypt(M, [K1, K1, K3])).toBe(encryptBlock(M, K3));
    expect(tripleEncrypt(M, [K1, K1, K1])).toBe(encryptBlock(M, K1));
    expect(tripleEncrypt(M, [K1, K1, K1])).toBe("C0B7A8D05F3A829C");
    expect(tripleDecrypt("C0B7A8D05F3A829C", [K1, K1, K1])).toBe(M);
  });

  it("DES-EDE2 is DES-EDE3 with K3 = K1; DES-EEE3 decrypts with D_K1(D_K2(D_K3(C)))", () => {
    expect(tripleEncrypt(M, [K1, K2])).toBe(tripleEncrypt(M, [K1, K2, K1]));
    const c = tripleEncrypt(M, [K1, K2, K3], "EEE");
    expect(c).toBe(encryptBlock(encryptBlock(encryptBlock(M, K1), K2), K3));
    expect(tripleDecrypt(c, [K1, K2, K3], "EEE")).toBe(M);
  });

  it("key lengths: 168, 112 and 56 bits (Material teoretic ru, p. 77)", () => {
    expect([tripleKeyBits(3), tripleKeyBits(2), tripleKeyBits(1)]).toEqual([168, 112, 56]);
  });
});

describe("DES-X (slide 98)", () => {
  const W1 = "0F1E2D3C4B5A6978";
  const W2 = "8796A5B4C3D2E1F0";
  it("K2 ⊕ DES_K(M ⊕ K1), and back", () => {
    const t = desxTrace(M, K1, W1, W2);
    expect([t.whitenedIn, t.desOut, t.output]).toEqual(["1D2A7B9786494C4E", "8CE464159F490A00", "0B72C1A15C9BEBF0"]);
    expect(t.desOut).toBe(encryptBlock("1D2A7B9786494C4E", K1));
    expect(desxDecrypt(t.output, K1, W1, W2)).toBe(M);
  });
  it("zero whitening keys give plain DES", () => {
    expect(desxEncrypt(M, K1, "0000000000000000", "0000000000000000")).toBe("C0B7A8D05F3A829C");
  });
  it("key material 56 + 64 + 64 = 184 bits", () => {
    expect(desxKeyBits()).toBe(184);
  });
});

/* ---------- numbers of the m4-quiz questions (3DES/DES-X/modes section) ---------- */

describe("m4-quiz values", () => {
  const b = (h: string) => hexToBits(h);
  it("cbc-toy-c1: K = 5A, IV = C4, x₁ = 3C → x₁ ⊕ IV = F8, c₁ = 15", () => {
    const st = cbcEncrypt(toyCipher(0x5a), b("C4"), [b("3C")]).steps[0];
    expect([hex(st.input), hex(st.c)]).toEqual(["F8", "15"]);
  });
  it("cfb-register: s = 4, I₁ = 9B, c₁ = 1110 → I₂ = BE", () => {
    const r = cfb(toyCipher(0x2b), b("9B"), ["0110", "0001"], 4);
    expect(r.steps[0].c).toBe("1110");
    expect(hex(r.steps[1].I)).toBe("BE");
  });
  it("ofb-reuse: c = B9 for x = 4D, c′ = 86 → x′ = 72", () => {
    const t = toyCipher(0x5a);
    expect(hex(ofb(t, b("C4"), [b("4D")]).out[0])).toBe("B9");
    expect(hex(ofb(t, b("C4"), [b("72")]).out[0])).toBe("86");
    expect((0xb9 ^ 0x86 ^ 0x4d).toString(16)).toBe("72");
  });
  it("ctr-counter: T₁ = 3FFE → T₃ = 4000", () => {
    expect(hex(increment(increment(b("3FFE"))))).toBe("4000");
  });
});
