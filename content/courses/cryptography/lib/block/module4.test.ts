/**
 * Module 4e (problems, exercises, quiz split, lab 3) against the professor's
 * solved problems 1–8 (Cifruri_bloc_Probleme_rezolvari_variante_evaluare,
 * "Rezolvare completă" only), the values shown on the problems page, and the
 * answer keys of the new m4-exercises questions (our own numbers). The
 * professor's variants V1–V4, slides 128–129 and the individual tasks are
 * unsolved practice and get no answer keys here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { bitsToHex, hexToBits, permute, rotl, xorBits as xor } from "./bits";
import { PC2, decryptBlock, encryptBlock, sboxLookup, subkeys } from "./des";
import { andF, fCollisions, feistelDecrypt, feistelEncrypt, hexHalf } from "./feistel";
import { cbcDecrypt, cbcEncrypt, cfb, ctr, desCipher, ecb, fromHex, hex, ofb, toyCipher } from "./modes";
import { blockCount, padOneZeros, padZeros, unpadOneZeros, zeroPadBytes } from "./padding";
import { PROBLEM3_ROUND, collisions, hamming, invertPerm, invertSbox, spRound, spRoundInverse } from "./sp";
import { tripleDecrypt, tripleEncrypt } from "./triple";

type Q = { id: string; type: string; answer: unknown; options?: string[]; tags?: string[] };
const load = (file: string) =>
  parse(readFileSync(fileURLToPath(new URL(`../../modules/04-block-ciphers/${file}`, import.meta.url)), "utf8")) as {
    id: string;
    draft?: boolean;
    questions: Q[];
  };
const quiz = load("quiz.ro.yaml");
const exercises = load("exercises.ro.yaml");
const all = [...quiz.questions, ...exercises.questions];
const q = (id: string) => {
  const x = exercises.questions.find((y) => y.id === id);
  if (!x) throw new Error(`no exercise ${id}`);
  return x;
};
const norm = (s: unknown) => String(s).replace(/\s+/g, "").toUpperCase();
const hexBits = (h: string, n: number) => hexToBits(h).slice(-n);
const S1_ROW3 = [15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13];

describe("quiz split", () => {
  it("m4-quiz has at most 25 questions and is published; m4-exercises at most 25", () => {
    expect(quiz.id).toBe("m4-quiz");
    expect(quiz.draft).toBeUndefined();
    expect(quiz.questions.length).toBeLessThanOrEqual(25);
    expect(exercises.id).toBe("m4-exercises");
    expect(exercises.questions.length).toBeLessThanOrEqual(25);
    expect(quiz.questions.some((x) => x.id === "des-rounds")).toBe(true);
  });

  it("question ids are unique across both files", () => {
    const ids = all.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every problem type of the evaluation set has at least two exam questions", () => {
    const types: Record<string, string[]> = {
      "1 padding": ["block-pad-bytes", "block-pad-one-zeros"],
      "2 avalanche": ["block-avalanche-hamming", "avalanche-average"],
      "3 SP round": ["sp-round-ciphertext", "sp-decrypt"],
      "4 Feistel": ["feistel-ciphertext", "feistel-decrypt"],
      "5 E + S-box": ["des-expansion-group", "des-sbox-lookup", "des-s1-output"],
      "6 rotations + PC-2": ["des-c-rotation", "des-k1-first-bits"],
      "7 weak keys": ["des-weak-involution", "des-potentially-weak"],
      "8 3DES EDE": ["tdes-decrypt-order", "tdes-equal-keys", "tdes-k1-equals-k2"],
    };
    for (const [, ids] of Object.entries(types)) {
      const exam = ids.filter((id) => all.find((x) => x.id === id)?.tags?.includes("exam"));
      expect(exam.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("solved problems 1–8 as shown on the problems page", () => {
  it("problem 1: 13 bytes → DES 2 blocks + 3 bytes, AES 1 block + 3 bytes; 101 and 1010 collide", () => {
    expect([blockCount(13, 8), zeroPadBytes(13, 8), blockCount(13, 16), zeroPadBytes(13, 16)]).toEqual([2, 3, 1, 3]);
    expect(padZeros("101", 8)).toBe("10100000");
    expect(padZeros("1010", 8)).toBe("10100000");
    expect([padOneZeros("101", 8), padOneZeros("1010", 8)]).toEqual(["10110000", "10101000"]);
    expect(unpadOneZeros("10101000")).toBe("1010");
    expect(padOneZeros("10101010", 8)).toBe("1010101010000000");
  });

  it("problem 2: one input bit; A: 9A, 4 bits (50 %); B: 01, 1 bit (12,5 %)", () => {
    expect(hamming("10110000", "10110001")).toBe(1);
    expect(bitsToHex(xor(hexToBits("A6"), hexToBits("3C")))).toBe("9A");
    expect(hamming(hexToBits("A6"), hexToBits("3C"))).toBe(4);
    expect(hamming(hexToBits("A6"), hexToBits("A7"))).toBe(1);
    expect([(4 / 8) * 100, (1 / 8) * 100]).toEqual([50, 12.5]);
  });

  it("problem 3: 011110 → S → 011001 → π → 001011, and back", () => {
    const t = spRound("001101", "010011");
    expect([t.x, t.s, t.c]).toEqual(["011110", "011001", "001011"]);
    expect(invertSbox(PROBLEM3_ROUND.sbox)).toEqual([2, 6, 5, 3, 7, 1, 0, 4]);
    expect(invertPerm(PROBLEM3_ROUND.perm)).toEqual([1, 3, 5, 2, 4, 6]);
    const b = spRoundInverse("001011", "010011");
    expect([b.s, b.x, b.p]).toEqual(["011001", "011110", "001101"]);
    expect(collisions(PROBLEM3_ROUND.sbox)).toEqual([]);
  });

  it("problem 4: f values 2, 1; C = 7B; back to 96; f(0, A) = f(1, A) = 0", () => {
    const e = feistelEncrypt(9, 6, [0xa, 5], andF);
    expect(e.rounds.map((r) => [r.f, r.l, r.r])).toEqual([
      [2, 6, 0xb],
      [1, 0xb, 7],
    ]);
    expect(e.out.map((v) => hexHalf(v)).join("")).toBe("7B");
    expect(feistelDecrypt(7, 0xb, [0xa, 5], andF).out.map((v) => hexHalf(v)).join("")).toBe("96");
    expect(andF(0, 0xa)).toBe(0);
    expect(andF(1, 0xa)).toBe(0);
    expect(fCollisions(andF, 0xa).length).toBeGreaterThan(0);
  });

  it("problem 5: 110110 ⊕ 101101 = 011011 → S1[1, 13] = 5; flipped → S1[0, 13] = 9; outputs differ in 2 bits", () => {
    expect(xor("110110", "101101")).toBe("011011");
    const a = sboxLookup(1, "011011");
    const b = sboxLookup(1, "011010");
    expect([a.row, a.col, a.output, b.row, b.col, b.output]).toEqual([1, 13, "0101", 0, 13, "1001"]);
    expect(hamming(a.output, b.output)).toBe(2);
  });

  it("problem 6: C1 = 8000002, D1 = 0000001, C2 = 0000005, D2 = 0000002; K1 starts 000010", () => {
    const C1 = rotl(hexToBits("4000001"), 1);
    const D1 = rotl(hexToBits("8000000"), 1);
    expect([bitsToHex(C1), bitsToHex(D1), bitsToHex(rotl(C1, 1)), bitsToHex(rotl(D1, 1))]).toEqual(["8000002", "0000001", "0000005", "0000002"]);
    expect(permute(C1 + D1, PC2).slice(0, 6)).toBe("000010");
    expect(PC2.slice(0, 6)).toEqual([14, 17, 11, 24, 1, 5]);
    // 6c: key bit 8 is a parity bit, dropped by PC-1.
    const k = hexToBits("133457799BBCDFF1");
    const flipped = k.slice(0, 7) + (k[7] === "0" ? "1" : "0") + k.slice(8);
    expect(subkeys(flipped)).toEqual(subkeys(k));
  });

  it("problem 7: weak key 0101010101010101 is an involution; 64 special keys give 2^-50", () => {
    const K = "0101010101010101";
    const M = "0123456789ABCDEF";
    expect(encryptBlock(encryptBlock(M, K), K)).toBe(M);
    expect(decryptBlock(M, K)).toBe(encryptBlock(M, K));
    // semi-weak pair 01FE01FE01FE01FE / FE01FE01FE01FE01: E_Kb(E_Ka(M)) = M.
    expect(encryptBlock(encryptBlock(M, "01FE01FE01FE01FE"), "FE01FE01FE01FE01")).toBe(M);
    expect((4 + 12 + 48) / 2 ** 56).toBe(2 ** -50);
  });

  it("problem 8: decryption D_K1(E_K2(D_K3(C))); K1 = K2 reduces to E_K3", () => {
    const keys = ["133457799BBCDFF1", "0E329232EA6D0D73", "0123456789ABCDEF"] as const;
    const M = "0123456789ABCDEF";
    const C = tripleEncrypt(M, keys);
    expect(C).toBe(encryptBlock(decryptBlock(encryptBlock(M, keys[0]), keys[1]), keys[2]));
    expect(tripleDecrypt(C, keys)).toBe(M);
    expect(decryptBlock(encryptBlock(decryptBlock(C, keys[2]), keys[1]), keys[0])).toBe(M);
    expect(tripleEncrypt(M, [keys[0], keys[0], keys[2]])).toBe(encryptBlock(M, keys[2]));
    expect(tripleEncrypt(M, [keys[0], keys[0], keys[0]])).toBe(encryptBlock(M, keys[0]));
  });
});

describe("m4-exercises answer keys (new questions, our own numbers)", () => {
  it("avalanche-average: 3C, 81, 7E have 4, 2, 6 ones → 4", () => {
    const d = ["3C", "81", "7E"].map((h) => hamming(hexToBits(h), "00000000"));
    expect(d).toEqual([4, 2, 6]);
    expect(d.reduce((a, b) => a + b) / d.length).toBe(q("avalanche-average").answer);
    // distractor: counting non-zero hex digits gives 2 each.
  });

  it("sp-decrypt: C = 110010, K = 100110 → P = 101001, and it encrypts back", () => {
    const b = spRoundInverse("110010", "100110");
    expect([b.s, b.x]).toEqual(["101100", "001111"]);
    expect(b.p).toBe(q("sp-decrypt").answer);
    expect(spRound(b.p, "100110").c).toBe("110010");
  });

  it("feistel-decrypt: C = 4E with K1 = 9, K2 = 6 → E2", () => {
    const d = feistelDecrypt(4, 0xe, [9, 6], andF);
    expect(d.rounds.map((r) => [r.f, r.l, r.r])).toEqual([
      [6, 2, 0xe],
      [0, 0xe, 2],
    ]);
    expect(d.out.map((v) => hexHalf(v)).join("")).toBe(q("feistel-decrypt").answer);
    expect(feistelEncrypt(0xe, 2, [9, 6], andF).out.map((v) => hexHalf(v)).join("")).toBe("4E");
  });

  it("des-s1-output: 011010 ⊕ 110011 = 101001 → S1[3, 4] = 4 = 0100; without the XOR, 1001", () => {
    const R = "11010" + "0".repeat(26) + "0";
    const g = permute(R, [32, 1, 2, 3, 4, 5]);
    expect(g).toBe("011010");
    const x = xor(g, "110011");
    expect(x).toBe("101001");
    const s = sboxLookup(1, x);
    expect([s.row, s.col, s.value]).toEqual([3, 4, S1_ROW3[4]]);
    expect(s.output).toBe(q("des-s1-output").answer);
    expect(sboxLookup(1, g).output).toBe("1001");
    expect(S1_ROW3).toEqual(Array.from({ length: 16 }, (_, c) => sboxLookup(1, "1" + c.toString(2).padStart(4, "0") + "1").value));
  });

  it("des-k1-first-bits: C0 = 4402008 → C1 = 8804010 → 100111; unrotated 000000", () => {
    const C0 = hexToBits("4402008");
    const C1 = rotl(C0, 1);
    expect(bitsToHex(C1)).toBe("8804010");
    const ones = (b: string) => [...b].flatMap((v, i) => (v === "1" ? [i + 1] : []));
    expect([ones(C0), ones(C1)]).toEqual([
      [2, 6, 15, 25],
      [1, 5, 14, 24],
    ]);
    expect(permute(C1 + "0".repeat(28), PC2).slice(0, 6)).toBe(q("des-k1-first-bits").answer);
    expect(permute(C0 + "0".repeat(28), PC2).slice(0, 6)).toBe("000000");
  });

  it("des-potentially-weak: 48 / 2^56 = 3 · 2^-52", () => {
    expect(48 / 2 ** 56).toBe(3 * 2 ** -52);
    const x = q("des-potentially-weak");
    expect(x.options![x.answer as number]).toBe("$3 \\cdot 2^{-52}$");
    expect(64 / 2 ** 56).toBe(2 ** -50);
    expect(48 / 2 ** 64).toBe(3 * 2 ** -60);
    expect(4 / 2 ** 56).toBe(2 ** -54);
  });

  it("tdes-k1-equals-k2: EDE3 with K1 = K2 is E_K3", () => {
    const M = "0123456789ABCDEF";
    const K1 = "0123456789ABCDEF";
    const K3 = "133457799BBCDFF1";
    const C = tripleEncrypt(M, [K1, K1, K3]);
    expect(C).toBe("85E813540F0AB405");
    expect(C).toBe(encryptBlock(M, K3));
    expect(encryptBlock(M, K1)).toBe("56CC09E7CFDC4CEF");
    const x = q("tdes-k1-equals-k2");
    expect(x.options![x.answer as number]).toMatch(/^85E813540F0AB405/);
  });

  it("cbc-decrypt-x2: toy cipher K = 3D, IV = 71, c = A6 2B → x2 = FE; with IV instead of c1, 29", () => {
    const t = toyCipher(0x3d);
    const iv = fromHex("71", 8)[0];
    const c = fromHex("A62B", 8);
    const d = cbcDecrypt(t, iv, c);
    expect(hex(d.steps[1].input)).toBe("58");
    expect(hex(d.out[1])).toBe(norm(q("cbc-decrypt-x2").answer));
    expect(hex(xor(d.steps[1].input, iv))).toBe("29");
    // and it is the inverse of CBC encryption (slide 129, test 3)
    expect(cbcEncrypt(t, iv, d.out).out).toEqual(c);
    expect(hexBits("65", 8)).toBe("01100101");
  });

  it("block-small-dictionary: 2^16 blocks", () => {
    expect(2 ** 16).toBe(q("block-small-dictionary").answer);
  });

  it("iterated-cipher points at the round/subkey definition", () => {
    const x = q("iterated-cipher");
    expect(x.options![x.answer as number]).toMatch(/subcheie/);
  });
});

describe("lab 3 test vectors (lab page table)", () => {
  const K = "0123456789ABCDEF";
  const IV = "1234567890ABCDEF";
  const PT = fromHex(Buffer.from("Now is the time for all ").toString("hex"), 64);
  const c = desCipher(K);
  const iv = fromHex(IV, 64)[0];
  const out = (blocks: string[]) => blocks.map(hex).join(" ");

  it("plaintext „Now is the time for all ” is 4E6F772069732074 68652074696D6520 666F7220616C6C20", () => {
    expect(out(PT)).toBe("4E6F772069732074 68652074696D6520 666F7220616C6C20");
  });

  it("FIPS 81 examples: ECB, CBC, CFB-64, OFB-64 with key 0123456789ABCDEF, IV 1234567890ABCDEF", () => {
    expect(out(ecb(c, PT).out)).toBe("3FA40E8A984D4815 6A271787AB8883F9 893D51EC4B563B53");
    expect(out(cbcEncrypt(c, iv, PT).out)).toBe("E5C7CDDE872BF27C 43E934008C389C0F 683788499A7C05F6");
    expect(out(cfb(c, iv, PT, 64).out)).toBe("F3096249C7F46E51 A69E839B1A92F784 03467133898EA622");
    expect(out(ofb(c, iv, PT).out)).toBe("F3096249C7F46E51 35F24A242EEB3D3F 3D6D5BE3255AF8C3");
  });

  it("CTR with T1 = IV (our own value, no official DES-CTR vector)", () => {
    const k = ctr(c, iv, PT).out;
    expect(out(k)).toBe("F3096249C7F46E51 163A8CA0FFC94C27 FA2F80F480B86F75");
    expect(ctr(c, iv, k, { decrypt: true }).out).toEqual(PT);
  });

  it("DES: Table 2.3.5 and the classic example; 3DES-EDE3 with three keys and with K1 = K2 = K3", () => {
    expect(encryptBlock("123456ABCD132536", "AABB09182736CCDD")).toBe("C0B7A8D05F3A829C");
    expect(encryptBlock("0123456789ABCDEF", "133457799BBCDFF1")).toBe("85E813540F0AB405");
    const keys = ["0123456789ABCDEF", "23456789ABCDEF01", "456789ABCDEF0123"] as const;
    expect(tripleEncrypt("0123456789ABCDEF", keys)).toBe("F2AFD84EE809E2B5");
    expect(tripleDecrypt("F2AFD84EE809E2B5", keys)).toBe("0123456789ABCDEF");
    expect(tripleEncrypt("4E6F772069732074", [K, K, K])).toBe("3FA40E8A984D4815");
  });
});
