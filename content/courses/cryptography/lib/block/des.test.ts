import { describe, expect, it } from "vitest";
import { bitsToHex, hamming, hexToBits, notBits, permute, rotl, xorBits } from "./bits";
import { E, FP, IP, P, PARITY_BITS, PC1, PC2, SBOX, SHIFTS, decryptBlock, desTrace, encryptBlock, hasOddParity, keySchedule, roundFunction, sboxLookup, subkeys } from "./des";

const hex = bitsToHex;

describe("bits helpers", () => {
  it("convert, XOR, rotate", () => {
    expect(hexToBits("1A")).toBe("00011010");
    expect(bitsToHex("0001 1010")).toBe("1A");
    expect(xorBits("110110", "101101")).toBe("011011");
    expect(rotl("1000", 1)).toBe("0001");
    expect(rotl("1100", 2)).toBe("0011");
    expect(notBits("1010")).toBe("0101");
    expect(hamming("1010", "0110")).toBe(2);
  });

  it("IP⁻¹ is the inverse of IP", () => {
    const x = hexToBits("0123456789ABCDEF");
    expect(permute(permute(x, IP), FP)).toBe(x);
  });

  it("every S-box row is a permutation of 0..15 (design criterion 1, slide 79)", () => {
    for (const box of SBOX) for (const row of box) expect([...row].sort((a, b) => a - b)).toEqual([...Array(16).keys()]);
  });
});

/** Table 2.3.5, slides 70–72: M = 123456ABCD132536, K = AABB09182736CCDD. Columns: Li, Ri, Ki. */
const TABLE_235: [string, string, string][] = [
  ["18CA18AD", "5A78E394", "194CD072DE8C"],
  ["5A78E394", "4A1210F6", "4568581ABCCE"],
  ["4A1210F6", "B8089591", "06EDA4ACF5B5"],
  ["B8089591", "236779C2", "DA2D032B6EE3"],
  ["236779C2", "A15A4B87", "69A629FEC913"],
  ["A15A4B87", "2E8F9C65", "C1948E87475E"],
  ["2E8F9C65", "A9FC20A3", "708AD2DDB3C0"],
  ["A9FC20A3", "308BEE97", "34F822F0C66D"],
  ["308BEE97", "10AF9D37", "84BB4473DCCC"],
  ["10AF9D37", "6CA6CB20", "02765708B5BF"],
  ["6CA6CB20", "FF3C485F", "6D5560AF7CA5"],
  ["FF3C485F", "22A5963B", "C2C1E96A4BF3"],
  ["22A5963B", "387CCDAA", "99C31397C91F"],
  ["387CCDAA", "BD2DD2AB", "251B8BC717D0"],
  ["BD2DD2AB", "CF26B472", "3330C5D9A36D"],
  // Round 16 as printed: the slide shows the halves without the last swap.
  ["19BA9212", "CF26B472", "181C5D75C66D"],
];

describe("professor's worked example, Table 2.3.5 (slides 70–72)", () => {
  const M = "123456ABCD132536";
  const K = "AABB09182736CCDD";
  const t = desTrace(M, K);

  it("IP", () => {
    expect(hex(t.ip)).toBe("14A7D67818CA18AD");
    expect(hex(t.L0)).toBe("14A7D678");
    expect(hex(t.R0)).toBe("18CA18AD");
  });

  it("subkeys K1..K16", () => {
    expect(subkeys(K).map(hex)).toEqual(TABLE_235.map((r) => r[2]));
  });

  it("rounds 1–15 in standard notation", () => {
    for (let i = 0; i < 15; i++) {
      expect([hex(t.rounds[i].L), hex(t.rounds[i].R)]).toEqual([TABLE_235[i][0], TABLE_235[i][1]]);
    }
  });

  it("round 16: the slide prints (R16, L16), i.e. the halves without the final swap", () => {
    const r16 = t.rounds[15];
    expect(hex(r16.L)).toBe("CF26B472"); // L16 = R15
    expect(hex(r16.R)).toBe("19BA9212");
    expect([hex(r16.R), hex(r16.L)]).toEqual([TABLE_235[15][0], TABLE_235[15][1]]);
    expect(hex(t.preoutput)).toBe("19BA9212CF26B472"); // „După combinare”
  });

  it("ciphertext and decryption", () => {
    expect(encryptBlock(M, K)).toBe("C0B7A8D05F3A829C");
    expect(decryptBlock("C0B7A8D05F3A829C", K)).toBe(M);
  });

  it("decryption runs the same rounds backwards", () => {
    const d = desTrace("C0B7A8D05F3A829C", K, { decrypt: true });
    expect(d.rounds.map((r) => hex(r.K))).toEqual(TABLE_235.map((r) => r[2]).reverse());
    // After decryption round i the halves are those of encryption round 16 − i, swapped.
    expect(hex(d.rounds[0].R)).toBe("BD2DD2AB");
    expect(hex(d.ip)).toBe("19BA9212CF26B472");
  });

  it("round 1: L0 ⊕ f(R0, K1) = R1", () => {
    const f = roundFunction("18CA18AD", "194CD072DE8C");
    expect(f.lookups.map((l) => l.value)).toEqual(f.lookups.map((l) => SBOX[l.box - 1][l.row][l.col]));
    expect(hex(xorBits(hexToBits("14A7D678"), f.output))).toBe("5A78E394");
  });
});

describe("published DES vectors", () => {
  it("key 133457799BBCDFF1, M = 0123456789ABCDEF (the classic worked example)", () => {
    const ks = subkeys("133457799BBCDFF1");
    expect(hex(ks[0])).toBe("1B02EFFC7072");
    expect(hex(ks[15])).toBe("CB3D8B0E17F5");
    expect(hex(desTrace("0123456789ABCDEF", "133457799BBCDFF1").ip)).toBe("CC00CCFFF0AAF0AA");
    expect(encryptBlock("0123456789ABCDEF", "133457799BBCDFF1")).toBe("85E813540F0AB405");
    expect(decryptBlock("85E813540F0AB405", "133457799BBCDFF1")).toBe("0123456789ABCDEF");
  });

  it("same example, f(R0, K1) step by step", () => {
    const f = roundFunction("F0AAF0AA", "1B02EFFC7072");
    expect(hex(f.expanded)).toBe("7A15557A1555");
    expect(hex(f.mixed)).toBe("6117BA866527");
    expect(hex(f.substituted)).toBe("5C82B597");
    expect(hex(f.output)).toBe("234AA9BB");
  });

  it("FIPS 81 ECB example: key 0123456789ABCDEF, „Now is t”", () => {
    expect(encryptBlock("4E6F772069732074", "0123456789ABCDEF")).toBe("3FA40E8A984D4815");
  });

  it("NIST SP 800-17 variable-plaintext test, first entry", () => {
    expect(encryptBlock("8000000000000000", "0101010101010101")).toBe("95F8A5E5DD31D900");
  });
});

describe("analysis examples (slides 75–91)", () => {
  it("Example 2.3.1, avalanche: 29 of 64 bits differ; Table 2.3.6 round by round", () => {
    const K = "22234512987ABB23";
    const a = desTrace("0000000000000000", K);
    const b = desTrace("0000000000000001", K);
    expect(hex(a.output)).toBe("4789FD476E82A5F1");
    expect(hex(b.output)).toBe("0A4ED5C15A63FEA3");
    expect(hamming(a.output, b.output)).toBe(29);
    const perRound = a.rounds.map((r, i) => hamming(r.L + r.R, b.rounds[i].L + b.rounds[i].R));
    expect(perRound).toEqual([1, 6, 20, 29, 30, 33, 32, 29, 32, 39, 33, 28, 30, 31, 30, 29]);
  });

  it("Example 2.3.2, complementarity", () => {
    const K = "1234123412341234";
    const M = "12345678ABCDEF12";
    expect(encryptBlock(M, K)).toBe("E112BE1DEFC7A367");
    expect(hex(notBits(hexToBits(K)))).toBe("EDCBEDCBEDCBEDCB");
    expect(hex(notBits(hexToBits(M)))).toBe("EDCBA987543210ED");
    expect(encryptBlock("EDCBA987543210ED", "EDCBEDCBEDCBEDCB")).toBe("1EED41E210385C98");
  });

  it("Example 2.3.3, weak key 0101010101010101: E_K is an involution", () => {
    const K = "0101010101010101";
    expect(encryptBlock("1234567887654321", K)).toBe("814FE938589154F7");
    expect(encryptBlock("814FE938589154F7", K)).toBe("1234567887654321");
  });

  const ZERO = "0".repeat(28);
  const ONE = "1".repeat(28);
  const Z01 = "01".repeat(14);
  const Z10 = "10".repeat(14);

  it("Table 2.3.8: the four weak keys, their C0 and D0, all subkeys equal", () => {
    const weak: [string, string, string][] = [
      ["0101010101010101", ZERO, ZERO],
      ["FEFEFEFEFEFEFEFE", ONE, ONE],
      ["1F1F1F1F0E0E0E0E", ZERO, ONE],
      ["E0E0E0E0F1F1F1F1", ONE, ZERO],
    ];
    for (const [k, c, d] of weak) {
      const s = keySchedule(k);
      expect([s.C0, s.D0]).toEqual([c, d]);
      expect(new Set(s.rounds.map((r) => r.K)).size).toBe(1);
      expect(hasOddParity(k)).toBe(true);
    }
  });

  it("Table 2.3.9: the six semi-weak pairs; subkeys of one are those of the other reversed", () => {
    // [K1, C0, D0, K2, C0, D0] as computed. ERRATUM: slide 90 swaps {01}^14 and {10}^14 in every row.
    const pairs: [string, string, string, string, string, string][] = [
      ["01FE01FE01FE01FE", Z10, Z10, "FE01FE01FE01FE01", Z01, Z01],
      ["1FE01FE00EF10EF1", Z10, Z01, "E01FE01FF10EF10E", Z01, Z10],
      ["01E001E001F101F1", Z10, ZERO, "E001E001F101F101", Z01, ZERO],
      ["1FFE1FFE0EFE0EFE", Z10, ONE, "FE1FFE1FFE0EFE0E", Z01, ONE],
      ["011F011F010E010E", ZERO, Z10, "1F011F010E010E01", ZERO, Z01],
      ["E0FEE0FEF1FEF1FE", ONE, Z10, "FEE0FEE0FEF1FEF1", ONE, Z01],
    ];
    for (const [k1, c1, d1, k2, c2, d2] of pairs) {
      const s1 = keySchedule(k1);
      const s2 = keySchedule(k2);
      expect([s1.C0, s1.D0, s2.C0, s2.D0]).toEqual([c1, d1, c2, d2]);
      expect(s1.rounds.map((r) => r.K)).toEqual(s2.rounds.map((r) => r.K).reverse());
      const M = "0123456789ABCDEF";
      expect(encryptBlock(encryptBlock(M, k1), k2)).toBe(M);
      expect(encryptBlock(encryptBlock(M, k2), k1)).toBe(M);
    }
  });

  it("slide-erratum, Table 2.3.9: for 01FE01FE01FE01FE, C0 starts with key bit 57 = 1, so C0 = 1010…, not 0101…", () => {
    const k = hexToBits("01FE01FE01FE01FE");
    expect(k[57 - 1]).toBe("1");
    expect(keySchedule(k).C0).not.toBe(Z01);
    expect(keySchedule(k).C0.slice(0, 4)).toBe("1010");
  });

  it("problem 7: 4 + 12 + 48 special keys out of 2^56 is 2^-50", () => {
    expect((4 + 12 + 48) / 2 ** 56).toBe(2 ** -50);
  });
});

describe("solved problems 5–6 (Cifruri_bloc_Probleme_rezolvari)", () => {
  it("problem 5: first E group, XOR, S1 lookup, flipped last bit", () => {
    // r32 = 1, r1..r5 = 10110 → first E group (r32, r1, ..., r5) = 110110.
    const R2 = "10110" + "0".repeat(26) + "1"; // r1..r5 = 10110, r32 = 1
    const first = permute(R2, [32, 1, 2, 3, 4, 5]);
    expect(first).toBe("110110");
    const B1 = xorBits(first, "101101");
    expect(B1).toBe("011011");
    const a = sboxLookup(1, B1);
    expect([a.row, a.col, a.value, a.output]).toEqual([1, 13, 5, "0101"]);
    const b = sboxLookup(1, "011010");
    expect([b.row, b.col, b.value, b.output]).toEqual([0, 13, 9, "1001"]);
    expect(xorBits(a.output, b.output)).toBe("1100");
  });

  it("problem 6: rotations of C0 = 4000001, D0 = 8000000 and the first six bits of K1", () => {
    const C0 = hexToBits("4000001");
    const D0 = hexToBits("8000000");
    const C1 = rotl(C0, 1);
    const D1 = rotl(D0, 1);
    expect([hex(C1), hex(D1), hex(rotl(C1, 1)), hex(rotl(D1, 1))]).toEqual(["8000002", "0000001", "0000005", "0000002"]);
    expect(permute(C1 + D1, PC2).slice(0, 6)).toBe("000010");
  });

  it("problem 6c: flipping parity bit 8 leaves every subkey unchanged", () => {
    const k = hexToBits("AABB09182736CCDD");
    const flipped = k.slice(0, 7) + (k[7] === "0" ? "1" : "0") + k.slice(8);
    expect(subkeys(flipped)).toEqual(subkeys(k));
  });
});

describe("values quoted in the lessons and the m4-quiz DES section", () => {
  it("des-round-function: round 1 of Table 2.3.5 inside f", () => {
    const f = roundFunction("18CA18AD", "194CD072DE8C");
    expect(hex(f.expanded)).toBe("8F16540F155A");
    expect(hex(f.mixed)).toBe("965A847DCBD6");
    expect(f.lookups.map((l) => [l.input, l.row, l.col, l.value])).toEqual([
      ["100101", 3, 2, 8],
      ["100101", 3, 2, 10],
      ["101010", 2, 5, 15],
      ["000100", 0, 2, 14],
      ["011111", 1, 15, 6],
      ["011100", 0, 14, 5],
      ["101111", 3, 7, 7],
      ["010110", 0, 11, 14],
    ]);
    expect(hex(f.substituted)).toBe("8AFE657E");
    expect(hex(f.output)).toBe("4EDF35EC");
  });

  it("des-key-schedule: C0, D0, C1, D1 for AABB09182736CCDD; after 16 rounds C is back to C0", () => {
    const s = keySchedule("AABB09182736CCDD");
    expect([hex(s.C0), hex(s.D0)]).toEqual(["C3C033A", "33F0CFA"]);
    expect([hex(s.rounds[0].C), hex(s.rounds[0].D)]).toEqual(["8780675", "67E19F4"]);
    expect(s.rounds[15].C).toBe(s.C0);
    expect(s.rounds[15].D).toBe(s.D0);
    expect(hasOddParity("AABB09182736CCDD")).toBe(false); // AA has four ones: DES ignores parity
  });

  it("des-overview: first decryption round undoes encryption round 16", () => {
    const d = desTrace("C0B7A8D05F3A829C", "AABB09182736CCDD", { decrypt: true });
    expect(hex(d.ip)).toBe("19BA9212CF26B472");
    expect([hex(d.rounds[0].L), hex(d.rounds[0].R)]).toEqual(["CF26B472", "BD2DD2AB"]);
  });

  it("quiz answers (our own numbers)", () => {
    expect(hex(xorBits(hexToBits("0F0F0F0F"), hexToBits("12345678")))).toBe("1D3B5977"); // des-feistel-xor
    expect(permute(hexToBits("9C3A51E7"), [32, 1, 2, 3, 4, 5])).toBe("110011"); // des-expansion-group
    const s5 = sboxLookup(5, "101110"); // des-sbox-lookup
    expect([s5.row, s5.col, s5.value]).toEqual([2, 7, 8]);
    const C1 = rotl(hexToBits("8000003"), 1); // des-c-rotation
    expect([hex(C1), hex(rotl(C1, 1))]).toEqual(["0000007", "000000E"]);
    expect(SHIFTS.reduce((a, b) => a + b, 0)).toBe(28); // des-shift-sum
  });
});

describe("table properties stated in the lessons", () => {
  it("E repeats exactly 16 bits of R: 1, 4, 5, 8, 9, …, 28, 29, 32", () => {
    const twice = [...Array(32).keys()].map((i) => i + 1).filter((b) => E.filter((x) => x === b).length === 2);
    expect(twice).toEqual([1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21, 24, 25, 28, 29, 32]);
    expect(E.length).toBe(48);
  });

  it("the four output bits of each S-box land in four different S-box nibbles after P", () => {
    for (let j = 0; j < 8; j++) {
      const own = [4 * j + 1, 4 * j + 2, 4 * j + 3, 4 * j + 4];
      const dest = own.map((b) => Math.ceil((P.indexOf(b as (typeof P)[number]) + 1) / 4));
      expect(new Set(dest).size).toBe(4);
    }
  });

  it("S1[1, 11] = 11 (the swapped-bits mistake in the round-function lesson)", () => {
    expect(SBOX[0][1][11]).toBe(11);
  });

  it("PC-2: first 24 positions from C (≤ 28), last 24 from D; positions 9, 18, 22, 25, 35, 38, 43, 54 unused", () => {
    expect(PC2.slice(0, 24).every((p) => p <= 28)).toBe(true);
    expect(PC2.slice(24).every((p) => p > 28)).toBe(true);
    const unused = [...Array(56).keys()].map((i) => i + 1).filter((p) => !(PC2 as readonly number[]).includes(p));
    expect(unused).toEqual([9, 18, 22, 25, 35, 38, 43, 54]);
  });

  it("PC-1 skips the parity bits", () => {
    for (const p of PARITY_BITS) expect((PC1 as readonly number[]).includes(p)).toBe(false);
    expect(new Set(PC1).size).toBe(56);
  });

  it("problem 6: C0 = 4000001 has ones at positions 2 and 28; C1 at 1 and 27", () => {
    const ones = (b: string) => [...b].flatMap((c, i) => (c === "1" ? [i + 1] : []));
    expect(ones(hexToBits("4000001"))).toEqual([2, 28]);
    expect(ones(rotl(hexToBits("4000001"), 1))).toEqual([1, 27]);
  });
});

describe("quiz distractors come from nameable mistakes", () => {
  it("addition instead of XOR, wrong E start, swapped S-box bits, shift instead of rotation", () => {
    expect((0x0f0f0f0f + 0x12345678).toString(16).toUpperCase()).toBe("21436587");
    expect(hexToBits("9C3A51E7").slice(0, 6)).toBe("100111");
    expect(SBOX[4][2][14]).toBe(0);
    const shl = (b: string) => b.slice(1) + "0";
    expect(bitsToHex(shl(shl(hexToBits("8000003"))))).toBe("000000C");
  });
});
