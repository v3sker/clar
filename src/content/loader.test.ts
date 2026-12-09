import { describe, expect, it } from "vitest";
import { COURSE, LESSON, MODULE, QUIZ, makeContent, validCourse } from "@/test/fixtures";
import { countedItems, findItem, loadContent } from "./loader";

const errors = (root: string) => loadContent(root).issues.filter((i) => i.level === "error").map((i) => i.message);

describe("loadContent", () => {
  it("indexes a valid course", () => {
    const index = loadContent(validCourse());
    expect(index.issues).toEqual([]);
    const [course] = index.courses;
    expect(course.slug).toBe("test");
    expect(course.modules[0].slug).toBe("basics");
    expect(course.modules[0].items.map((i) => [i.id, i.kind])).toEqual([
      ["basics/first", "lesson"],
      ["basics/quiz", "quiz"],
    ]);
    expect(course.quizzes.get("q1")?.questions).toHaveLength(1);
    const found = findItem(course, "basics", "first")!;
    expect(found.next?.slug).toBe("quiz");
    expect(found.prev).toBeUndefined();
  });

  it("excludes drafts from counted items", () => {
    const root = validCourse({
      "courses/test/modules/01-basics/module.yaml": MODULE.replace("[first, quiz]", "[first, later, quiz]"),
      "courses/test/modules/01-basics/later.ro.mdx": "---\ntitle: Mai târziu\ndescription: x\noverview: [x]\ndraft: true\n---\n",
    });
    const course = loadContent(root).courses[0];
    expect(course.modules[0].items).toHaveLength(3);
    expect(countedItems(course).map((i) => i.slug)).toEqual(["first", "quiz"]);
  });

  it("requires professor and moodle for ported courses (§8)", () => {
    const root = validCourse({
      "courses/test/course.yaml": COURSE.replace("attribution: original", "attribution: ported-with-tweaks"),
    });
    const e = errors(root);
    expect(e.some((m) => m.includes("professor"))).toBe(true);
    expect(e.some((m) => m.includes("moodle"))).toBe(true);
  });

  it("accepts a ported course with professor and moodle", () => {
    const root = validCourse({
      "courses/test/course.yaml": COURSE.replace(
        "attribution: original",
        'attribution: ported-with-tweaks\nprofessor: { name: "Prof. X" }\nmoodle: { url: "https://moodle.example/course/1", title: T }',
      ),
    });
    expect(errors(root)).toEqual([]);
  });

  it("reports orphans, missing items and bad slugs", () => {
    const root = validCourse({
      "courses/test/modules/01-basics/module.yaml": MODULE.replace("[first, quiz]", "[first, quiz, missing]"),
      "courses/test/modules/01-basics/stray.ro.mdx": LESSON,
      "courses/test/modules/01-basics/notes.txt": "x",
      "courses/Bad_Slug/course.yaml": COURSE,
    });
    const e = errors(root);
    expect(e.some((m) => m.includes('"stray" is not listed'))).toBe(true);
    expect(e.some((m) => m.includes('item "missing" has no'))).toBe(true);
    expect(e.some((m) => m.includes("unexpected file in module folder"))).toBe(true);
    expect(e.some((m) => m.includes("kebab-case"))).toBe(true);
  });

  it("reports orphan module folders and unknown modules", () => {
    const root = makeContent({
      "courses/test/course.yaml": COURSE.replace("[basics]", "[basics, ghost]"),
      "courses/test/modules/01-basics/module.yaml": MODULE,
      "courses/test/modules/01-basics/first.ro.mdx": LESSON,
      "courses/test/modules/01-basics/quiz.ro.yaml": QUIZ,
      "courses/test/modules/02-extra/module.yaml": MODULE.replace("id: basics", "id: extra"),
    });
    const e = errors(root);
    expect(e.some((m) => m.includes('module "ghost" has no folder'))).toBe(true);
    expect(e.some((m) => m.includes('module "extra" is not listed'))).toBe(true);
  });

  it("validates frontmatter and quiz answers", () => {
    const root = validCourse({
      "courses/test/modules/01-basics/first.ro.mdx": "---\ntitle: X\ndescription: y\n---\n## Introducere\n",
      "courses/test/modules/01-basics/quiz.ro.yaml": QUIZ.replace("answer: 1", "answer: 5"),
    });
    const e = errors(root);
    expect(e.some((m) => m.startsWith("overview"))).toBe(true);
    expect(e.some((m) => m.includes("out of range"))).toBe(true);
  });

  it("rejects duplicate quiz ids within a course", () => {
    const root = validCourse({
      "courses/test/modules/01-basics/module.yaml": MODULE.replace("[first, quiz]", "[first, quiz, quiz-2]"),
      "courses/test/modules/01-basics/quiz-2.ro.yaml": QUIZ,
    });
    expect(errors(root).some((m) => m.includes('quiz id "q1" is used twice'))).toBe(true);
  });
});

describe("exam.yaml", () => {
  const tagged = QUIZ.replace('answer: 1 }', 'answer: 1, tags: [exam] }');
  const withExam = (exam: string, quiz = tagged) =>
    validCourse({ "courses/test/exam.yaml": exam, "courses/test/modules/01-basics/quiz.ro.yaml": quiz });

  it("loads a valid exam", () => {
    const index = loadContent(withExam("timeLimit: 15\npools: [{ module: basics, count: 1 }]\n"));
    expect(index.issues).toEqual([]);
    expect(index.courses[0].exam).toMatchObject({ timeLimit: 15, passPercent: 50 });
  });
  it("rejects an unknown module", () => {
    expect(errors(withExam("pools: [{ module: nope, count: 1 }]\n")).some((m) => m.includes('"nope"'))).toBe(true);
  });
  it("rejects a pool larger than the tagged questions", () => {
    expect(errors(withExam("pools: [{ module: basics, count: 2 }]\n")).some((m) => m.includes("tagged `exam`"))).toBe(true);
    expect(errors(withExam("pools: [{ module: basics, count: 1 }]\n", QUIZ)).some((m) => m.includes("tagged `exam`"))).toBe(true);
  });
  it("reports schema problems", () => {
    expect(errors(withExam("pools: []\n")).length).toBeGreaterThan(0);
  });
});
