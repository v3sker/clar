/**
 * Module 2 (classical-ciphers): every worked example of the Tema 2 slides and
 * of the theory material, and every solved problem of
 * Cifruri_clasice_Probleme_rezolvari_variante_evaluare, recomputed.
 * Sources are named per block; "T2 s.N" = Tema 2 -2026 + Laborator N1,
 * slide N; "MT s.N" = Materialul teoretic - Tema N2 (ro), slide N;
 * "P.N" = problem N of the problem set.
 */
import { describe, expect, it } from "vitest";
import { LATIN, LATIN_NO_J, codes, denseRanks, keyRanks, lettersOnly, mixedAlphabet } from "./alphabet";
import { extendedEuclid, gcd, mod, modInverse, phi, solveLinear, units } from "./modular";
import {
  columnLengths,
  columnarDecrypt,
  columnarEncrypt,
  composePermutations,
  doubleColumnarDecrypt,
  doubleColumnarEncrypt,
  inversePermutation,
  myszkowskiDecrypt,
  myszkowskiEncrypt,
  permuteBlock,
  permuteBlocks,
  railFenceDecrypt,
  railFenceEncrypt,
  redefenceDecrypt,
  redefenceEncrypt,
  rowColumnDecrypt,
  rowColumnEncrypt,
  rowColumnKeyCount,
  spiralFromTopRight,
  writeByColumns,
  zigzagLines,
} from "./transposition";
import { RICHELIEU_HOLES, RICHELIEU_TABLE, coverage, grilleDecrypt, grilleEncrypt, isValidGrille, orientations } from "./cardano";
import {
  affineAlphabet,
  affineCollisions,
  affineDecrypt,
  affineDecryptNum,
  affineEncrypt,
  affineEncryptNum,
  affineKeyCount,
  affineKeysFromPairs,
  affineMultiplierCandidates,
  atbash,
  bruteForceEffort,
  caesarCompose,
  caesarDecrypt,
  caesarEncrypt,
  caesarInverseShift,
  caesarKeyFromPair,
  correspondences,
  equalityPattern,
  firstCollision,
  inverseTable,
  isBijection,
  samePattern,
  substitute,
  unsubstitute,
} from "./substitution";
import {
  checkerboard,
  checkerboardDecrypt,
  checkerboardEncrypt,
  checkerboardLabels,
  nihilistDecrypt,
  nihilistEncrypt,
  polybiusDecrypt,
  polybiusEncrypt,
  square,
} from "./fractionation";
import { GRANDPRE_ROWS, grandpreDecrypt, homophones, missingLetters } from "./homophonic";
import {
  fourSquareDecrypt,
  fourSquareEncrypt,
  playfairDecrypt,
  playfairDecryptSteps,
  playfairEncrypt,
  playfairEncryptSteps,
  playfairPairs,
  playfairSquare,
  rows5,
} from "./playfair";
import {
  autokeyDecrypt,
  autokeyEncrypt,
  beaufort,
  extendKey,
  minimalPeriod,
  shiftsFromPair,
  tabulaRecta,
  vigenereDecrypt,
  vigenereEncrypt,
  vigenereRestartPerFragment,
} from "./vigenere";
import { adfgxDecrypt, adfgxEncrypt, adfgxSquare } from "./adfgvx";
import { crackCaesar, letterCounts, rankByFrequency } from "./frequency";

const sp = (s: string) => s.replace(/\s+/g, "");

describe("modular arithmetic (T2 s.110–111)", () => {
  it("3⁻¹ ≡ 9 (mod 26), 5⁻¹ ≡ 21 (mod 26)", () => {
    expect(modInverse(3, 26)).toBe(9);
    expect(modInverse(5, 26)).toBe(21);
    expect(modInverse(2, 26)).toBeNull();
  });
  it("extended Euclid gives a·x + n·y = d on every pair, and the table ends with r1 = 0", () => {
    for (let a = 0; a < 60; a++)
      for (let n = 1; n < 60; n++) {
        const { d, x, y, rows } = extendedEuclid(a, n);
        expect(d).toBe(gcd(a, n));
        expect(a * x + n * y).toBe(d);
        expect(rows.at(-1)!.r1).toBe(0);
      }
  });
  it("invariant on every row: a·x0 + n·y0 = r0 and a·x1 + n·y1 = r1", () => {
    const a = 17;
    const n = 26;
    for (const r of extendedEuclid(a, n).rows) {
      expect(a * r.x0 + n * r.y0).toBe(r.r0);
      expect(a * r.x1 + n * r.y1).toBe(r.r1);
    }
  });
  it("φ(26) = 12 invertible multipliers (T2 s.46)", () => {
    expect(units(26)).toEqual([1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]);
    expect(phi(26)).toBe(12);
  });
  it("mod of negatives", () => {
    expect(mod(-8, 26)).toBe(18);
    expect(solveLinear(2, 10, 26)).toEqual([5, 18]);
  });
});

describe("keys and alphabets", () => {
  it("ZEBRAS → 6 3 2 4 1 5 (T2 s.16), STRIPE → 5 6 4 2 3 1 (T2 s.26), CASH → 2 1 4 3 (T2 s.14), VICTORY → 6 2 1 5 3 4 7 (MT s.107)", () => {
    expect(keyRanks("ZEBRAS")).toEqual([6, 3, 2, 4, 1, 5]);
    expect(keyRanks("STRIPE")).toEqual([5, 6, 4, 2, 3, 1]);
    expect(keyRanks("CASH")).toEqual([2, 1, 4, 3]);
    expect(keyRanks("VICTORY")).toEqual([6, 2, 1, 5, 3, 4, 7]);
  });
  it("TOMATO → 4 3 2 1 4 3 (T2 s.19)", () => {
    expect(denseRanks("TOMATO")).toEqual([4, 3, 2, 1, 4, 3]);
  });
  it("mixed alphabets: ZEBRAS (T2 s.33), MARTOR (T2 s.38)", () => {
    expect(mixedAlphabet("ZEBRAS")).toBe("ZEBRASCDFGHIJKLMNOPQTUVWXY");
    expect(mixedAlphabet("MARTOR")).toBe("MARTOBCDEFGHIJKLNPQSUVWXYZ");
  });
});

describe("transposition (T2 s.8–28, MT s.9–28)", () => {
  it("block permutation (2 1 3): FLOARE_ALBASTRA → LFORAEA_LABSRTA (T2 s.9)", () => {
    expect(permuteBlocks("FLOARE_ALBASTRA", [2, 1, 3])).toBe("LFORAEA_LABSRTA");
  });
  it("Rail Fence on 2 lines, starting on the bottom line (T2 s.13)", () => {
    const t = lettersOnly("an example of transposition");
    expect(zigzagLines(t, 2, 2)).toEqual(["NXMLOTASOIIN", "AEAPEFRNPSTO"]);
    expect(railFenceEncrypt(t, 2, 2)).toBe("NXMLOTASOIINAEAPEFRNPSTO");
    expect(railFenceDecrypt("NXMLOTASOIINAEAPEFRNPSTO", 2, 2)).toBe(t);
  });
  it("Redefence, key CASH, r = 1 (MT s.14)", () => {
    const t = lettersOnly("I started out with nothing, and I still have most of it");
    const c = sp("STDWT TINIL HMSII EIHDL OTAUN GTVOT ROTHO NASIA ETF");
    expect(redefenceEncrypt(t, "CASH")).toBe(c);
    expect(redefenceDecrypt(c, "CASH")).toBe(t);
  });
  it("route cipher: written by columns in 3 rows, spiral from the top-right (MT s.15)", () => {
    const grid = writeByColumns("WEAREDISCOVEREDFLEEATONCE" + "JX", 3);
    expect(grid.map((r) => r.join(""))).toEqual(["WRIORFEOE", "EESVELANJ", "ADCEDETCX"]);
    expect(spiralFromTopRight(grid)).toBe("EJXCTEDECDAEWRIORFEONALEVSE");
  });
  const WE = "WEAREDISCOVEREDFLEEATONCE";
  it("columnar ZEBRAS, regular with QKJEU (MT s.17)", () => {
    expect(columnarEncrypt(WE, "ZEBRAS", "QKJEU")).toBe(sp("EVLNE ACDTK ESEAQ ROFOJ DEECU WIREE"));
  });
  it("columnar ZEBRAS, irregular (MT s.18) and decryption with N = 25 = 4·6 + 1 (T2 s.18)", () => {
    const c = sp("EVLNA CDTES EAROF ODEEC WIREE");
    expect(columnarEncrypt(WE, "ZEBRAS")).toBe(c);
    expect(columnLengths(25, 6)).toEqual([5, 4, 4, 4, 4, 4]);
    expect(columnarDecrypt(c, "ZEBRAS")).toBe(WE);
  });
  it("Myszkowski TOMATO (T2 s.19, MT s.19)", () => {
    expect(myszkowskiEncrypt(WE, "TOMATO")).toBe("ROFOACDTEDSEEEACWEIVRLENE");
    expect(myszkowskiDecrypt("ROFOACDTEDSEEEACWEIVRLENE", "TOMATO")).toBe(WE);
  });
  it("double transposition ZEBRAS then STRIPE (MT s.26)", () => {
    const { first, second } = doubleColumnarEncrypt(WE, "ZEBRAS", "STRIPE");
    expect(first).toBe(sp("EVLNA CDTES EAROF ODEEC WIREE"));
    expect(second).toBe(sp("CAEEN SOIAE DRLEF WEDRE EVTOC"));
    expect(doubleColumnarDecrypt(second, "ZEBRAS", "STRIPE")).toBe(WE);
  });
  it("rows and columns: columns 3,1,4,2,5, rows 6,2,4,1,5,3 (MT s.28)", () => {
    const r = rowColumnEncrypt(lettersOnly("nu lasa pe maine ce poti face azi").toLowerCase(), [3, 1, 4, 2, 5], [6, 2, 4, 1, 5, 3]);
    expect(r.colsSorted.map((x) => x.join(""))).toEqual(["uanls", "pmaea", "nciee", "oiptf", "caaez", "__i__"]);
    expect(r.rowsSorted.map((x) => x.join(""))).toEqual(["oiptf", "pmaea", "__i__", "nciee", "caaez", "uanls"]);
    expect(r.cipher).toBe("op_ncuim_caapaiiante_eelfa_ezs");
    expect(rowColumnDecrypt(r.cipher, [3, 1, 4, 2, 5], [6, 2, 4, 1, 5, 3])).toBe("nulasapemainecepotifaceazi");
    expect(rowColumnKeyCount(6, 5)).toBe(86400n);
  });
  it("P.8: π = (3,1,4,2) on DATA, inverse (2,4,1,3), one changed letter moves one position", () => {
    expect(permuteBlock("DATA", [3, 1, 4, 2])).toBe("TDAA");
    expect(inversePermutation([3, 1, 4, 2])).toEqual([2, 4, 1, 3]);
    expect(permuteBlock("TDAA", [2, 4, 1, 3])).toBe("DATA");
    expect(permuteBlock("RATA", [3, 1, 4, 2])).toBe("TRAA");
  });
  it("composition of two block permutations equals σ(i) = π(ρ(i))", () => {
    const pi = [2, 3, 4, 1];
    const rho = [3, 1, 4, 2];
    expect(permuteBlock(permuteBlock("ABCD", pi), rho)).toBe(permuteBlock("ABCD", composePermutations(pi, rho)));
  });
});

describe("Cardano grille, Richelieu example (MT s.21–24, T2 s.20–24)", () => {
  it("the card covers every cell exactly once", () => {
    expect(isValidGrille(RICHELIEU_HOLES, 6)).toBe(true);
    expect(coverage(RICHELIEU_HOLES, 6).flat().every((v) => v === 1)).toBe(true);
  });
  it("the second orientation matches the figure on MT s.24", () => {
    expect(orientations(RICHELIEU_HOLES, 6)[1]).toEqual([
      [1, 2], [1, 5], [2, 3], [3, 0], [3, 5], [4, 2], [4, 4], [5, 1], [5, 5],
    ]);
  });
  it("groups MNS_TA_AN, _F_MPTNIL, ICSUEETOA as on MT s.23–24; the fourth is EEUAONRO_", () => {
    const { groups, cipher } = grilleEncrypt(RICHELIEU_TABLE, RICHELIEU_HOLES, 6);
    expect(groups).toEqual(["MNS_TA_AN", "_F_MPTNIL", "ICSUEETOA", "EEUAONRO_"]);
    expect(cipher).toBe("MNS_TA_AN_F_MPTNILICSUEETOAEEUAONRO_");
    expect(grilleDecrypt(cipher, RICHELIEU_HOLES, 6)).toBe(RICHELIEU_TABLE);
  });
  it("erratum MT s.24: the fourth group is printed EEUAOURO_; cell (3, 6) of the table holds N, not U", () => {
    const fourth = orientations(RICHELIEU_HOLES, 6)[3];
    expect(fourth[5]).toEqual([2, 5]);
    expect(RICHELIEU_TABLE[2 * 6 + 5]).toBe("N");
    // Letter counts: the table has 4 N and 2 U; the printed ciphertext has 3 N and 3 U.
    const count = (s: string, ch: string) => [...s].filter((c) => c === ch).length;
    const printed = "MNS_TA_AN_F_MPTNILICSUEETOAEEUAOURO_";
    expect([count(RICHELIEU_TABLE, "N"), count(RICHELIEU_TABLE, "U")]).toEqual([4, 2]);
    expect([count(printed, "N"), count(printed, "U")]).toEqual([3, 3]);
  });
  it("a card with a hole and its rotated copy is rejected", () => {
    expect(isValidGrille([[0, 0], [0, 5]], 6)).toBe(false);
  });
});

describe("monoalphabetic substitution (T2 s.33–46, MT s.38–45)", () => {
  it("MARTOR: STUDENT → QSUTOJS (MT s.38)", () => {
    const alpha = mixedAlphabet("MARTOR");
    expect(substitute("STUDENT", alpha)).toBe("QSUTOJS");
    expect(unsubstitute("QSUTOJS", alpha)).toBe("STUDENT");
  });
  it("Atbash is its own inverse, c = 25 − m (T2 s.34)", () => {
    expect(atbash("ABZ")).toBe("ZYA");
    expect(atbash(atbash("CRIPTOGRAFIE"))).toBe("CRIPTOGRAFIE");
  });
  it("ROT13 twice is the identity (T2 s.35)", () => {
    expect(caesarEncrypt(caesarEncrypt("ZEBRA", 13), 13)).toBe("ZEBRA");
  });
  it("affine (3, 5): table of T2 s.44 and PRIMAVARATARZIE → YEDPFQFEFKFECDR (MT s.44)", () => {
    expect(Array.from({ length: 26 }, (_, x) => affineEncryptNum(x, 3, 5))).toEqual([
      5, 8, 11, 14, 17, 20, 23, 0, 3, 6, 9, 12, 15, 18, 21, 24, 1, 4, 7, 10, 13, 16, 19, 22, 25, 2,
    ]);
    expect(affineAlphabet(3, 5)).toBe("FILORUXADGJMPSVYBEHKNQTWZC");
    expect(affineEncrypt("PRIMAVARATARZIE", 3, 5)).toBe("YEDPFQFEFKFECDR");
  });
  it("affine decryption with 9(y − 5): column values of MT s.45", () => {
    expect([24, 4, 3, 15].map((y) => 9 * (y - 5))).toEqual([171, -9, -18, 90]);
    expect(affineDecrypt("YEDPFQFEFKFECDR", 3, 5)).toBe("PRIMAVARATARZIE");
    expect(affineDecryptNum(24, 3, 5)).toBe(15);
  });
  it("10x + 1 sends A and N to B and never produces O (MT s.45)", () => {
    expect(affineCollisions(10, 1).get("B")).toEqual(["A", "N"]);
    expect(affineAlphabet(10, 1).includes("O")).toBe(false);
  });
  it("312 keys (T2 s.46)", () => expect(affineKeyCount()).toBe(312));
});

describe("fractionation (T2 s.47–65, MT s.50–64)", () => {
  it("Polybius without W: MERGEM ACASA → CCAEDCBBAECCAAACAADDAA (MT s.50–51)", () => {
    const sq = square("ABCDEFGHIJKLMNOPQRSTUVXYZ", "ABCDE");
    expect(polybiusEncrypt("MERGEMACASA", sq)).toBe("CCAEDCBBAECCAAACAADDAA");
    expect(polybiusDecrypt("CCAEDCBBAECCAAACAADDAA", sq)).toBe("MERGEMACASA");
  });
  const simple = square(mixedAlphabet("SIMPLE", LATIN_NO_J, { J: "I" }), "12345");
  it("Nihilist square SIMPLE (T2 s.56) and THEE → 65 55 32 75 (T2 s.57)", () => {
    expect(simple.cells).toBe("SIMPLEABCDFGHKNOQRTUVWXYZ");
    expect(nihilistEncrypt("THEE", "EASY", simple)).toEqual([65, 55, 32, 75]);
  });
  it("Nihilist, whole text: Y + Y = 108 is kept three-digit (T2 s.55); MT s.57 writes 08", () => {
    const c = nihilistEncrypt("THEEARLYBIRD", "EASY", simple);
    expect(c).toEqual([65, 55, 32, 75, 43, 65, 26, 108, 44, 34, 54, 79]);
    expect(nihilistDecrypt(c, "EASY", simple)).toBe("THEEARLYBIRD");
  });
  const clocks = "CLOCKS_WILL_RUN_MORE_QUICKLY_DURING_FREE_TIME";
  it("checkerboard, prefixes 1 2 3, key MURPHY (MT s.61)", () => {
    const b = checkerboard("MURPHY_" + "ABCDEFGIJKLNOQSTVWXZ" + "0123456789", [1, 2, 3]);
    expect(b.top).toEqual(["M", null, null, null, "U", "R", "P", "H", "Y", "_"]);
    const c = sp("12202 21219 24927 17202 09542 19022 51492 34171 21920 89134 51721 16915 51414 92517 014");
    expect(checkerboardEncrypt(clocks, b)).toBe(c);
    expect(checkerboardDecrypt(c, b)).toBe(clocks);
  });
  it("checkerboard, columns PLAYWRIGHT, prefixes 1 3 8 (MT s.64): Y is 4, not 34", () => {
    const labels = checkerboardLabels("PLAYWRIGHT");
    expect(labels).toEqual([6, 5, 1, 0, 9, 7, 4, 2, 3, 8]);
    const b = checkerboard("MURPHY_" + "ABCDEFGIJKLNOQSTVWXZ" + "0123456789", [1, 3, 8], labels);
    const ours = checkerboardEncrypt(clocks, b);
    const slide = sp("11363 11118 39232 12363 62053 52631 01923 05121 11836 34210 50123 51421 70191 92371 2619");
    expect(ours.length).toBe(73);
    expect(slide.length).toBe(74);
    // The slide differs only by one extra "3" before the code of Y in QUICKLY.
    const i = ours.indexOf("1836" + "4" + "2");
    expect(slide).toBe(ours.slice(0, i + 4) + "3" + ours.slice(i + 4));
    expect(checkerboardDecrypt(slide, b)).toContain("QUICKLV");
    expect(checkerboardDecrypt(ours, b)).toBe(clocks);
  });
});

describe("homophonic substitution, Grandpré (MT s.68–70)", () => {
  const c = "72 98 26 12 32 82 19 92 39 56 89 20 70 41 69 72 53 58 40 36 72 98 23 02 44 31 58 83 05 19 29 76 80 96".split(" ");
  it("the ciphertext of MT s.70 decrypts to the plaintext", () => {
    expect(grandpreDecrypt(c, GRANDPRE_ROWS)).toBe(lettersOnly("happiness is good health and a bad memory"));
  });
  it("every letter of A–Z is in the table and E has many homophones", () => {
    expect(missingLetters(GRANDPRE_ROWS)).toEqual([]);
    expect(GRANDPRE_ROWS.map((r) => r[0]).join("")).toBe("REGULATORY");
    expect(homophones(GRANDPRE_ROWS, "E").length).toBe(13);
  });
});

describe("Playfair (T2 s.72–81, MT s.73–78; P.13)", () => {
  it("MURPHY square (T2 s.77)", () => {
    expect(rows5(playfairSquare("MURPHY"))).toEqual(["MURPH", "YABCD", "EFGIK", "LNOQS", "TVWXZ"]);
  });
  const clocks = "clocks will run more quickly during free time";
  it("bigrams (MT s.77) and the corrected ciphertext", () => {
    expect(playfairPairs(clocks).join(" ")).toBe("CL OC KS WI LX LR UN MO RE QU IC KL YD UR IN GF RE ET IM EX");
    expect(playfairEncryptSteps(clocks, "MURPHY").map((s) => s.out).join(" ")).toBe(
      "YQ QB SZ XG QT OM AV RL MG NP QI ES AY RP FQ IG MG LM EP IT",
    );
    expect(playfairEncrypt(clocks, "MURPHY")).toBe("YQQBSZXGQTOMAVRLMGNPQIESAYRPFQIGMGLMEPIT");
  });
  it("erratum MT s.77–78: the table prints RE → GM (first RE) and IN → QF; the rectangle rule gives MG and FQ", () => {
    const printed = "YQ QB SZ XG QT OM AV RL GM NP QI ES AY RP QF IG MG LM EP IT".split(" ");
    const ours = playfairEncryptSteps(clocks, "MURPHY").map((s) => s.out);
    const diff = ours.flatMap((o, i) => (o === printed[i] ? [] : [`${playfairPairs(clocks)[i]}:${printed[i]}→${o}`]));
    expect(diff).toEqual(["RE:GM→MG", "IN:QF→FQ"]);
    // The same pair RE is printed as MG the second time (FREE), as the rule requires.
    expect(printed[16]).toBe("MG");
  });
  it("decryption keeps the padding X (MT s.78)", () => {
    expect(playfairDecrypt("YQQBSZXGQTOMAVRLMGNPQIESAYRPFQIGMGLMEPIT", "MURPHY")).toBe("CLOCKSWILXLRUNMOREQUICKLYDURINGFREETIMEX");
  });
  it("the four E's become G, G, L, I (MT s.78 prints M, G, L, I, from the RE → GM slip)", () => {
    const steps = playfairEncryptSteps(clocks, "MURPHY");
    const eOut: string[] = [];
    for (const s of steps) [...s.pair].forEach((ch, k) => ch === "E" && eOut.push(s.out[k]));
    expect(eOut).toEqual(["G", "G", "L", "I"]);
  });
  it("rule examples of MT s.75–76 in the MURPHY square: FG→GI, OS→QL, SO→LQ, PI→CQ, IX→QP, XI→PQ, GS→KO, SG→OK", () => {
    const one = (p: string) => playfairEncrypt(p, "MURPHY");
    expect(["FG", "OS", "SO", "PI", "IX", "XI", "GS", "SG"].map(one)).toEqual(["GI", "QL", "LQ", "CQ", "QP", "PQ", "KO", "OK"]);
  });
  it("P.13: MONARCHY, BALLOON → BA LX LO ON → IBSUPMNA", () => {
    expect(rows5(playfairSquare("MONARCHY"))).toEqual(["MONAR", "CHYBD", "EFGIK", "LPQST", "UVWXZ"]);
    expect(playfairPairs("BALLOON")).toEqual(["BA", "LX", "LO", "ON"]);
    expect(playfairEncryptSteps("BALLOON", "MONARCHY").map((s) => `${s.pair}:${s.out}:${s.rule}`)).toEqual([
      "BA:IB:column",
      "LX:SU:rectangle",
      "LO:PM:rectangle",
      "ON:NA:row",
    ]);
    expect(playfairDecrypt("IBSUPMNA", "MONARCHY")).toBe("BALXLOON");
  });
  it("padding with Q when the doubled or lone letter is X", () => {
    expect(playfairPairs("XXA")).toEqual(["XQ", "XA"]);
    expect(playfairPairs("ABX")).toEqual(["AB", "XQ"]);
  });
  it("decrypt steps record the inverse rules", () => {
    expect(playfairDecryptSteps("IBSUPMNA", "MONARCHY").map((s) => s.rule)).toEqual(["column", "rectangle", "rectangle", "row"]);
  });
});

describe("four-square, MURPHY and EXAMPLE (MT s.86–88)", () => {
  const clocks = "clocks will run more quickly during free time";
  it("squares and ciphertext", () => {
    expect(rows5(playfairSquare("EXAMPLE"))).toEqual(["EXAMP", "LBCDF", "GHIKN", "OQRST", "UVWYZ"]);
    const { pairs, out } = fourSquareEncrypt(clocks, "MURPHY", "EXAMPLE");
    expect(pairs.join(" ")).toBe("CL OC KS WI LL RU NM OR EQ UI CK LY DU RI NG FR EE TI ME");
    expect(out.join(" ")).toBe("MI GM BT XB EG SQ FI FS MT QF HC IU HS QB FC AO HP QD KX");
    expect(fourSquareDecrypt(out.join(""), "MURPHY", "EXAMPLE")).toBe(lettersOnly(clocks));
  });
});

describe("Vigenère and relatives (T2 s.90–101, MT s.92–100)", () => {
  it("BATTISTA: ASIMPLEEXAMPLE → BSBFXDXEYAFITW (T2 s.94–95)", () => {
    expect(extendKey("BATTISTA", 14)).toBe("BATTISTABATTIS");
    expect(vigenereEncrypt("ASIMPLEEXAMPLE", "BATTISTA")).toBe("BSBFXDXEYAFITW");
    expect(vigenereDecrypt("BSBFXDXEYAFITW", "BATTISTA")).toBe("ASIMPLEEXAMPLE");
  });
  it("FOCAR: NUPOTVENIAZI → SIROKASPIREW (MT s.98)", () => {
    expect(codes("FOCAR")).toEqual([5, 14, 2, 0, 17]);
    expect(vigenereEncrypt("NUPOTVENIAZI", "FOCAR")).toBe("SIROKASPIREW");
  });
  it("Autokey COVOR: AVENITTOAMNA → CJZBZTOSNUGT (MT s.100)", () => {
    expect(autokeyEncrypt("AVENITTOAMNA", "COVOR")).toBe("CJZBZTOSNUGT");
    expect(autokeyDecrypt("CJZBZTOSNUGT", "COVOR")).toBe("AVENITTOAMNA");
  });
  it("Beaufort is reciprocal (T2 s.99)", () => {
    expect(beaufort(beaufort("CRIPTOGRAFIE", "CHEIE"), "CHEIE")).toBe("CRIPTOGRAFIE");
  });
  it("tabula recta row 1 is the alphabet shifted by one (T2 s.91)", () => {
    expect(tabulaRecta()[1]).toBe("BCDEFGHIJKLMNOPQRSTUVWXYZA");
    expect(tabulaRecta()[25][25]).toBe("Y");
  });
});

describe("ADFGX, FAILURE and VICTORY (MT s.105–108)", () => {
  it("square, fractionation and ciphertext", () => {
    const sq = adfgxSquare("FAILURE");
    expect(sq.cells).toBe("FAILUREBCDGHKMNOPQSTVWXYZ");
    const r = adfgxEncrypt("Trying is the first step to failing", sq, "VICTORY");
    expect(r.fractionated).toBe("GXDAXGAFFXFAAFGGGXFDDDAAAFDAGGGXGGGXDDGDGXGAAAADAFAGAFFXFA");
    expect(r.cipher).toBe(sp("DXGAG DAGXF GAGDA AAXAF FGDAF GADDG GDFAF XAXGA AGFGD GXGFF AFDAG XAX"));
    expect(adfgxDecrypt(r.cipher, sq, "VICTORY").plain).toBe("TRYINGISTHEFIRSTSTEPTOFAILING");
  });
});

describe("frequency analysis", () => {
  it("a Caesar shift moves the histogram, it does not change it", () => {
    const t = "ATACAMLAZORI";
    const c = caesarEncrypt(t, 7);
    const a = letterCounts(t);
    const b = letterCounts(c);
    for (let i = 0; i < 26; i++) expect(b[(i + 7) % 26]).toBe(a[i]);
  });
  it("cracks a Caesar ciphertext of a Romanian sentence", () => {
    const plain = lettersOnly("Mâine dimineață plecăm spre munte cu toată echipa de la facultate");
    const best = crackCaesar(caesarEncrypt(plain, 11))[0];
    expect(best.shift).toBe(11);
    expect(best.plain).toBe(plain);
  });
  it("rank by frequency", () => {
    expect(rankByFrequency("QXQQY")[0]).toEqual({ letter: "Q", count: 3 });
  });
});

// ── The problem set: every solved problem (P.1–P.15) ────────────────────────

describe("problem set, solved problems", () => {
  it("P.1: XYZAB, k = 5 → CDEFG, inverse shift 21, D(c) = c + 5 gives H", () => {
    expect(codes("XYZAB")).toEqual([23, 24, 25, 0, 1]);
    expect(caesarEncrypt("XYZAB", 5)).toBe("CDEFG");
    expect(caesarInverseShift(5)).toBe(21);
    expect(caesarEncrypt("CDEFG", 21)).toBe("XYZAB");
    expect(caesarEncrypt("C", 5)).toBe("H");
  });
  it("P.2: X↦C gives k = 5; B↦G, M↦R agree; XJHWJY → SECRET; Z↦E fits, Z↦F needs 6", () => {
    expect(caesarKeyFromPair("X", "C")).toBe(5);
    expect(caesarEncrypt("BM", 5)).toBe("GR");
    expect(caesarDecrypt("XJHWJY", 5)).toBe("SECRET");
    expect(caesarKeyFromPair("Z", "E")).toBe(5);
    expect(caesarKeyFromPair("Z", "F")).toBe(6);
  });
  it("P.3: keys 9 and 20 → 3, AZ → DC; 676 pairs, 26 maps, 26 pairs each; (7, 19) is the identity", () => {
    expect(caesarCompose(9, 20)).toBe(3);
    expect(caesarEncrypt("AZ", caesarCompose(9, 20))).toBe("DC");
    expect(26 * 26).toBe(676);
    expect(caesarCompose(7, 19)).toBe(0);
  });
  it("P.4: worst 26, average 13,5; D = 3 from A needs k = 3, from B k = 2", () => {
    expect(bruteForceEffort(26)).toEqual({ worst: 26, average: 13.5 });
    expect(caesarKeyFromPair("A", "D")).toBe(3);
    expect(caesarKeyFromPair("B", "D")).toBe(2);
  });
  it("P.5: E = (2,0,2,1) collides on 0 and 2; F = (2,0,3,1) is a bijection with inverse (1,3,0,2)", () => {
    expect(isBijection([2, 0, 2, 1])).toBe(false);
    expect(firstCollision([2, 0, 2, 1])).toEqual([0, 2]);
    expect(isBijection([2, 0, 3, 1])).toBe(true);
    expect(inverseTable([2, 0, 3, 1])).toEqual([1, 3, 0, 2]);
  });
  it("P.6: B with k = 4 → F; F → G in transit; Bob decrypts C", () => {
    expect(caesarEncrypt("B", 4)).toBe("F");
    expect(caesarDecrypt("G", 4)).toBe("C");
  });
  it("P.7: QXQQY has pattern 1,2,1,1,3; only ABAAC fits; A↦Q, B↦X, C↦Y", () => {
    expect(equalityPattern("QXQQY")).toEqual([1, 2, 1, 1, 3]);
    expect(["ABAAC", "ABABC", "CDCDE"].filter((c) => samePattern(c, "QXQQY"))).toEqual(["ABAAC"]);
    expect(correspondences("ABAAC", "QXQQY")).toEqual([["A", "Q"], ["B", "X"], ["C", "Y"]]);
  });
  it("P.9: (2,3) invalid, A and N → D; (5,3) valid, 5⁻¹ = 21, AZ → DY → AZ", () => {
    expect(gcd(2, 26)).toBe(2);
    expect(affineEncrypt("AN", 2, 3)).toBe("DD");
    expect(modInverse(5, 26)).toBe(21);
    expect(affineEncrypt("AZ", 5, 3)).toBe("DY");
    expect(21 * (24 - 3)).toBe(441);
    expect(affineDecrypt("DY", 5, 3)).toBe("AZ");
  });
  it("P.10: A↦D, C↦N give b = 3, a ∈ {5, 18}, only (5, 3) valid; with N↦Q 12 keys", () => {
    expect(affineMultiplierCandidates("A", "D", "C", "N")).toEqual([5, 18]);
    expect(affineKeysFromPairs([["A", "D"], ["C", "N"]])).toEqual([[5, 3]]);
    expect(affineEncrypt("B", 5, 3)).toBe("I");
    expect(affineKeysFromPairs([["A", "D"], ["N", "Q"]]).length).toBe(12);
  });
  it("P.11: BCD on ABCDE → BDFEG; restarting the key per fragment gives BDDFH", () => {
    expect(vigenereEncrypt("ABCDE", "BCD")).toBe("BDFEG");
    expect(vigenereRestartPerFragment(["AB", "CDE"], "BCD")).toBe("BDDFH");
    expect(vigenereEncrypt("CDE", "BCD", 2)).toBe("FEG");
  });
  it("P.12: AAAAAA ↦ DBFDBF: shifts 3,1,5,3,1,5, period 3, key DBF, TEST → WFXW; DBFDBFA has period 7", () => {
    const s = shiftsFromPair("AAAAAA", "DBFDBF");
    expect(s).toEqual([3, 1, 5, 3, 1, 5]);
    expect(minimalPeriod(s)).toBe(3);
    expect(vigenereEncrypt("TEST", "DBF")).toBe("WFXW");
    expect(vigenereEncrypt("AAAAAA", "DBFDBFA")).toBe("DBFDBF");
    expect(minimalPeriod(codes("DBFDBFA"))).toBe(7);
  });
  it("P.14: SECRET with LUNA → DYPRPN", () => {
    expect(extendKey("LUNA", 6)).toBe("LUNALU");
    expect(vigenereEncrypt("SECRET", "LUNA")).toBe("DYPRPN");
    expect(vigenereDecrypt("DYPRPN", "LUNA")).toBe("SECRET");
  });
  it("P.15: ADFGX with SECRET and MARS: ATACA → DAAXDAAFDA → AAADDDAAXF", () => {
    const sq = adfgxSquare("SECRET");
    expect(sq.cells).toBe("SECRTABDFGHIKLMNOPQUVWXYZ");
    const r = adfgxEncrypt("ATACA", sq, "MARS");
    expect(r.fractionated).toBe("DAAXDAAFDA");
    expect(r.cipher).toBe("AAADDDAAXF");
    const d = adfgxDecrypt("AAADDDAAXF", sq, "MARS");
    expect(d.lengths).toEqual([3, 3, 2, 2]);
    expect(d.fractionated).toBe("DAAXDAAFDA");
    expect(d.plain).toBe("ATACA");
  });
  it("LATIN sanity", () => expect(LATIN.length).toBe(26));
});
