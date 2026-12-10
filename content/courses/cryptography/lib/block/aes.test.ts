/**
 * GF(2^8) and AES (module 4, lessons aes-overview, aes-round, aes-key-expansion)
 * against:
 * - the worked examples of Material teoretic - Tema N4 (ru): S-box lookup
 *   {53} → {ed} (p. 98), {57}·{83} = {c1} (p. 121), the S-box and inverse
 *   S-box tables (Tables 2.3.15 and 2.3.17), the Rcon table (Table 2.3.16);
 * - FIPS-197, Appendix A (key expansion), B (cipher example) and C (example
 *   vectors for AES-128, -192 and -256);
 * - node:crypto (OpenSSL AES-ECB) on pseudo-random blocks, as an independent check.
 */
import { createCipheriv } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { clmul, inverse, mul, polyToString, reduce, xtime } from "./gf256";
import {
  subBytes as subBytesOf,
  subWord as subWordOf,
  INV_SBOX,
  SBOX,
  addRoundKey,
  affine,
  decrypt,
  encrypt,
  encryptTrace,
  expandKey,
  expandKeyTrace,
  fromHex,
  invMixColumns,
  invShiftRows,
  mixColumn,
  mixColumnTrace,
  mixColumns,
  rcon,
  roundKey,
  roundsFor,
  shiftRows,
  stateRows,
  toHex,
  xtimeChain,
} from "./aes";

const word = (w: readonly number[]) => w.map((b) => b.toString(16).padStart(2, "0")).join("");

// Table 2.3.15 (ru p. 97), rows x = 0…f, columns y = 0…f.
const SBOX_TABLE = `
63 7c 77 7b f2 6b 6f c5 30 01 67 2b fe d7 ab 76
ca 82 c9 7d fa 59 47 f0 ad d4 a2 af 9c a4 72 c0
b7 fd 93 26 36 3f f7 cc 34 a5 e5 f1 71 d8 31 15
04 c7 23 c3 18 96 05 9a 07 12 80 e2 eb 27 b2 75
09 83 2c 1a 1b 6e 5a a0 52 3b d6 b3 29 e3 2f 84
53 d1 00 ed 20 fc b1 5b 6a cb be 39 4a 4c 58 cf
d0 ef aa fb 43 4d 33 85 45 f9 02 7f 50 3c 9f a8
51 a3 40 8f 92 9d 38 f5 bc b6 da 21 10 ff f3 d2
cd 0c 13 ec 5f 97 44 17 c4 a7 7e 3d 64 5d 19 73
60 81 4f dc 22 2a 90 88 46 ee b8 14 de 5e 0b db
e0 32 3a 0a 49 06 24 5c c2 d3 ac 62 91 95 e4 79
e7 c8 37 6d 8d d5 4e a9 6c 56 f4 ea 65 7a ae 08
ba 78 25 2e 1c a6 b4 c6 e8 dd 74 1f 4b bd 8b 8a
70 3e b5 66 48 03 f6 0e 61 35 57 b9 86 c1 1d 9e
e1 f8 98 11 69 d9 8e 94 9b 1e 87 e9 ce 55 28 df
8c a1 89 0d bf e6 42 68 41 99 2d 0f b0 54 bb 16`;

// Table 2.3.17 (ru p. 119).
const INV_SBOX_TABLE = `
52 09 6a d5 30 36 a5 38 bf 40 a3 9e 81 f3 d7 fb
7c e3 39 82 9b 2f ff 87 34 8e 43 44 c4 de e9 cb
54 7b 94 32 a6 c2 23 3d ee 4c 95 0b 42 fa c3 4e
08 2e a1 66 28 d9 24 b2 76 5b a2 49 6d 8b d1 25
72 f8 f6 64 86 68 98 16 d4 a4 5c cc 5d 65 b6 92
6c 70 48 50 fd ed b9 da 5e 15 46 57 a7 8d 9d 84
90 d8 ab 00 8c bc d3 0a f7 e4 58 05 b8 b3 45 06
d0 2c 1e 8f ca 3f 0f 02 c1 af bd 03 01 13 8a 6b
3a 91 11 41 4f 67 dc ea 97 f2 cf ce f0 b4 e6 73
96 ac 74 22 e7 ad 35 85 e2 f9 37 e8 1c 75 df 6e
47 f1 1a 71 1d 29 c5 89 6f b7 62 0e aa 18 be 1b
fc 56 3e 4b c6 d2 79 20 9a db c0 fe 78 cd 5a f4
1f dd a8 33 88 07 c7 31 b1 12 10 59 27 80 ec 5f
60 51 7f a9 19 b5 4a 0d 2d e5 7a 9f 93 c9 9c ef
a0 e0 3b 4d ae 2a f5 b0 c8 eb bb 3c 83 53 99 61
17 2b 04 7e ba 77 d6 26 e1 69 14 63 55 21 0c 7d`;

describe("GF(2^8)", () => {
  it("multiplies {57}·{83} = {c1} as in the material's example (ru p. 121)", () => {
    const c = clmul(0x57, 0x83);
    expect(polyToString(0x57)).toBe("x^6 + x^4 + x^2 + x + 1");
    expect(polyToString(0x83)).toBe("x^7 + x + 1");
    expect(polyToString(c)).toBe("x^13 + x^11 + x^9 + x^8 + x^6 + x^5 + x^4 + x^3 + 1");
    expect(polyToString(reduce(c))).toBe("x^7 + x^6 + 1");
    expect(mul(0x57, 0x83)).toBe(0xc1);
    // The same product with xtime: 83 = x^7 + x + 1 picks x^0·57, x^1·57 and x^7·57.
    const ch = xtimeChain(0x57, 0x83);
    expect(ch.powers.map((b) => b.toString(16).padStart(2, "0"))).toEqual(["57", "ae", "47", "8e", "07", "0e", "1c", "38"]);
    expect(ch.used).toEqual([0, 1, 7]);
    expect(ch.product).toBe(0xc1);
  });

  it("xtime and the xtime chain (FIPS-197 §4.2.1: {57}·{13} = {fe})", () => {
    expect([0x57, 0xae, 0x47, 0x8e].slice(1).map((_, k) => xtime([0x57, 0xae, 0x47, 0x8e][k]))).toEqual([0xae, 0x47, 0x8e]);
    expect(xtime(0x8e)).toBe(0x07);
    const ch = xtimeChain(0x57, 0x13);
    expect(ch.used).toEqual([0, 1, 4]);
    expect(ch.product).toBe(0xfe);
    expect(mul(0x57, 0x13)).toBe(0xfe);
    for (let a = 0; a < 256; a += 7) for (let b = 0; b < 256; b += 11) expect(xtimeChain(a, b).product).toBe(mul(a, b));
  });

  it("every nonzero byte has an inverse, and {00} maps to {00}", () => {
    expect(inverse(0)).toBe(0);
    for (let a = 1; a < 256; a++) expect(mul(a, inverse(a))).toBe(1);
    expect(inverse(0x53)).toBe(0xca); // FIPS-197 §4.4 example
  });
});

describe("S-box", () => {
  const table = fromHex(SBOX_TABLE);
  const invTable = fromHex(INV_SBOX_TABLE);

  it("derived from inverse + affine map, equals Table 2.3.15 of the material", () => {
    expect(SBOX).toEqual(table);
    expect(INV_SBOX).toEqual(invTable);
  });

  it("looks up s1,1 = {53} → {ed} (ru p. 98)", () => {
    expect(SBOX[0x53]).toBe(0xed);
    expect(affine(inverse(0x53))).toBe(0xed);
    expect(SBOX[0x00]).toBe(0x63);
  });

  it("has no fixed points and no opposite fixed points", () => {
    for (let b = 0; b < 256; b++) {
      expect(SBOX[b]).not.toBe(b);
      expect(SBOX[b]).not.toBe(b ^ 0xff);
    }
  });
});

describe("round transformations", () => {
  const s = Array.from({ length: 16 }, (_, k) => k);

  it("ShiftRows moves row r by r places to the left and InvShiftRows undoes it", () => {
    // Rows of 0…15 in column-major order: row r = r, r+4, r+8, r+12.
    expect(shiftRows(s)).toEqual([0, 5, 10, 15, 4, 9, 14, 3, 8, 13, 2, 7, 12, 1, 6, 11]);
    expect(invShiftRows(shiftRows(s))).toEqual(s);
  });

  it("MixColumns on the FIPS-197 column d4 bf 5d 30 → 04 66 81 e5", () => {
    expect(word(mixColumn([0xd4, 0xbf, 0x5d, 0x30]))).toBe("046681e5");
    const t = mixColumnTrace([0xd4, 0xbf, 0x5d, 0x30]);
    expect(t[0].terms.map((x) => x.product)).toEqual([0xb3, 0xda, 0x5d, 0x30]);
    const x = fromHex("d4bf5d30e0b452aeb84111f11e2798e5");
    expect(invMixColumns(mixColumns(x))).toEqual(x);
  });

  it("AddRoundKey is its own inverse", () => {
    const k = fromHex("a0fafe1788542cb123a339392a6c7605");
    expect(addRoundKey(addRoundKey(s, k), k)).toEqual(s);
  });
});

describe("claims in the aes-round lesson", () => {
  const pt = fromHex("3243f6a8885a308d313198a2e0370734");
  const key = fromHex("2b7e151628aed2a6abf7158809cf4f3c");

  it("small GF(2^8) facts", () => {
    expect(0x57 ^ 0x83).toBe(0xd4);
    expect([xtime(0x6e), mul(3, 0x6e)]).toEqual([0xdc, 0xb2]);
    expect([xtime(0xd4), xtime(0xbf)]).toEqual([0xb3, 0x65]);
    expect(SBOX[0x35]).toBe(0x96); // row and column swapped for {53}
  });

  it("one changed plaintext byte changes 4 state bytes after round 1 and all 16 after round 2", () => {
    const pt2 = [...pt];
    pt2[0] ^= 0x01;
    const a = encryptTrace(pt, key).rounds;
    const b = encryptTrace(pt2, key).rounds;
    const diff = (x: number[], y: number[]) => x.filter((v, i) => v !== y[i]).length;
    expect(diff(a[0].end, b[0].end)).toBe(4);
    expect(diff(a[1].end, b[1].end)).toBe(16);
  });

  it("SubBytes and ShiftRows commute; AddRoundKey and MixColumns do not", () => {
    const s = encryptTrace(pt, key).rounds[0].start;
    expect(shiftRows(subBytesOf(s))).toEqual(subBytesOf(shiftRows(s)));
    const k = roundKey(expandKey(key), 1);
    expect(mixColumns(addRoundKey(s, k))).not.toEqual(addRoundKey(mixColumns(s), k));
  });
});

describe("FIPS-197 Appendix C.1 values shown in the lessons", () => {
  const pt = fromHex("00112233445566778899aabbccddeeff");
  const key = fromHex("000102030405060708090a0b0c0d0e0f");

  it("round 1 column 0 through MixColumns (aes-round)", () => {
    const r1 = encryptTrace(pt, key).rounds[0];
    const col = r1.shiftRows.slice(0, 4);
    expect(toHex(col)).toBe("63 53 e0 8c");
    const t = mixColumnTrace(col);
    expect(t[0].terms.map((x) => x.product)).toEqual([0xc6, 0xf5, 0xe0, 0x8c]);
    expect([xtime(0x53), xtime(0xe0)]).toEqual([0xa6, 0xdb]);
    expect(t[1].terms.map((x) => x.product)).toEqual([0x63, 0xa6, 0x3b, 0x8c]);
    expect(toHex(r1.mixColumns!.slice(0, 4))).toBe("5f 72 64 15");
  });

  it("key expansion words, k10 and the ciphertext (aes-key-expansion, aes-overview)", () => {
    const { steps, words } = expandKeyTrace(key);
    const s4 = steps[0];
    expect([s4.rot, s4.sub, s4.temp, s4.w].map((x) => word(x!))).toEqual(["0d0e0f0c", "d7ab76fe", "d6ab76fe", "d6aa74fd"]);
    expect(word(words[5])).toBe("d2af72fa");
    expect(word(subWordOf(words[3]))).toBe("fed7ab76");
    expect(toHex(roundKey(words, 10))).toBe("13 11 1d 7f e3 94 4a 17 f3 07 a7 8b 4d 2b 30 c5");
    expect(toHex(encrypt(pt, key))).toBe("69 c4 e0 d8 6a 7b 04 30 d8 cd b7 80 70 b4 c5 5a");
  });
});

describe("key expansion", () => {
  it("Rcon table (Table 2.3.16, ru p. 109)", () => {
    expect(Array.from({ length: 10 }, (_, i) => rcon(i + 1)[0])).toEqual([0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]);
  });

  it("AES-128, FIPS-197 Appendix A.1", () => {
    const { steps, words, nr } = expandKeyTrace(fromHex("2b7e151628aed2a6abf7158809cf4f3c"));
    expect(nr).toBe(10);
    expect(words).toHaveLength(44);
    const s4 = steps[0];
    expect([s4.i, word(s4.prev), word(s4.rot!), word(s4.sub!), word(s4.rcon!), word(s4.temp), word(s4.back), word(s4.w)]).toEqual([
      4, "09cf4f3c", "cf4f3c09", "8a84eb01", "01000000", "8b84eb01", "2b7e1516", "a0fafe17",
    ]);
    expect(steps[1].rot).toBeUndefined();
    expect(words.slice(4, 8).map(word)).toEqual(["a0fafe17", "88542cb1", "23a33939", "2a6c7605"]);
    expect(word(words[43])).toBe("b6630ca6");
  });

  it("AES-192 and AES-256, FIPS-197 Appendix A.2 and A.3 (last word)", () => {
    const w192 = expandKey(fromHex("8e73b0f7da0e6452c810f32b809079e562f8ead2522c6b7b"));
    expect(w192).toHaveLength(52);
    expect(word(w192[51])).toBe("01002202");
    const t256 = expandKeyTrace(fromHex("603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4"));
    expect(t256.words).toHaveLength(60);
    expect(word(t256.words[59])).toBe("706c631e");
    // Nk = 8: i mod 8 = 4 applies SubWord without RotWord or Rcon.
    const s12 = t256.steps.find((s) => s.i === 12)!;
    expect(s12.rot).toBeUndefined();
    expect(s12.sub).toBeDefined();
  });

  it("rounds per key length (Table 2.3.14)", () => {
    expect([4, 6, 8].map(roundsFor)).toEqual([10, 12, 14]);
  });
});

describe("cipher", () => {
  it("FIPS-197 Appendix B, round by round", () => {
    const tr = encryptTrace(fromHex("3243f6a8885a308d313198a2e0370734"), fromHex("2b7e151628aed2a6abf7158809cf4f3c"));
    const r1 = tr.rounds[0];
    // FIPS-197 prints each state as a 4×4 matrix; compare row by row.
    const rows = (b: number[]) => stateRows(b).map((r) => r.join(" "));
    expect(rows(r1.start)).toEqual(["19 a0 9a e9", "3d f4 c6 f8", "e3 e2 8d 48", "be 2b 2a 08"]);
    expect(rows(r1.subBytes)).toEqual(["d4 e0 b8 1e", "27 bf b4 41", "11 98 5d 52", "ae f1 e5 30"]);
    expect(rows(r1.shiftRows)).toEqual(["d4 e0 b8 1e", "bf b4 41 27", "5d 52 11 98", "30 ae f1 e5"]);
    expect(rows(r1.mixColumns!)).toEqual(["04 e0 48 28", "66 cb f8 06", "81 19 d3 26", "e5 9a 7a 4c"]);
    expect(rows(r1.key)).toEqual(["a0 88 23 2a", "fa 54 a3 6c", "fe 2c 39 76", "17 b1 39 05"]);
    expect(rows(r1.end)).toEqual(["a4 68 6b 02", "9c 9f 5b 6a", "7f 35 ea 50", "f2 2b 43 49"]);
    expect(tr.rounds[9].mixColumns).toBeUndefined();
    expect(toHex(tr.output)).toBe("39 25 84 1d 02 dc 09 fb dc 11 85 97 19 6a 0b 32");
  });

  it("FIPS-197 Appendix C.1–C.3", () => {
    const pt = fromHex("00112233445566778899aabbccddeeff");
    const cases: [string, string][] = [
      ["000102030405060708090a0b0c0d0e0f", "69c4e0d86a7b0430d8cdb78070b4c55a"],
      ["000102030405060708090a0b0c0d0e0f1011121314151617", "dda97ca4864cdfe06eaf70a0ec0d7191"],
      ["000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f", "8ea2b7ca516745bfeafc49904b496089"],
    ];
    for (const [k, ct] of cases) {
      expect(toHex(encrypt(pt, fromHex(k))).replace(/ /g, "")).toBe(ct);
      expect(decrypt(fromHex(ct), fromHex(k))).toEqual(pt);
    }
  });

  it("matches node:crypto on pseudo-random keys and blocks", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) >>> 16) & 0xff;
    for (const bits of [128, 192, 256]) {
      for (let n = 0; n < 20; n++) {
        const key = Array.from({ length: bits / 8 }, rnd);
        const pt = Array.from({ length: 16 }, rnd);
        const c = createCipheriv(`aes-${bits}-ecb`, Buffer.from(key), null);
        c.setAutoPadding(false);
        expect(encrypt(pt, key)).toEqual([...Buffer.concat([c.update(Buffer.from(pt)), c.final()])]);
        expect(decrypt(encrypt(pt, key), key)).toEqual(pt);
      }
    }
  });

  it("round keys are words w[4r … 4r+3]", () => {
    const w = expandKey(fromHex("2b7e151628aed2a6abf7158809cf4f3c"));
    expect(toHex(roundKey(w, 10))).toBe("d0 14 f9 a8 c9 ee 25 89 e1 3f 0c c8 b6 63 0c a6");
  });
});

describe("m4-quiz answer keys (AES section)", () => {
  type Q = { id: string; type: string; answer: unknown; options?: string[] };
  // Questions moved to exercises.ro.yaml (m4-exercises) keep their ids; read both files.
  const load = (file: string) =>
    parse(readFileSync(fileURLToPath(new URL(`../../modules/04-block-ciphers/${file}`, import.meta.url)), "utf8")) as { questions: Q[] };
  const quiz = { questions: [...load("quiz.ro.yaml").questions, ...load("exercises.ro.yaml").questions] };
  const q = (id: string) => {
    const found = quiz.questions.find((x) => x.id === id);
    if (!found) throw new Error(`missing question ${id}`);
    return found;
  };
  const norm = (a: unknown) => String(a).replace(/\s+/g, "").toLowerCase();

  it("aes-sbox-lookup: S-box of {9a}", () => {
    expect(norm(q("aes-sbox-lookup").answer)).toBe(SBOX[0x9a].toString(16).padStart(2, "0"));
  });
  it("aes-xtime: {02}·{b5}", () => {
    expect(norm(q("aes-xtime").answer)).toBe(mul(2, 0xb5).toString(16).padStart(2, "0"));
  });
  it("aes-mixcolumn-byte: first byte of MixColumns on 01 02 03 04", () => {
    expect(norm(q("aes-mixcolumn-byte").answer)).toBe(mixColumn([1, 2, 3, 4])[0].toString(16).padStart(2, "0"));
  });
  it("aes-shiftrows: column 0 after ShiftRows of 00…0f", () => {
    const s = shiftRows(Array.from({ length: 16 }, (_, k) => k));
    expect(norm(q("aes-shiftrows").answer)).toBe(word(s.slice(0, 4)));
  });
  it("aes-rounds-192: Nr for Nk = 6", () => {
    const x = q("aes-rounds-192");
    expect(x.options![x.answer as number]).toBe(String(roundsFor(6)));
  });
  it("aes-key-words: words of the AES-256 expanded key", () => {
    expect(q("aes-key-words").answer).toBe(expandKey(new Array(32).fill(0)).length);
  });
  it("aes-key-w4: w4 for the all-zero key", () => {
    expect(norm(q("aes-key-w4").answer)).toBe(word(expandKey(new Array(16).fill(0))[4]));
  });
  it("aes-rcon-9: Rcon_9", () => {
    expect(norm(q("aes-rcon-9").answer)).toBe(rcon(9)[0].toString(16).padStart(2, "0"));
  });
});
