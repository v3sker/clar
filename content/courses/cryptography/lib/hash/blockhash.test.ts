import { createCipheriv, createDecipheriv } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hexToBits } from "../block/bits";
import { desCipher } from "../block/modes";
import {
  AES_IV,
  blockHash,
  compress,
  daviesMeyerFixedPoint,
  hirose,
  hiroseStep,
  HIROSE_C,
  invertPlainEncryption,
  mdc2,
  mdc2Step,
  mdc4,
  mdcKey,
  MDC_IV,
  MDC_IV_TILDE,
} from "./blockhash";

const up = (b: Buffer) => b.toString("hex").toUpperCase();
const xor = (...hs: string[]) => up(hs.map((h) => Buffer.from(h, "hex")).reduce((a, b) => Buffer.from(a.map((x, i) => x ^ b[i]))));
/** AES in ECB on one block, straight from OpenSSL, for any key length. */
function nodeAes(keyHex: string, blockHex: string): string {
  const c = createCipheriv(keyHex.length === 32 ? "aes-128-ecb" : "aes-256-ecb", Buffer.from(keyHex, "hex"), null);
  c.setAutoPadding(false);
  return up(Buffer.concat([c.update(Buffer.from(blockHex, "hex")), c.final()]));
}
function nodeAesInv(keyHex: string, blockHex: string): string {
  const c = createDecipheriv("aes-128-ecb", Buffer.from(keyHex, "hex"), null);
  c.setAutoPadding(false);
  return up(Buffer.concat([c.update(Buffer.from(blockHex, "hex")), c.final()]));
}

const X1 = "6BC1BEE22E409F96E93D7E117393172A"; // NIST SP 800-38A plaintext blocks, used as messages
const X2 = "AE2D8A571E03AC9C9EB76FAC45AF8E51";
const K = "2B7E151628AED2A6ABF7158809CF4F3C";

describe("single-length schemes over AES-128, checked against OpenSSL", () => {
  it("Davies–Meyer: E_x(H) ⊕ H", () => {
    expect(compress("dm", AES_IV, X1).out).toBe(xor(nodeAes(X1, AES_IV), AES_IV));
  });
  it("Matyas–Meyer–Oseas: E_H(x) ⊕ x", () => {
    expect(compress("mmo", K, X1).out).toBe(xor(nodeAes(K, X1), X1));
  });
  it("Miyaguchi–Preneel: E_H(x) ⊕ x ⊕ H", () => {
    expect(compress("mp", K, X1).out).toBe(xor(nodeAes(K, X1), X1, K));
  });
  it("MP differs from MMO exactly by H_{i−1}", () => {
    expect(xor(compress("mp", K, X1).out, compress("mmo", K, X1).out)).toBe(K);
  });
  it("chains the blocks and returns every step", () => {
    const r = blockHash("mp", [X1, X2]);
    expect(r.steps[1].prev).toBe(r.steps[0].out);
    expect(r.digest).toBe(compress("mp", compress("mp", AES_IV, X1).out, X2).out);
  });
});

describe("why the feedforward matters", () => {
  it("plain E_x(H) is invertible when x is known; Davies–Meyer's XOR is what blocks that", () => {
    const enc = nodeAes(X1, AES_IV);
    expect(invertPlainEncryption(X1, enc)).toBe(AES_IV);
    expect(nodeAesInv(X1, enc)).toBe(AES_IV);
    expect(invertPlainEncryption(X1, compress("dm", AES_IV, X1).out)).not.toBe(AES_IV);
  });
  it("Davies–Meyer fixed point: H = D_x(0) gives f(H, x) = H", () => {
    const h = daviesMeyerFixedPoint(X1);
    expect(h).toBe(nodeAesInv(X1, "0".repeat(32)));
    expect(compress("dm", h, X1).out).toBe(h);
  });
});

describe("MDC-2 and MDC-4 (HAC 9.46–9.47, DES)", () => {
  const des = (k: string, b: string) => Buffer.from(desCipher(k).encrypt(hexToBits(b)).match(/.{8}/g)!.map((x) => parseInt(x, 2))).toString("hex").toUpperCase();
  it("g and g̃ set bits 2 and 3 to 10 and 01", () => {
    expect(hexToBits(mdcKey(MDC_IV, false)).slice(0, 4)).toBe("0101"); // 0x52 = 0101 0010: bits 2–3 are already 10
    expect(hexToBits(mdcKey(MDC_IV, true)).slice(0, 4)).toBe("0011"); // bits 2–3 become 01
    expect(hexToBits(mdcKey(MDC_IV, false)).slice(3)).toBe(hexToBits(MDC_IV).slice(3));
    expect(mdcKey(MDC_IV, false)).not.toBe(mdcKey(MDC_IV_TILDE, true)); // g(IV) ≠ g̃(ĨV), HAC
  });
  it("one step: two MMO steps, then the halves are crossed", () => {
    const x = "0123456789ABCDEF";
    const C = xor(des(mdcKey(MDC_IV, false), x), x);
    const Ct = xor(des(mdcKey(MDC_IV_TILDE, true), x), x);
    const s = mdc2Step(MDC_IV, MDC_IV_TILDE, x);
    expect(s.C).toBe(C);
    expect(s.outH).toBe(C.slice(0, 8) + Ct.slice(8));
    expect(s.outHt).toBe(Ct.slice(0, 8) + C.slice(8));
  });
  it("hashes to 128 bits and depends on every block", () => {
    const a = mdc2(["0123456789ABCDEF", "FEDCBA9876543210"]).digest;
    const b = mdc2(["0123456789ABCDEF", "FEDCBA9876543211"]).digest;
    expect(a).toHaveLength(32);
    expect(a).not.toBe(b);
    expect(mdc4(["0123456789ABCDEF", "FEDCBA9876543210"]).digest).toHaveLength(32);
  });
  it("MDC-4's first half-step is MDC-2's step", () => {
    const blocks = ["0123456789ABCDEF", "FEDCBA9876543210"];
    expect(mdc4(blocks).steps[0].first).toEqual(mdc2Step(MDC_IV, MDC_IV_TILDE, blocks[0]));
  });
});

describe("Hirose (AES-256, FSE 2006)", () => {
  const G = "00112233445566778899AABBCCDDEEFF";
  const H = AES_IV;
  it("both halves use the key H ‖ x and the inputs G and G ⊕ c, checked against OpenSSL", () => {
    const s = hiroseStep(G, H, X1);
    const key = H + X1;
    const gc = xor(G, HIROSE_C);
    expect(s.key).toBe(key);
    expect(s.outG).toBe(xor(nodeAes(key, G), G));
    expect(s.outH).toBe(xor(nodeAes(key, gc), gc));
  });
  it("outputs 256 bits and chains", () => {
    const r = hirose([X1, X2]);
    expect(r.digest).toHaveLength(64);
    expect(r.steps[1].G + r.steps[1].H).toBe(r.steps[0].outG + r.steps[0].outH);
  });
});
