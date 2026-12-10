/**
 * Module 1 (fundamentals): every number in the lessons, the problems page
 * and the quiz, checked against the professor's slides (Tema 1 - 2026 CrSI)
 * or computed here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { caesarDecrypt, caesarEncrypt, diffPositions, inverseKey, lettersOnly, mod, shiftedAlphabet } from "./caesar";
import { formatBigIntRo, formatDurationRo, formatNumberRo, scientificRo } from "./format";
import {
  averageTries,
  blocksFor,
  bruteForceTries,
  centralKeys,
  keySpaceBits,
  keySpaceSize,
  minLengthForBits,
  pairwiseKeys,
  representationBits,
  secondsFor,
  sessionKeys,
} from "./keyspace";
import { bitDistance, sha256, sha256Hex, toBin } from "./sha256";

const round2 = (x: number) => Math.round(x * 100) / 100;
const bytes = (s: string) => new TextEncoder().encode(s);

describe("caesar: professor's worked example (slides 73–78)", () => {
  it("cipher alphabet for k = 2 (slide 73)", () => {
    expect(shiftedAlphabet(2)).toBe("CDEFGHIJKLMNOPQRSTUVWXYZAB");
  });
  it("MAINE DIN NOU LA STUDII → OCKPGFKPPQWNCUVWFKK (slide 74)", () => {
    expect(caesarEncrypt(lettersOnly("MAINE DIN NOU LA STUDII"), 2)).toBe("OCKPGFKPPQWNCUVWFKK");
  });
  it("letter map of slide 75", () => {
    const pairs = ["MO", "AC", "IK", "NP", "EG", "DF", "SU", "TV", "UW", "ZB"];
    for (const p of pairs) expect(caesarEncrypt(p[0], 2)).toBe(p[1]);
  });
  it("decryption, inverse shift 26 − 2 = 24 (slide 76)", () => {
    expect(inverseKey(2)).toBe(24);
    expect(caesarDecrypt("OCKPGFKPPQWNCUVWFKK", 2)).toBe("MAINEDINNOULASTUDII");
    expect(caesarEncrypt("OCKPGFKPPQWNCUVWFKK", 24)).toBe("MAINEDINNOULASTUDII");
  });
  it("Z₂₆ form and correctness D_k(E_k(m)) = m for every k, m (slides 77–78)", () => {
    expect(mod(12 + 2, 26)).toBe(14); // M → O
    expect(mod(25 + 2, 26)).toBe(1); // Z → B
    for (let k = 0; k < 26; k++) {
      const images = new Set<number>();
      for (let m = 0; m < 26; m++) {
        const c = mod(m + k, 26);
        images.add(c);
        expect(mod(c - k, 26)).toBe(m);
      }
      expect(images.size).toBe(26); // E_k is a bijection (a permutation of Z₂₆)
    }
  });
  it("lesson: the doubled NN stays doubled as PP", () => {
    const c = caesarEncrypt("MAINEDINNOULASTUDII", 2);
    expect("MAINEDINNOULASTUDII".indexOf("NN")).toBe(c.indexOf("PP"));
  });
});

describe("problems page", () => {
  it("problem 6: 8 lowercase letters (slide 110)", () => {
    expect(representationBits(8, 7)).toBe(56);
    expect(representationBits(8, 5)).toBe(40);
    expect(2 ** 5).toBeGreaterThanOrEqual(26);
    expect(Math.round(keySpaceBits(26, 8) * 10) / 10).toBe(37.6);
  });
  it("problem 7: minimal length for 2^128 (slide 111)", () => {
    expect(minLengthForBits(256, 128)).toBe(16);
    expect(keySpaceSize(256, 16)).toBe(2n ** 128n);
    expect(round2(128 / Math.log2(26))).toBe(27.23);
    expect(round2(Math.log2(26))).toBe(4.7);
    expect(minLengthForBits(26, 128)).toBe(28);
    expect(keySpaceSize(26, 27) < 2n ** 128n).toBe(true);
  });
  it("problem 8: 2000 characters, 64-bit blocks (slide 112)", () => {
    expect(representationBits(2000, 8)).toBe(16000);
    expect(blocksFor(16000, 64)).toEqual({ blocks: 250, paddingBits: 0, totalBits: 16000 });
    expect(blocksFor(16000, 64, "always")).toEqual({ blocks: 251, paddingBits: 64, totalBits: 16064 });
  });
  it("problems 9–10: 100 users (slides 113–114)", () => {
    expect(pairwiseKeys(100)).toBe(4950);
    expect(centralKeys(100)).toBe(100);
  });
  it("problem 11: Caesar k = 7 on SECURITATEA INFORMATIEI (slide 115)", () => {
    expect(shiftedAlphabet(7)).toBe("HIJKLMNOPQRSTUVWXYZABCDEFG");
    expect(caesarEncrypt("SECURITATEA INFORMATIEI", 7)).toBe("ZLJBYPAHALH PUMVYTHAPLP");
    expect(inverseKey(7)).toBe(19);
    expect(caesarEncrypt("ZLJBYPAHALH PUMVYTHAPLP", 19)).toBe("SECURITATEA INFORMATIEI");
    expect(mod(18 + 7, 26)).toBe(25); // S ↔ 18 → Z ↔ 25
  });
});

describe("lessons", () => {
  it("attacks: Caesar brute force (26 keys)", () => {
    expect(bruteForceTries(26n)).toEqual({ worst: 26n, averageTimesTwo: 27n });
    expect(averageTries(26n)).toBe(13.5);
    expect(formatDurationRo(secondsFor(26, 1))).toBe("26 secunde");
  });
  it("attacks: 8 lowercase letters at 10^9 keys/s", () => {
    const n = keySpaceSize(26, 8);
    expect(n).toBe(208_827_064_576n);
    expect(formatBigIntRo(n)).toBe("208 827 064 576");
    expect(scientificRo(n)).toEqual({ mantissa: "2,09", exp: 11 });
    expect(Math.round(secondsFor(n, 1e9))).toBe(209);
    expect(formatDurationRo(secondsFor(n, 1e9))).toBe("3,5 minute");
    expect(formatDurationRo(averageTries(n) / 1e9)).toBe("1,7 minute");
  });
  it("attacks: one more bit doubles the key space", () => {
    for (let n = 1; n < 80; n++) expect(keySpaceSize(2, n + 1)).toBe(2n * keySpaceSize(2, n));
  });
  it("attacks: 10 lowercase letters", () => {
    expect(representationBits(10, 7)).toBe(70);
    expect(representationBits(10, 5)).toBe(50);
    expect(round2(keySpaceBits(26, 10))).toBe(47.0);
  });
  it("attacks: 95 printable characters need ℓ = 20 for 2^128", () => {
    expect(round2(Math.log2(95))).toBe(6.57);
    expect(round2(128 / Math.log2(95))).toBe(19.48);
    expect(minLengthForBits(95, 128)).toBe(20);
  });
  it("cryptosystem: 100 characters, 64-bit blocks", () => {
    expect(representationBits(100, 8)).toBe(800);
    expect(800 / 64).toBe(12.5);
    expect(blocksFor(800, 64)).toEqual({ blocks: 13, paddingBits: 32, totalBits: 832 });
  });
  it("symmetric-and-asymmetric: pairwise keys", () => {
    expect(pairwiseKeys(4)).toBe(6);
    expect(pairwiseKeys(10)).toBe(45);
    expect(pairwiseKeys(1000)).toBe(499_500);
    expect(centralKeys(1000)).toBe(1000);
  });
  it("confusion-and-diffusion: Caesar changes one letter, SHA-256 about half the bits", () => {
    const a = "MAINE DIN NOU LA STUDII";
    const b = "MAINE DIN NOU LA STUDIU";
    expect(diffPositions(a, b)).toEqual([22]);
    expect(diffPositions(caesarEncrypt(a, 3), caesarEncrypt(b, 3))).toEqual([22]);
    const d = bitDistance(sha256(bytes(a)), sha256(bytes(b)));
    expect(d).toBe(114);
    expect(d).toBeGreaterThan(64);
    expect(d).toBeLessThan(192);
  });
  it("confusion-and-diffusion: one Caesar letter with a uniform key has perfect secrecy", () => {
    // |P| = |C| = |K| = 26 and exactly one key for every (m, c) (slide 70).
    for (let m = 0; m < 26; m++)
      for (let c = 0; c < 26; c++) {
        const keys = [...Array(26).keys()].filter((k) => mod(m + k, 26) === c);
        expect(keys).toEqual([mod(c - m, 26)]);
      }
    // K ↔ 10: A → K with k = 10, B → K with k = 9, Z → K with k = 11.
    expect([0, 1, 25].map((m) => mod(10 - m, 26))).toEqual([10, 9, 11]);
  });
  it("confusion-and-diffusion: the same key on two letters leaks (FC)", () => {
    expect(26 ** 2).toBe(676);
    const candidates: string[] = [];
    for (let k = 0; k < 26; k++) candidates.push(caesarDecrypt("FC", k));
    expect(new Set(candidates).size).toBe(26);
    expect(candidates).toContain("DA");
    expect(candidates).toContain("EB");
    for (const m of candidates) expect(mod(m.charCodeAt(0) - m.charCodeAt(1), 26)).toBe(3);
    expect(676 - 26).toBe(650);
  });
  it("confusion-and-diffusion: one-time pad DA with key (7, 19) gives KT", () => {
    const m = [3, 0];
    const k = [7, 19];
    const c = m.map((x, i) => mod(x + k[i], 26));
    expect(c).toEqual([10, 19]);
    expect(c.map((x) => String.fromCharCode(65 + x)).join("")).toBe("KT");
  });
});

describe("SHA-256 against FIPS 180-2 example vectors", () => {
  it("abc", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("empty string", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
  it("two-block message (448 bits)", () => {
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });
});

describe("LetterGrid alphabets written in the lessons", () => {
  const read = (f: string) => readFileSync(fileURLToPath(new URL(`../modules/01-fundamentals/${f}`, import.meta.url)), "utf8");
  it("cryptosystem: k = 2, marked column 12 is M → O", () => {
    expect(read("cryptosystem.ro.mdx")).toContain(`cells={["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "${shiftedAlphabet(2)}"]}`);
    expect(shiftedAlphabet(2)[12]).toBe("O");
  });
  it("problems: k = 7, marked column 18 is S → Z", () => {
    expect(read("problems.ro.mdx")).toContain(`cells={["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "${shiftedAlphabet(7)}"]}`);
    expect(shiftedAlphabet(7)[18]).toBe("Z");
  });
});

describe("toBin for the avalanche BitGrid", () => {
  it("bytes to bits, MSB first", () => {
    expect(toBin(new Uint8Array([0xa5, 0x01]))).toBe("1010010100000001");
    expect(toBin(sha256(bytes("abc"))).slice(0, 32)).toBe("10111010011110000001011010111111"); // ba7816bf
  });
});

describe("format", () => {
  it("Romanian numbers and durations", () => {
    expect(formatNumberRo(65537)).toBe("65 537");
    expect(formatNumberRo(1234.5)).toBe("1 234,5");
    expect(formatNumberRo(37.6035, 1)).toBe("37,6");
    expect(formatDurationRo(0.5)).toBe("sub o secundă");
    expect(formatDurationRo(60)).toBe("1 minut");
    expect(formatDurationRo(86_400 * 2)).toBe("2 zile");
    expect(formatDurationRo(365 * 86_400 * 3)).toBe("3 ani");
    expect(formatDurationRo(secondsFor(2n ** 128n, 1e12))).toBe("1,08 · 10^19 ani");
  });
});

describe("m1-quiz and m1-exercises answer keys", () => {
  type Quiz = { id: string; questions: { id: string; type: string; answer: unknown }[] };
  const load = (f: string) => parse(readFileSync(fileURLToPath(new URL(`../modules/01-fundamentals/${f}`, import.meta.url)), "utf8")) as Quiz;
  const files = [load("quiz.ro.yaml"), load("exercises.ro.yaml")];
  const quiz = { questions: files.flatMap((f) => f.questions) };
  const q = (id: string) => {
    const found = quiz.questions.find((x) => x.id === id);
    if (!found) throw new Error(`missing question ${id}`);
    return found.answer;
  };

  it("Caesar questions", () => {
    expect(q("caesar-encrypt")).toBe(caesarEncrypt("CRIPTOGRAFIE", 5));
    expect(caesarEncrypt("ALICE SI BOB", 11)).toBe("LWTNP DT MZM");
    expect(q("caesar-decrypt")).toEqual([lettersOnly(caesarDecrypt("LWTNP DT MZM", 11)), caesarDecrypt("LWTNP DT MZM", 11)]);
    expect(q("caesar-inverse")).toBe(inverseKey(9));
    const a = "MAINE DIN NOU LA STUDII";
    const b = "MAINE DIN NOU LA STUDIU";
    expect(q("caesar-diffusion")).toBe(diffPositions(caesarEncrypt(a, 3), caesarEncrypt(b, 3)).length);
  });
  it("blocks", () => {
    expect(q("blocks-count")).toBe(blocksFor(representationBits(1500, 8), 128).blocks);
    expect(q("blocks-padding")).toBe(blocksFor(representationBits(1500, 8), 128).paddingBits);
    expect(q("blocks-always")).toBe(blocksFor(representationBits(3000, 8), 64, "always").blocks);
    expect(representationBits(3000, 8) / 64).toBe(375);
  });
  it("key counts", () => {
    expect(q("pairwise-50")).toBe(pairwiseKeys(50));
    expect(q("central-50")).toBe(centralKeys(50));
    expect(q("session-long-term")).toBe(centralKeys(40));
    expect(q("session-active")).toBe(sessionKeys(12));
  });
  it("brute force and key space", () => {
    expect(q("brute-force-average")).toBe(averageTries(1000n));
    expect(q("password-ascii-bits")).toBe(representationBits(12, 7));
    expect(q("password-5bit")).toBe(representationBits(12, 5));
    expect(q("password-entropy")).toBe(round2(keySpaceBits(26, 12)));
    expect(Math.round(Math.log2(26) * 10000) / 10000).toBe(4.7004);
    expect(q("min-length-62")).toBe(minLengthForBits(62, 128));
    expect(Math.round((128 / Math.log2(62)) * 10) / 10).toBe(21.5);
    expect(q("min-length-10")).toBe(minLengthForBits(10, 128));
    expect(round2(128 / Math.log2(10))).toBe(38.53);
    expect(keySpaceSize(10, 38) < 2n ** 128n).toBe(true);
  });
  it("question ids are unique across both files, and each file has 8–25 questions", () => {
    const ids = new Set(quiz.questions.map((x) => x.id));
    expect(ids.size).toBe(quiz.questions.length);
    expect(files.map((f) => f.id)).toEqual(["m1-quiz", "m1-exercises"]);
    for (const f of files) {
      expect(f.questions.length).toBeGreaterThanOrEqual(8);
      expect(f.questions.length).toBeLessThanOrEqual(25);
    }
  });
});
