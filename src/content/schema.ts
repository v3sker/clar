/**
 * zod schemas for everything under content/ (ARCHITECTURE.md §3 and §8).
 * These are the contract between course authors and the app: if a file
 * passes these schemas and `npm run content:check`, it renders.
 */
import { z } from "zod";
import { checksSchema } from "@/php/checks";

export const LOCALES = ["ro", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ro";

/** Lowercase kebab-case English slug. Permanent once published. */
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be lowercase kebab-case (a-z, 0-9, -)");

const locale = z.enum(LOCALES);

/** A string per locale; Romanian is required, others are optional. */
export const localized = z
  .object({ ro: z.string().min(1) })
  .catchall(z.string().min(1))
  .refine((o) => Object.keys(o).every((k) => (LOCALES as readonly string[]).includes(k)), {
    message: `keys must be locales (${LOCALES.join(", ")})`,
  });
export type Localized = z.infer<typeof localized>;

const person = z.object({
  name: z.string().min(1),
  github: z.string().regex(/^[A-Za-z0-9-]+$/).optional(),
});

/* ------------------------------------------------------------------ course */

export const courseSchema = z
  .object({
    title: localized,
    description: localized,
    /** Set only on the demo course that ships with the app. */
    attribution: z.enum(["ported-with-tweaks", "original"]),
    professor: z.object({ name: z.string().min(1), department: z.string().min(1).optional() }).optional(),
    moodle: z.object({ url: z.url(), title: z.string().min(1) }).optional(),
    /** Authors of a course written from scratch (`attribution: original`). */
    authors: z.array(person).default([]),
    /** Students who ported, restructured or illustrated the course. */
    contributors: z.array(person).default([]),
    faculty: z.string().optional(),
    program: z.string().optional(),
    year: z.number().int().min(1).max(6).optional(),
    semester: z.number().int().min(1).max(12).optional(),
    locales: z.array(locale).min(1).default(["ro"]),
    tags: z.array(z.string()).default([]),
    /**
     * Cover drawing for the catalog card and the course page: an original SVG
     * in the course folder (`assets/cover.svg`), drawn with design tokens.
     * Optional; courses without one get a generated pattern.
     */
    cover: z
      .string()
      .regex(/^assets\/[a-z0-9-]+\.svg$/, "cover must be an SVG in the course's assets/ folder, e.g. assets/cover.svg")
      .optional(),
    modules: z.array(slug).min(1),
  })
  .strict()
  .superRefine((c, ctx) => {
    // §8: a ported course must say whose course it is and where it was published.
    if (c.attribution === "ported-with-tweaks") {
      if (!c.professor) ctx.addIssue({ code: "custom", path: ["professor"], message: "ported course needs `professor`" });
      if (!c.moodle) ctx.addIssue({ code: "custom", path: ["moodle"], message: "ported course needs `moodle`" });
    }
    if (c.attribution === "original" && c.authors.length === 0) {
      ctx.addIssue({ code: "custom", path: ["authors"], message: "original course needs at least one author" });
    }
    if (!c.locales.includes("ro")) {
      ctx.addIssue({ code: "custom", path: ["locales"], message: "Romanian (ro) is the base locale and is required" });
    }
  });
export type CourseMeta = z.infer<typeof courseSchema>;

/* ------------------------------------------------------------------ module */

export const moduleSchema = z
  .object({
    id: slug,
    /** Moodle "Tema N" number, shown as "Modulul N". Defaults to position. */
    number: z.number().int().min(0).optional(),
    title: localized,
    description: localized.optional(),
    goals: z.array(z.string()).default([]),
    curriculum: z.array(z.string()).default([]),
    items: z.array(slug).min(1),
  })
  .strict();
export type ModuleMeta = z.infer<typeof moduleSchema>;

/* -------------------------------------------------------- MDX frontmatter */

export const ITEM_KINDS = ["lesson", "quiz", "problems", "lab", "individual"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const pageFrontmatterSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1),
    kind: z.enum(["lesson", "problems", "lab", "individual"]).default("lesson"),
    overview: z.array(z.string()).max(10).default([]),
    duration: z.number().int().positive().optional(),
    gap: z.boolean().default(false),
    draft: z.boolean().default(false),
    sources: z.array(z.string()).default([]),
    // Labs / individual work (§3.5)
    deadlineHint: z.string().optional(),
    grading: z.array(z.string()).default([]),
    checklist: z.array(z.object({ id: slug, text: z.string().min(1) })).default([]),
  })
  .strict()
  .superRefine((f, ctx) => {
    if (f.kind === "lesson" && f.overview.length === 0) {
      ctx.addIssue({ code: "custom", path: ["overview"], message: "lessons need an `overview` list (Odin's lesson overview)" });
    }
    if (f.checklist.length > 0 && f.kind !== "lab" && f.kind !== "individual") {
      ctx.addIssue({ code: "custom", path: ["checklist"], message: "`checklist` is only for kind: lab | individual" });
    }
  });
export type PageFrontmatter = z.infer<typeof pageFrontmatterSchema>;

/* -------------------------------------------------------------------- quiz */

const questionBase = {
  id: slug,
  q: z.string().min(1),
  /** Code the question is about, shown highlighted under it. */
  code: z.string().min(1).optional(),
  /** Default: php. */
  codeLang: z.enum(["php", "html"]).optional(),
  explain: z.string().optional(),
  tags: z.array(z.string()).default([]),
};

export const questionSchema = z.discriminatedUnion("type", [
  z.object({ ...questionBase, type: z.literal("single"), options: z.array(z.string()).min(2), answer: z.number().int().min(0) }).strict(),
  z.object({ ...questionBase, type: z.literal("multiple"), options: z.array(z.string()).min(2), answer: z.array(z.number().int().min(0)).min(1) }).strict(),
  z.object({ ...questionBase, type: z.literal("numeric"), answer: z.number(), tolerance: z.number().min(0).default(0) }).strict(),
  z
    .object({
      ...questionBase,
      type: z.literal("text"),
      answer: z.union([z.string(), z.array(z.string()).min(1)]),
      /** Format-aware compare (§3.5): `hex` or `bits` ignore all whitespace (and `0x` for hex). */
      format: z.enum(["hex", "bits"]).optional(),
    })
    .strict(),
  /** Write PHP: graded by running `tests` (src/php/checks.ts) in the reader's browser. */
  z.object({ ...questionBase, type: z.literal("code"), file: z.string().default("index.php"), starter: z.string().min(1), solution: z.string().min(1), tests: checksSchema }).strict(),
  z.object({ ...questionBase, type: z.literal("order"), options: z.array(z.string()).min(2), answer: z.array(z.number().int().min(0)).min(2) }).strict(),
]);
export type Question = z.infer<typeof questionSchema>;
export type TextFormat = "hex" | "bits";

/**
 * Is `answer` a valid accepted answer for a `text` question with this `format`?
 * `bits`: only 0/1 once whitespace is stripped. `hex`: only hex digits once
 * whitespace and an optional leading `0x`/`0X` are stripped. Grading
 * (`src/assess/grade.ts`) normalizes the same way.
 */
export function isValidFormatted(answer: string, format: TextFormat): boolean {
  const s = answer.replace(/\s+/g, "");
  return format === "bits" ? /^[01]+$/.test(s) : /^[0-9a-f]+$/i.test(s.replace(/^0x/i, ""));
}

export const quizSchema = z
  .object({
    id: slug,
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    draft: z.boolean().default(false),
    questions: z.array(questionSchema).min(1),
  })
  .strict()
  .superRefine((quiz, ctx) => {
    const seen = new Set<string>();
    quiz.questions.forEach((q, i) => {
      if (seen.has(q.id)) ctx.addIssue({ code: "custom", path: ["questions", i, "id"], message: `duplicate question id "${q.id}"` });
      seen.add(q.id);
      const n = "options" in q ? q.options.length : 0;
      const idx = q.type === "single" ? [q.answer] : q.type === "multiple" || q.type === "order" ? q.answer : [];
      for (const a of idx) {
        if (a >= n) ctx.addIssue({ code: "custom", path: ["questions", i, "answer"], message: `answer index ${a} out of range (${n} options)` });
      }
      if (q.type === "text" && q.format) {
        const accepted = Array.isArray(q.answer) ? q.answer : [q.answer];
        for (const a of accepted) {
          if (!isValidFormatted(a, q.format)) {
            const want = q.format === "bits" ? "only 0 and 1" : "only hex digits (with an optional 0x)";
            ctx.addIssue({ code: "custom", path: ["questions", i, "answer"], message: `format: ${q.format} answer "${a}" must contain ${want}, spaces aside` });
          }
        }
      }
      if (q.type === "order" && (q.answer.length !== n || new Set(q.answer).size !== n)) {
        ctx.addIssue({ code: "custom", path: ["questions", i, "answer"], message: "order answer must be a permutation of all options" });
      }
    });
  });
export type Quiz = z.infer<typeof quizSchema>;

/* -------------------------------------------------------------------- exam */

/**
 * exam.yaml: the practice exam (§3.5). Draws `count` questions tagged `exam`
 * from each listed module's quizzes, in a seeded random order per attempt.
 */
export const examSchema = z
  .object({
    title: z.string().min(1).optional(),
    /** Minutes. Omit for an untimed exam. */
    timeLimit: z.number().int().positive().optional(),
    /** Percent of correct answers that counts as passing the practice exam. */
    passPercent: z.number().int().min(1).max(100).default(50),
    pools: z
      .array(z.object({ module: slug, count: z.number().int().positive() }).strict())
      .min(1),
  })
  .strict()
  .superRefine((e, ctx) => {
    const seen = new Set<string>();
    e.pools.forEach((p, i) => {
      if (seen.has(p.module)) ctx.addIssue({ code: "custom", path: ["pools", i, "module"], message: `module "${p.module}" listed twice` });
      seen.add(p.module);
    });
  });
export type ExamConfig = z.infer<typeof examSchema>;

/* ---------------------------------------------------------------- glossary */

export const glossarySchema = z.object({
  terms: z.array(z.object({ id: slug, term: z.string().min(1), definition: z.string().min(1), see: z.array(z.string()).default([]) }).strict()),
});
export type Glossary = z.infer<typeof glossarySchema>;

/* --------------------------------------------------------------- redirects */

/** content/redirects.yaml: renamed slugs (§3.1). Paths are `course/module/item` without locale. */
export const redirectsSchema = z.object({
  redirects: z
    .array(
      z
        .object({
          from: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/, "use course/module/item"),
          to: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/, "use course/module/item"),
        })
        .strict(),
    )
    .default([]),
});
export type Redirect = z.infer<typeof redirectsSchema>["redirects"][number];

/* ---------------------------------------------------------------- upcoming */

/**
 * content/upcoming.yaml: courses announced in the catalog before they have
 * content. Title only (no invented facts); the card is not a link. `id` is the
 * slug the course will get, so it must not clash with an existing course.
 */
export const upcomingSchema = z.object({
  upcoming: z
    .array(
      z
        .object({
          id: slug,
          title: localized,
          /** Same meaning as in course.yaml: ported from Moodle, or written from scratch. Sets the card's line. */
          attribution: z.enum(["ported-with-tweaks", "original"]),
          locales: z.array(locale).min(1).default(["ro"]),
          /** Cover drawing, path relative to content/ (e.g. `upcoming/<id>.svg`); same rules as a course cover. */
          cover: z.string().optional(),
        })
        .strict(),
    )
    .default([]),
});
export type UpcomingCourse = z.infer<typeof upcomingSchema>["upcoming"][number];
