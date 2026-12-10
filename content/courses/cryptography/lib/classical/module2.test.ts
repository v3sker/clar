/**
 * Module 2: every computed answer key in m2-quiz and m2-exercises, and every
 * value typed into the lessons, recomputed with ../classical.
 * The exercise data are new numbers chosen for this course; the professor's
 * unsolved evaluation variants (V1–V4) get no answer keys (PEDAGOGY §3.5).
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { LATIN_NO_J, denseRanks, lettersOnly, mixedAlphabet } from "./alphabet";
import { modInverse, phi } from "./modular";
import { columnLengths, columnarEncrypt, permuteBlock, inversePermutation, railFenceEncrypt, rowColumnKeyCount, zigzagLines, redefenceEncrypt, doubleColumnarEncrypt, myszkowskiEncrypt, rowColumnEncrypt } from "./transposition";
import {
  affineEncrypt,
  affineKeyCount,
  affineKeysFromPairs,
  affineMultiplierCandidates,
  bruteForceEffort,
  caesarCompose,
  caesarDecrypt,
  caesarEncrypt,
  caesarInverseShift,
  caesarKeyFromPair,
  firstCollision,
  inverseTable,
  samePattern,
  substitute,
  tuplesPerTransformation,
} from "./substitution";
import { checkerboard, checkerboardDecrypt, checkerboardEncrypt, checkerboardLabels, nihilistEncrypt, polybiusEncrypt, square } from "./fractionation";
import { GRANDPRE_ROWS, bookDecrypt, grandpreDecrypt, homophones } from "./homophonic";
import { fourSquareEncrypt, playfairDecrypt, playfairEncrypt, playfairPairs } from "./playfair";
import { minimalPeriod, shiftsFromPair, vigenereDecrypt, vigenereEncrypt, vigenereRestartPerFragment } from "./vigenere";
import { adfgxDecrypt, adfgxEncrypt, adfgxSquare } from "./adfgvx";
import { RICHELIEU_HOLES, RICHELIEU_TABLE, grilleEncrypt } from "./cardano";
import { crackCaesar, rankByFrequency, repeatedSequences, REFERENCE_RO } from "./frequency";
import { extendedEuclid } from "./modular";

const dir = (f: string) => fileURLToPath(new URL(`../../modules/02-classical-ciphers/${f}`, import.meta.url));
const read = (f: string) => readFileSync(dir(f), "utf8");

type Q = { id: string; type: string; answer: unknown; options?: string[]; tags?: string[] };
type Quiz = { id: string; questions: Q[] };
const quiz = parse(read("quiz.ro.yaml")) as Quiz;
const exercises = parse(read("exercises.ro.yaml")) as Quiz;
const all = [...quiz.questions, ...exercises.questions];
const answer = (id: string) => {
  const q = all.find((x) => x.id === id);
  if (!q) throw new Error(`no question ${id}`);
  return q.answer;
};

const board1 = checkerboard("MURPHY_" + "ABCDEFGIJKLNOQSTVWXZ" + "0123456789", [1, 2, 3]);
const simple = square(mixedAlphabet("SIMPLE", LATIN_NO_J, { J: "I" }), "12345");

describe("m2-quiz answer keys", () => {
  it("transpositions", () => {
    expect(answer("columnar-encrypt")).toBe(columnarEncrypt("ATACAMLAZORI", "LUNA"));
    expect(answer("columnar-lengths")).toBe(columnLengths(31, 7).filter((l) => l === 5).length);
    expect(answer("myszkowski-ranks")).toBe(denseRanks("BANANA").join(" "));
    expect(answer("rail-fence")).toBe(railFenceEncrypt("ATACAMLAZORI", 3));
    expect(answer("cardano-holes")).toBe((8 * 8) / 4);
    expect(answer("row-column-keys")).toBe(Number(rowColumnKeyCount(4, 3)));
  });
  it("substitution", () => {
    expect(answer("keyword-alphabet")).toBe(substitute("CRIPTOGRAFIE", mixedAlphabet("SECRET")));
    const ic = quiz.questions.find((q) => q.id === "inj-collision")!;
    const [x, y] = firstCollision([1, 4, 3, 2, 4])!;
    expect(ic.options![ic.answer as number]).toBe(`${x} și ${y}`);
    expect(answer("inj-inverse")).toBe(inverseTable([2, 3, 1, 0])[1]);
    expect(answer("euclid-inverse-11")).toBe(modInverse(11, 26));
    expect(answer("affine-keycount")).toBe(affineKeyCount());
    expect(phi(26) * 26).toBe(312);
  });
  it("fractionation and homophones", () => {
    expect(answer("polybius-encrypt")).toBe(polybiusEncrypt("CASA", square("ABCDEFGHIJKLMNOPQRSTUVXYZ", "ABCDE")));
    expect(answer("nihilist-sum")).toBe(nihilistEncrypt("CRIPTA", "LUNA", simple)[1]);
    expect(answer("checkerboard-decode")).toBe(checkerboardDecrypt("651714251421", board1));
    expect(checkerboardEncrypt("PRIETEN", board1)).toBe("651714251421");
    expect(answer("grandpre-decode")).toBe(grandpreDecrypt("39 06 15 00 19 07".split(" "), GRANDPRE_ROWS));
  });
  it("frequency questions (problem 7 variants)", () => {
    const pc = quiz.questions.find((q) => q.id === "pattern-candidate")!;
    const fits = pc.options!.filter((o) => samePattern(o, "KWKPW"));
    expect(fits).toEqual([pc.options![pc.answer as number]]);
    expect(answer("pattern-freq")).toBe(rankByFrequency("DKDDRDKD")[0].count / 8);
  });
});

describe("m2-exercises answer keys (new data)", () => {
  it("Caesar (problems 1–4, 6)", () => {
    expect(answer("caesar-encrypt")).toBe(caesarEncrypt("LUNA", 9));
    expect(answer("caesar-inverse")).toBe(caesarInverseShift(23));
    expect(answer("caesar-key-pair")).toBe(caesarKeyFromPair("S", "Y"));
    expect(caesarEncrypt("SOARE", 6)).toBe("YUGXK");
    expect(answer("caesar-pair-decrypt")).toBe(caesarDecrypt("YUGXK", caesarKeyFromPair("S", "Y")));
    expect(answer("caesar-compose")).toBe(caesarCompose(17, 21));
    expect(answer("caesar-triples")).toBe(tuplesPerTransformation(4));
    expect(answer("brute-average")).toBe(bruteForceEffort(15).average);
    expect(answer("brute-even")).toBe(bruteForceEffort(4).average);
    expect(caesarEncrypt("R", 10)).toBe("B");
    expect(answer("integrity-bob")).toBe(caesarDecrypt(caesarEncrypt(caesarEncrypt("R", 10), -1), 10));
  });
  it("permutations (problem 8)", () => {
    expect(answer("perm-encrypt")).toBe(permuteBlock("ROMA", [3, 4, 2, 1]));
    expect(inversePermutation([2, 3, 1, 4])).toEqual([3, 1, 2, 4]);
    expect(answer("perm-decrypt")).toBe(permuteBlock("ERPA", inversePermutation([2, 3, 1, 4])));
    expect(permuteBlock("PERA", [2, 3, 1, 4])).toBe("ERPA");
  });
  it("affine (problems 9–10)", () => {
    expect(answer("affine-inverse")).toBe(modInverse(9, 26));
    expect(modInverse(8, 26)).toBeNull();
    expect(answer("affine-encrypt")).toBe(affineEncrypt("LAB", 5, 11));
    expect(affineMultiplierCandidates("A", "H", "C", "B")).toEqual([10, 23]);
    expect(affineKeysFromPairs([["A", "H"], ["C", "B"]])).toEqual([[23, 7]]);
    expect(answer("affine-key")).toBe(23);
    expect(answer("affine-key-count")).toBe(affineKeysFromPairs([["A", "K"], ["N", "X"]]).length);
  });
  it("Vigenère (problems 11, 12, 14)", () => {
    expect(answer("vigenere-align-wrong")).toBe(vigenereRestartPerFragment(["MA", "SINA"], "DOR"));
    expect(answer("vigenere-align-right")).toBe(vigenereEncrypt("MASINA", "DOR"));
    expect(shiftsFromPair("AAAAAAAA", "RAZERAZE")).toEqual([17, 0, 25, 4, 17, 0, 25, 4]);
    expect(answer("vigenere-period")).toBe(minimalPeriod(shiftsFromPair("AAAAAAAA", "RAZERAZE")));
    expect(answer("vigenere-period-encrypt")).toBe(vigenereEncrypt("LUME", "RAZE"));
    expect(answer("vigenere-encrypt")).toBe(vigenereEncrypt("CRIPTARE", "SUD"));
    expect(vigenereEncrypt("STUDENT", "NOR")).toBe("FHLQSEG");
    expect(answer("vigenere-decrypt")).toBe(vigenereDecrypt("FHLQSEG", "NOR"));
  });
  it("Playfair (problem 13) and ADFGX (problem 15)", () => {
    expect(playfairPairs("COMOARA")).toEqual(["CO", "MO", "AR", "AX"]);
    expect(answer("playfair-encrypt")).toBe(playfairEncrypt("COMOARA", "CHEIE"));
    expect(playfairEncrypt("PORT", "MARE")).toBe("UIES");
    expect(answer("playfair-decrypt")).toBe(playfairDecrypt("UIES", "MARE"));
    expect(adfgxSquare("TIGRU").cells).toBe("TIGRUABCDEFHKLMNOPQSVWXYZ");
    expect(answer("adfgx-encrypt")).toBe(adfgxEncrypt("PARC", adfgxSquare("TIGRU"), "ZEB").cipher);
    expect(adfgxEncrypt("NORD", adfgxSquare("VULPE"), "MAC").cipher).toBe("AGGGGGDD");
    expect(adfgxDecrypt("AGGGGGDD", adfgxSquare("VULPE"), "MAC").lengths).toEqual([3, 3, 2]);
    expect(answer("adfgx-decrypt")).toBe(adfgxDecrypt("AGGGGGDD", adfgxSquare("VULPE"), "MAC").plain);
  });
});

describe("quiz structure (PEDAGOGY §3)", () => {
  it("no answer key uses the professor's unsolved variants V1–V4", () => {
    const text = read("exercises.ro.yaml") + read("quiz.ro.yaml");
    for (const v of ["TAXI", "KHAH", "MARS", "TDEA", "INFORMAT", "BAKSXA", "BSLF", "GAAAGAGG", "HELLO", "CEGCEG", "ABCDEZ", "RXRRZ", "ZXWZX"])
      expect(text, v).not.toContain(v);
  });
  it("ids, sizes and exam tags", () => {
    expect(quiz.id).toBe("m2-quiz");
    expect(exercises.id).toBe("m2-exercises");
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const f of [quiz, exercises]) expect(f.questions.length).toBeLessThanOrEqual(25);
    expect(exercises.questions.every((q) => q.tags?.includes("exam"))).toBe(true);
  });
  it("every Check card in the lessons points to an existing question", () => {
    const ids = new Set([...quiz.questions.map((q) => `m2-quiz#${q.id}`), ...exercises.questions.map((q) => `m2-exercises#${q.id}`)]);
    for (const f of readdirSync(dir(".")).filter((x) => x.endsWith(".mdx")))
      for (const m of read(f).matchAll(/<Check q="([^"]+)"/g)) expect(ids.has(m[1]), `${f}: ${m[1]}`).toBe(true);
  });
});

/** Values typed into the MDX that a component does not compute. */
describe("values written in the lessons", () => {
  const has = (f: string, ...values: string[]) => {
    const text = read(f).replace(/\s+/g, " ");
    for (const v of values) expect(text, `${f} should contain ${v}`).toContain(v);
  };
  it("transposition", () => {
    const t = lettersOnly("an example of transposition");
    const [top, bottom] = zigzagLines(t, 2, 2);
    expect(top).toBe("NXMLOTASOIIN");
    expect(bottom).toBe("AEAPEFRNPSTO");
    has("transposition.ro.mdx", "·N·X·M·L·O·T·A·S·O·I·I·N", "A·E·A·P·E·F·R·N·P·S·T·O·");
    has("transposition.ro.mdx", redefenceEncrypt(lettersOnly("I started out with nothing, and I still have most of it"), "CASH"));
    has("transposition.ro.mdx", "TDAA", "LFORAEA_LABSRTA", "EJXCTEDECDAEWRIORFEONALEVSE");
    has("transposition.ro.mdx", columnarEncrypt("WEAREDISCOVEREDFLEEATONCE", "ZEBRAS"), columnarEncrypt("WEAREDISCOVEREDFLEEATONCE", "ZEBRAS", "QKJEU"));
    has("transposition.ro.mdx", myszkowskiEncrypt("WEAREDISCOVEREDFLEEATONCE", "TOMATO"));
  });
  it("cardano and multiple transposition", () => {
    has("cardano-grille.ro.mdx", grilleEncrypt(RICHELIEU_TABLE, RICHELIEU_HOLES, 6).cipher.replace(/_/g, "␣"), "EEUAONRO_");
    has("multiple-transposition.ro.mdx", doubleColumnarEncrypt("WEAREDISCOVEREDFLEEATONCE", "ZEBRAS", "STRIPE").second);
    has("multiple-transposition.ro.mdx", rowColumnEncrypt("nulasapemainecepotifaceazi", [3, 1, 4, 2, 5], [6, 2, 4, 1, 5, 3]).cipher, "86\\,400");
  });
  it("substitution and affine", () => {
    has("monoalphabetic.ro.mdx", "QSUTOJS", caesarEncrypt("ZEBRA", 13));
    expect(403291461126605635584000000n / 10n ** 26n).toBe(4n);
    has("affine-cipher.ro.mdx", affineEncrypt("PRIMAVARATARZIE", 3, 5));
    const e = extendedEuclid(17, 26);
    expect([e.x, e.y]).toEqual([-3, 2]);
    expect(modInverse(17, 26)).toBe(23);
    has("affine-cipher.ro.mdx", "17^{-1} \\equiv -3 \\equiv 23");
  });
  it("fractionation", () => {
    has("fractionation.ro.mdx", "CCAEDCBBAECCAAACAADDAA");
    const clocks = "CLOCKS_WILL_RUN_MORE_QUICKLY_DURING_FREE_TIME";
    has("fractionation.ro.mdx", checkerboardEncrypt(clocks, board1));
    const b2 = checkerboard("MURPHY_" + "ABCDEFGIJKLNOQSTVWXZ" + "0123456789", [1, 3, 8], checkerboardLabels("PLAYWRIGHT"));
    has("fractionation.ro.mdx", checkerboardEncrypt(clocks, b2));
    has("fractionation.ro.mdx", nihilistEncrypt("THEEARLYBIRD", "EASY", simple).join(" | "));
  });
  it("homophonic and book", () => {
    expect(homophones(GRANDPRE_ROWS, "Z")).toEqual(["85"]);
    expect(bookDecrypt([3, 2, 4], "Mâine ajungem devreme la intrarea din aripa nouă")).toBe("DAL");
    expect(bookDecrypt([6, 7, 4], "Mâine ajungem devreme la intrarea din aripa nouă")).toBe("DAL");
  });
  it("Playfair and four-square", () => {
    const clocks = "clocks will run more quickly during free time";
    has("playfair-and-four-square.ro.mdx", playfairEncrypt(clocks, "MURPHY"), fourSquareEncrypt(clocks, "MURPHY", "EXAMPLE").out.join(""));
    expect(fourSquareEncrypt("RI", "MURPHY", "EXAMPLE").out).toEqual(["QB"]);
  });
  it("Vigenère and the self-assessment problems", () => {
    has("vigenere.ro.mdx", "BSBFXDXEYAFITW", "DYPRPN", vigenereEncrypt("NUPOTVENIAZI", "FOCAR"));
    has("problems.ro.mdx", affineEncrypt(lettersOnly("THE TREE IS A GOOD HIDING PLACE"), 5, 8));
    has("problems.ro.mdx", playfairDecrypt("SKCYLQFYOGYVSKCNYOKNRVFLIXXM", "LORDPLAYFAIR"));
    has("problems.ro.mdx", vigenereEncrypt(lettersOnly("HONESTY IS THE BEST POLICY - WHEN THERE IS MONEY IN IT"), "CIPHER"));
    has("problems.ro.mdx", vigenereDecrypt("KLTMJDQSXFXYHLWLTMEZMNTPYJ", "ALBERTI"));
    const r = adfgxEncrypt("CLOCKS WILL RUN MORE QUICKLY DURING FREE TIME", adfgxSquare("MONKEYS"), "ZEBRAS");
    has("problems.ro.mdx", r.fractionated, r.cipher);
    expect(r.fractionated.length).toBe(76);
  });
  it("ADFGX example of the theory material", () => {
    has("adfgvx.ro.mdx", adfgxEncrypt("Trying is the first step to failing", adfgxSquare("FAILURE"), "VICTORY").cipher, "AAADDDAAXF");
  });
  it("frequency analysis", () => {
    const c = caesarEncrypt(lettersOnly("Mâine dimineață plecăm spre munte cu toată echipa de la facultate"), 11);
    expect(rankByFrequency(c).slice(0, 2)).toEqual([{ letter: "L", count: 10 }, { letter: "P", count: 8 }]);
    expect(crackCaesar(c)[0].shift).toBe(11);
    expect(rankByFrequency(REFERENCE_RO).slice(0, 5).map((x) => x.letter)).toEqual(["E", "A", "I", "R", "T"]);
    const k = vigenereEncrypt("ATACAMLAZORIATACAMLAPRANZ", "LUNA");
    has("frequency-analysis.ro.mdx", k);
    const lnn = repeatedSequences(k, 3).find((x) => x.seq === "LNN")!;
    expect(lnn.positions).toEqual([0, 12, 21]);
    expect(k.slice(0, 8)).toBe(k.slice(12, 20));
    expect("ATACAMLAZORIATACAMLAPRANZ".slice(21, 24)).toBe("RAN");
  });
});
