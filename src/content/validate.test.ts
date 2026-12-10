import { describe, expect, it } from "vitest";
import { LESSON, validCourse } from "@/test/fixtures";
import { validateContent } from "./validate";

async function errors(root: string, courseComponents?: Record<string, string[]>) {
  const { issues } = await validateContent({ root, courseComponents });
  return issues.filter((i) => i.level === "error").map((i) => i.message);
}
const withLesson = (body: string) => validCourse({ "courses/test/modules/01-basics/first.ro.mdx": body });

describe("validateContent", () => {
  it("passes a valid course", async () => {
    expect(await errors(validCourse())).toEqual([]);
  });

  it("enforces the lesson layout (§3.3)", async () => {
    const noIntro = LESSON.replace("## Introducere", "## Început");
    expect((await errors(withLesson(noIntro))).some((m) => m.includes('must start with "## Introducere"'))).toBe(true);

    const noCheck = LESSON.replace("## Verifică-te\n\n<Check q=\"q1#a\" />", "## Altceva");
    const e = await errors(withLesson(noCheck));
    expect(e.some((m) => m.includes('needs a "## Verifică-te"'))).toBe(true);

    const resourcesNotLast = LESSON + "\n## Sarcină\n\nx\n";
    expect((await errors(withLesson(resourcesNotLast))).some((m) => m.includes("must be the last"))).toBe(true);

    const sectionAfterCheck = LESSON.replace("## Resurse suplimentare", "## Bonus");
    expect((await errors(withLesson(sectionAfterCheck))).some((m) => m.includes("may follow"))).toBe(true);
  });

  it("does not lint drafts", async () => {
    const draft = "---\ntitle: X\ndescription: y\noverview: [z]\ndraft: true\n---\nÎn lucru.\n";
    expect(await errors(withLesson(draft))).toEqual([]);
  });

  it("checks <Check> references", async () => {
    const e = await errors(withLesson(LESSON.replace('q="q1#a"', 'q="q1#nope"')));
    expect(e.some((m) => m.includes('no question "nope"'))).toBe(true);
    const e2 = await errors(withLesson(LESSON.replace('q="q1#a"', 'q="other#a"')));
    expect(e2.some((m) => m.includes('no quiz "other"'))).toBe(true);
  });

  it("checks internal links (locale-free, course-root absolute)", async () => {
    const e = await errors(withLesson(LESSON.replace("/test/basics/quiz/", "/test/basics/nope/")));
    expect(e.some((m) => m.includes('broken internal link "/test/basics/nope/"'))).toBe(true);
    const rel = await errors(withLesson(LESSON.replace("/test/basics/quiz/", "../quiz")));
    expect(rel.some((m) => m.includes("relative link"))).toBe(true);
    const localized = await errors(withLesson(LESSON.replace("/test/basics/quiz/", "/ro/test/basics/quiz/")));
    expect(localized.some((m) => m.includes('includes a locale: write "/test/basics/quiz/"'))).toBe(true);
    // without trailing slash, with a hash, and global pages are fine
    expect(await errors(withLesson(LESSON.replace("/test/basics/quiz/", "/test/basics/quiz#top")))).toEqual([]);
    expect(await errors(withLesson(LESSON.replace("/test/basics/quiz/", "/about/")))).toEqual([]);
    expect(await errors(withLesson(LESSON.replace("/test/basics/quiz/", "/test/glossary/")))).toEqual([]);
  });

  it("rejects unknown components and MDX syntax errors", async () => {
    const e = await errors(withLesson(LESSON.replace("Text cu", "<Hologram /> Text cu")));
    expect(e.some((m) => m.includes("unknown component <Hologram>"))).toBe(true);
    const ok = await errors(withLesson(LESSON.replace("Text cu", "<Hologram /> Text cu")), { test: ["Hologram"] });
    expect(ok.some((m) => m.includes("unknown component"))).toBe(false);
    const bad = await errors(withLesson(LESSON.replace("Text cu", "<Callout>")));
    expect(bad.some((m) => m.includes("MDX does not compile"))).toBe(true);
  });

  it("rejects source materials (§8)", async () => {
    const e = await errors(validCourse({ "courses/test/assets/tema-1.pdf": "%PDF" }));
    expect(e.some((m) => m.includes("source material"))).toBe(true);
  });

  it("requires course components to be registered", async () => {
    const root = validCourse({ "courses/test/components/index.ts": "export {};\n" });
    expect((await errors(root)).some((m) => m.includes("not registered"))).toBe(true);
    expect(await errors(root, { test: [] })).toEqual([]);
  });

  it("checks redirects", async () => {
    const root = validCourse({
      "redirects.yaml": "redirects:\n  - { from: test/basics/first, to: test/basics/gone }\n",
    });
    const e = await errors(root);
    expect(e.some((m) => m.includes("still exists"))).toBe(true);
    expect(e.some((m) => m.includes("no such item"))).toBe(true);
  });

  it("checks upcoming courses", async () => {
    const ok = validCourse({ "upcoming.yaml": 'upcoming:\n  - { id: next-course, title: { ro: "Curs nou" }, attribution: original }\n' });
    expect(await errors(ok)).toEqual([]);
    const clash = validCourse({ "upcoming.yaml": 'upcoming:\n  - { id: test, title: { ro: "Dublură" }, attribution: original }\n' });
    expect((await errors(clash)).some((m) => m.includes("already exists"))).toBe(true);
  });
});
