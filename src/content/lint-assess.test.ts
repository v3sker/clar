import { describe, expect, it } from "vitest";
import { validCourse } from "@/test/fixtures";
import { findCedillas, isCatchAllOption, lintExamPool, lintQuiz } from "./lint-assess";
import { quizSchema, type Quiz } from "./schema";
import { validateContent } from "./validate";

/** A quiz of `n` explained `single` questions whose answers cycle 0,1,2,3. */
function quiz(n: number, overrides: Record<string, unknown>[] = []): Quiz {
  const questions = Array.from({ length: n }, (_, i) => ({
    id: `q${i}`,
    type: "single",
    q: `Întrebarea ${i}?`,
    options: ["a", "b", "c", "d"],
    answer: i % 4,
    explain: "Pentru că.",
    ...overrides[i],
  }));
  // `undefined` in an override removes the key (e.g. `options` for a numeric question).
  const clean = questions.map((q) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined)));
  return quizSchema.parse({ id: "t", questions: clean });
}
const messages = (q: Quiz) => lintQuiz(q).map((f) => (f.questionId ? `${f.questionId}: ${f.message}` : f.message));

describe("lintQuiz", () => {
  it("is quiet on a good quiz", () => {
    expect(lintQuiz(quiz(8))).toEqual([]);
    expect(lintQuiz(quiz(15))).toEqual([]);
  });

  it("flags a missing or blank explain", () => {
    expect(messages(quiz(8, [{ explain: undefined }, { explain: "  " }]))).toEqual(["q0: no `explain`", "q1: no `explain`"]);
  });

  it("flags duplicate options after trim and case-fold", () => {
    const m = messages(quiz(8, [{ options: ["Cheia", " cheia ", "Blocul", "ȘIRUL"] }, { options: ["șirul", "ȘIRUL"] , answer: 1 }]));
    expect(m).toEqual(['q0: options 0 and 1 are the same ("cheia")', 'q1: options 0 and 1 are the same ("ȘIRUL")']);
  });

  it("flags catch-all options", () => {
    const m = messages(quiz(8, [{ options: ["a", "b", "c", "Toate variantele de mai sus"] }]));
    expect(m).toEqual(['q0: catch-all option "Toate variantele de mai sus": write a distractor from a real mistake instead']);
  });

  it("flags quiz size outside 8–15", () => {
    expect(messages(quiz(7))).toEqual(['quiz "t" has 7 question(s); aim for 8–15']);
    expect(messages(quiz(16))).toEqual(['quiz "t" has 16 question(s); aim for 8–15']);
  });

  it("flags one answer index in more than 60% of single questions", () => {
    // 5 of 8 = 62.5% at index 0
    const five = quiz(8, Array.from({ length: 5 }, () => ({ answer: 0 })));
    expect(messages(five)).toEqual([
      'quiz "t": the correct answer is option 0 in 5 of 8 `single` questions (over 60%): q0, q1, q2, q3, q4',
    ]);
    // 6 of 10 = exactly 60%: fine
    const six = quiz(10, [0, 0, 0, 0, 0, 0, 1, 2, 3, 1].map((answer) => ({ answer })));
    expect(lintQuiz(six)).toEqual([]);
  });

  it("ignores answer position below 4 single questions and counts only singles", () => {
    const numeric = { type: "numeric", options: undefined, answer: 3 };
    // 3 singles all at index 0, 5 numeric questions
    const q = quiz(8, [{ answer: 0 }, { answer: 0 }, { answer: 0 }, numeric, numeric, numeric, numeric, numeric]);
    expect(lintQuiz(q)).toEqual([]);
  });
});

describe("isCatchAllOption", () => {
  it.each([
    "toate variantele",
    "Toate variantele de mai sus",
    "Toate cele de mai sus.",
    "toate răspunsurile enumerate",
    "Niciuna",
    "niciuna dintre variante",
    "Niciuna dintre variantele de mai sus",
    "Nici una dintre cele de mai sus",
    "Niciun răspuns corect",
  ])("matches %s", (o) => expect(isCatchAllOption(o)).toBe(true));

  it.each(["Toate cheile slabe", "Niciuna dintre chei nu e slabă", "AES", "toate blocurile au 128 de biți"])("leaves %s alone", (o) =>
    expect(isCatchAllOption(o)).toBe(false),
  );
});

describe("lintExamPool", () => {
  it("wants at least 2× the pool count", () => {
    expect(lintExamPool("m", 4, 2)).toBeUndefined();
    expect(lintExamPool("m", 3, 2)).toBe('module "m" has 3 question(s) tagged `exam`; with a pool of 2 it should have at least 4');
  });
});

describe("findCedillas", () => {
  it("finds ş ţ Ş Ţ with line and column, not ș ț", () => {
    expect(findCedillas("ș și ț\nşi\n  Ţară Ş ţ")).toEqual([
      { line: 2, column: 1, char: "ş", fix: "ș" },
      { line: 3, column: 3, char: "Ţ", fix: "Ț" },
      { line: 3, column: 8, char: "Ş", fix: "Ș" },
      { line: 3, column: 10, char: "ţ", fix: "ț" },
    ]);
  });
});

describe("validateContent assessment warnings", () => {
  it("reports them as warnings with file and question id", async () => {
    const root = validCourse({
      "courses/test/exam.yaml": "pools:\n  - { module: basics, count: 1 }\n",
      "courses/test/modules/01-basics/quiz.ro.yaml":
        "id: q1\nquestions:\n  - { id: a, type: single, q: \"Ce şir?\", options: [\"1\", \"2\"], answer: 1, tags: [exam] }\n",
    });
    const { issues } = await validateContent({ root });
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    const w = issues.filter((i) => i.level === "warning").map((i) => `${i.file}: ${i.message}`);
    expect(w).toEqual([
      'content/courses/test/modules/01-basics/quiz.ro.yaml:3: cedilla "ş" (U+015F) at column 35: use "ș" (U+0219)',
      'content/courses/test/modules/01-basics/quiz.ro.yaml: question "a": no `explain`',
      'content/courses/test/modules/01-basics/quiz.ro.yaml: quiz "q1" has 1 question(s); aim for 8–15',
      'content/courses/test/exam.yaml: module "basics" has 1 question(s) tagged `exam`; with a pool of 1 it should have at least 2',
    ]);
  });

  it("skips draft quizzes", async () => {
    const root = validCourse({
      "courses/test/modules/01-basics/quiz.ro.yaml": "id: q1\ndraft: true\nquestions:\n  - { id: a, type: single, q: x, options: [\"1\", \"2\"], answer: 1 }\n",
    });
    const { issues } = await validateContent({ root });
    expect(issues.filter((i) => i.level === "warning")).toEqual([]);
  });
});
