import { describe, expect, it } from "vitest";
import type { Question } from "@/content/schema";
import { formatAnswer, gradeQuestion, hashSeed, initialOrder, isAnswered, normalizeFormatted, normalizeText, parseNumber, rng, scoreQuestions, shuffle } from "./grade";

const base = { id: "q", q: "?", tags: [] as string[] };
const single: Question = { ...base, type: "single", options: ["a", "b", "c"], answer: 1 };
const multiple: Question = { ...base, type: "multiple", options: ["a", "b", "c", "d"], answer: [0, 2] };
const numeric: Question = { ...base, type: "numeric", answer: 10, tolerance: 0 };
const approx: Question = { ...base, type: "numeric", answer: 3.14, tolerance: 0.01 };
const text: Question = { ...base, type: "text", answer: ["Cheie secretă", "cheia secretă"] };
const order: Extract<Question, { type: "order" }> = { ...base, type: "order", options: ["x", "y", "z"], answer: [2, 0, 1] };

describe("code", () => {
  const code: Question = { ...base, type: "code", file: "index.php", starter: "<?php", solution: "<?php echo 1;", tests: [{ name: "t", output: "1" }] } as Question;
  it("is right only when the checks passed, and unanswered until they ran", () => {
    expect(isAnswered(code, null)).toBe(false);
    expect(gradeQuestion(code, null)).toBe(false);
    expect(gradeQuestion(code, { passed: false, source: "<?php" })).toBe(false);
    expect(isAnswered(code, { passed: false, source: "<?php" })).toBe(true);
    expect(gradeQuestion(code, { passed: true, source: "<?php echo 1;" })).toBe(true);
    expect(formatAnswer(code)).toBe("<?php echo 1;");
  });
});

describe("single", () => {
  it("accepts only the right index", () => {
    expect(gradeQuestion(single, 1)).toBe(true);
    expect(gradeQuestion(single, 0)).toBe(false);
    expect(gradeQuestion(single, null)).toBe(false);
  });
  it("index 0 counts as answered", () => {
    expect(isAnswered(single, 0)).toBe(true);
    expect(isAnswered(single, null)).toBe(false);
  });
});

describe("multiple", () => {
  it("needs exactly the right set, in any order", () => {
    expect(gradeQuestion(multiple, [2, 0])).toBe(true);
    expect(gradeQuestion(multiple, [0])).toBe(false);
    expect(gradeQuestion(multiple, [0, 1, 2])).toBe(false);
    expect(gradeQuestion(multiple, [])).toBe(false);
  });
  it("is not fooled by duplicates", () => {
    expect(gradeQuestion(multiple, [0, 0])).toBe(false);
  });
});

describe("numeric", () => {
  it("parses decimal comma, typographic minus and spaces", () => {
    expect(parseNumber("−2")).toBe(-2);
    expect(parseNumber(" 3,5 ")).toBe(3.5);
    expect(parseNumber("1 024")).toBe(1024);
    expect(parseNumber("abc")).toBeNull();
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("1.2.3")).toBeNull();
  });
  it("exact answer", () => {
    expect(gradeQuestion(numeric, "10")).toBe(true);
    expect(gradeQuestion(numeric, "10.0")).toBe(true);
    expect(gradeQuestion(numeric, "11")).toBe(false);
    expect(gradeQuestion(numeric, "zece")).toBe(false);
    expect(gradeQuestion(numeric, "  ")).toBe(false);
  });
  it("tolerance is absolute and inclusive", () => {
    expect(gradeQuestion(approx, "3,14")).toBe(true);
    expect(gradeQuestion(approx, "3.15")).toBe(true);
    expect(gradeQuestion(approx, "3.13")).toBe(true);
    expect(gradeQuestion(approx, "3.2")).toBe(false);
  });
  it("negative answers", () => {
    expect(gradeQuestion({ ...numeric, answer: -2 }, "−2")).toBe(true);
  });
});

describe("text", () => {
  it("normalizes case, whitespace and diacritics", () => {
    expect(normalizeText("  Cheie   SECRETĂ ")).toBe("cheie secreta");
    expect(normalizeText("Ș ș Ş ş Ț ț Ţ ţ ă â î")).toBe("s s s s t t t t a a i");
    expect(gradeQuestion(text, "cheie secreta")).toBe(true);
    expect(gradeQuestion(text, "CHEIA   SECRETĂ")).toBe(true);
    expect(gradeQuestion(text, "cheie publică")).toBe(false);
  });
  it("accepts a single string answer", () => {
    expect(gradeQuestion({ ...base, type: "text", answer: "Feistel" }, " feistel ")).toBe(true);
  });
  it("unifies dashes", () => {
    expect(gradeQuestion({ ...base, type: "text", answer: "man-in-the-middle" }, "man–in–the–middle")).toBe(true);
  });
});

describe("text with format", () => {
  const hex: Question = { ...base, type: "text", format: "hex", answer: "3A F0" };
  const bits: Question = { ...base, type: "text", format: "bits", answer: "01101011" };

  it("hex: ignores all whitespace, an optional 0x and case", () => {
    for (const a of ["3AF0", "3a f0", "3 A F 0", "0x3AF0", "0X3af0", " 0x 3A F0 ", "3A\tF0"]) expect(gradeQuestion(hex, a)).toBe(true);
    expect(gradeQuestion({ ...hex, answer: "0x3af0" }, "3A F0")).toBe(true);
  });
  it("hex: different digits, leading zeros or invalid characters are wrong", () => {
    for (const a of ["3AF1", "03AF0", "3AF", "3AG0", "0x", "x3AF0", "3AF0h", "3A-F0", "00x3AF0"]) expect(gradeQuestion(hex, a)).toBe(false);
  });
  it("bits: ignores all whitespace", () => {
    for (const a of ["01101011", "0110 1011", " 0 1 1 0 1 0 1 1 ", "0110\n1011"]) expect(gradeQuestion(bits, a)).toBe(true);
    expect(gradeQuestion({ ...bits, answer: "0110 1011" }, "01101011")).toBe(true);
  });
  it("bits: anything other than 0/1 is wrong, never a crash", () => {
    for (const a of ["01101010", "1101011", "0110 1012", "0b01101011", "0x6B", "6B", "0110-1011", "o1101011"]) expect(gradeQuestion(bits, a)).toBe(false);
  });
  it("accepts any of several answers", () => {
    expect(gradeQuestion({ ...base, type: "text", format: "bits", answer: ["0110", "1001"] }, "10 01")).toBe(true);
  });
  it("normalizeFormatted returns null for invalid input", () => {
    expect(normalizeFormatted(" 0x3A f0 ", "hex")).toBe("3af0");
    expect(normalizeFormatted("0110 1011", "bits")).toBe("01101011");
    expect(normalizeFormatted("0x", "hex")).toBeNull();
    expect(normalizeFormatted("012", "bits")).toBeNull();
    expect(normalizeFormatted("   ", "bits")).toBeNull();
  });
  it("without format, single spaces and 0x still count (unchanged)", () => {
    const plain: Question = { ...base, type: "text", answer: "01101011" };
    expect(gradeQuestion(plain, "0110 1011")).toBe(false);
    expect(gradeQuestion({ ...base, type: "text", answer: "3AF0" }, "0x3AF0")).toBe(false);
    expect(gradeQuestion({ ...base, type: "text", answer: "3AF0" }, "3af0")).toBe(true);
  });
});

describe("order", () => {
  it("needs the exact sequence", () => {
    expect(gradeQuestion(order, [2, 0, 1])).toBe(true);
    expect(gradeQuestion(order, [0, 1, 2])).toBe(false);
    expect(gradeQuestion(order, [2, 0])).toBe(false);
  });
  it("initialOrder is a deterministic permutation that is never already solved", () => {
    for (const answer of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
      const q = { ...order, answer };
      const a = initialOrder(q);
      expect([...a].sort()).toEqual([0, 1, 2]);
      expect(gradeQuestion(q, a)).toBe(false);
      expect(initialOrder(q)).toEqual(a);
    }
    expect(initialOrder({ ...order, options: ["x", "y"], answer: [0, 1] })).toEqual([1, 0]);
  });
});

describe("scoreQuestions", () => {
  const qs: Question[] = [
    { ...single, id: "a" },
    { ...numeric, id: "b" },
    { ...text, id: "c" },
  ];
  it("counts correct, rounds percent, flags pass at 70", () => {
    const s = scoreQuestions(qs, { a: 1, b: "10", c: "nu" });
    expect(s).toMatchObject({ correct: 2, total: 3, percent: 67, passed: false });
    expect(s.results).toEqual({ a: true, b: true, c: false });
    expect(scoreQuestions(qs, { a: 1, b: "10", c: "cheie secreta" })).toMatchObject({ percent: 100, passed: true });
  });
  it("treats missing answers as wrong", () => {
    expect(scoreQuestions(qs, {})).toMatchObject({ correct: 0, percent: 0 });
  });
  it("70% passes (inclusive)", () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ ...single, id: `q${i}` }));
    const answers = Object.fromEntries(ten.map((q, i) => [q.id, i < 7 ? 1 : 0]));
    expect(scoreQuestions(ten, answers)).toMatchObject({ percent: 70, passed: true });
  });
});

describe("shuffle / seeds", () => {
  it("is deterministic per seed and a permutation", () => {
    const a = shuffle([1, 2, 3, 4, 5, 6], rng(hashSeed("x")));
    expect(shuffle([1, 2, 3, 4, 5, 6], rng(hashSeed("x")))).toEqual(a);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(shuffle([1, 2, 3, 4, 5, 6], rng(hashSeed("y")))).not.toEqual(a);
  });
});

describe("formatAnswer", () => {
  it("renders each type", () => {
    expect(formatAnswer(single)).toBe("B. b");
    expect(formatAnswer(multiple)).toBe("A. a; C. c");
    expect(formatAnswer(order)).toBe("z → x → y");
    expect(formatAnswer(numeric)).toBe("10");
    expect(formatAnswer(text)).toBe("Cheie secretă");
  });
});
