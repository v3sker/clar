/**
 * Build-time validation (ARCHITECTURE.md §6). Used by `npm run content:check`
 * and by tests. Schema/structure problems come from the loader; this adds the
 * checks that need the MDX bodies: lesson layout, Check references, links,
 * component names, and repo hygiene (no source materials). Assessment-quality
 * lints (lint-assess.ts) are warnings only.
 */
import fs from "node:fs";
import path from "node:path";
import { SHARED_MDX_COMPONENTS } from "@/components/mdx/names";
import { strings } from "@/i18n";
import { codepoint, findCedillas, lintExamPool, lintQuiz } from "./lint-assess";
import { hasLocalePrefix, localizeHref } from "./links";
import { examEligible, loadContent, type ContentIndex, type ContentIssue, type CourseEntry } from "./loader";
import { analyzeMdx } from "./mdx";
import type { Locale } from "./schema";

/** Source-material formats that must never be committed (§8). */
const FORBIDDEN_EXT = new Set([".pdf", ".ppt", ".pptx", ".doc", ".docx", ".odp", ".djvu"]);

export type CheckResult = { index: ContentIndex; issues: ContentIssue[] };

export type ValidateOptions = {
  root?: string;
  /** Course slugs registered in src/content/course-components.ts, with their component names. */
  courseComponents?: Record<string, string[]>;
};

/** Every page path the static export will contain (trailing slash, no hash). */
export function routeSet(index: ContentIndex): Set<string> {
  const routes = new Set<string>(["/", "/about/"]);
  for (const c of index.courses) {
    for (const loc of c.meta.locales) {
      routes.add(`/${loc}/`);
      routes.add(`/${loc}/${c.slug}/`);
      routes.add(`/${loc}/${c.slug}/glossary/`);
      routes.add(`/${loc}/${c.slug}/exam/`);
      for (const m of c.modules) for (const i of m.items) routes.add(`/${loc}/${c.slug}/${m.slug}/${i.slug}/`);
    }
  }
  return routes;
}

export async function validateContent(opts: ValidateOptions = {}): Promise<CheckResult> {
  const index = loadContent(opts.root);
  const issues: ContentIssue[] = [...index.issues];
  const rel = (f: string) => path.relative(path.dirname(index.root), f);
  const error = (file: string, message: string) => issues.push({ file: rel(file), message, level: "error" });
  const warn = (file: string, message: string) => issues.push({ file: rel(file), message, level: "warning" });

  // §8: no source materials anywhere under content/.
  for (const file of walk(index.root)) {
    if (FORBIDDEN_EXT.has(path.extname(file).toLowerCase())) {
      error(file, "source material file (PDF/slides/doc) must never be committed; cite it in `sources:` instead");
    }
  }

  // Romanian uses comma-below ș ț, never the cedilla forms (warning).
  for (const file of walk(index.root)) {
    if (!/\.(mdx|ya?ml)$/.test(file)) continue;
    for (const c of findCedillas(fs.readFileSync(file, "utf8"))) {
      warn(`${file}:${c.line}`, `cedilla "${c.char}" (${codepoint(c.char)}) at column ${c.column}: use "${c.fix}" (${codepoint(c.fix)})`);
    }
  }

  const routes = routeSet(index);
  const registered = opts.courseComponents ?? {};

  for (const course of index.courses) {
    if (course.hasComponents && !registered[course.slug]) {
      error(path.join(course.dir, "components"), "course components are not registered in src/content/course-components.ts");
    }
    const known = new Set<string>([...SHARED_MDX_COMPONENTS, ...(registered[course.slug] ?? [])]);
    await validateCourse(course, known, routes, error, warn);
    lintAssessment(course, warn);
  }
  for (const slug of Object.keys(registered)) {
    if (!index.courses.some((c) => c.slug === slug)) {
      error(path.join(index.root, "courses", slug), "registered in course-components.ts but the course does not exist");
    }
  }

  // Redirects: the old path must be gone, the new one must exist.
  const live = new Set(index.courses.flatMap((c) => c.modules.flatMap((m) => m.items.map((i) => `${c.slug}/${m.slug}/${i.slug}`))));
  const rfile = path.join(index.root, "redirects.yaml");
  for (const r of index.redirects) {
    if (live.has(r.from)) error(rfile, `redirect from "${r.from}" but that item still exists`);
    if (!live.has(r.to)) error(rfile, `redirect to "${r.to}" but no such item`);
  }

  return { index, issues };
}

async function validateCourse(
  course: CourseEntry,
  known: Set<string>,
  routes: Set<string>,
  error: (file: string, message: string) => void,
  warn: (file: string, message: string) => void,
) {
  for (const mod of course.modules) {
    for (const item of mod.items) {
      for (const [loc, src] of Object.entries(item.sources)) {
        if (!src || item.kind === "quiz") continue;
        const H = strings(loc as Locale).headings;
        let a;
        try {
          a = await analyzeMdx(src.body);
        } catch (e) {
          error(src.file, `MDX does not compile: ${(e as Error).message}`);
          continue;
        }

        for (const name of new Set(a.components)) {
          if (/^[A-Z]/.test(name) && !known.has(name)) {
            error(src.file, `unknown component <${name}> (shared: ${[...known].join(", ")})`);
          }
        }

        for (const ref of a.checks) {
          const [quizId, qid] = ref.split("#");
          const quiz = course.quizzes.get(quizId);
          if (!quiz) error(src.file, `<Check q="${ref}">: no quiz "${quizId}" in this course`);
          else if (!qid || !quiz.questions.some((q) => q.id === qid)) error(src.file, `<Check q="${ref}">: no question "${qid}" in quiz "${quizId}"`);
        }

        for (const url of a.links) {
          if (/^(https?:|mailto:)/.test(url) || url.startsWith("#")) continue;
          if (!url.startsWith("/")) {
            error(src.file, `relative link "${url}": use a course-root path like /<course>/<module>/<item>/`);
            continue;
          }
          if (hasLocalePrefix(url)) {
            const fixed = url.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
            error(src.file, `link "${url}" includes a locale: write "${fixed}" (the page's locale is added when rendering)`);
            continue;
          }
          const p = localizeHref(url, loc).split("#")[0].split("?")[0];
          const normalized = p.endsWith("/") ? p : `${p}/`;
          if (!routes.has(normalized)) error(src.file, `broken internal link "${url}"`);
        }

        // §3.3 lesson layout. Drafts may be incomplete.
        if (item.kind !== "lesson" || item.draft) continue;
        const h2 = a.h2;
        const at = (h: string) => h2.indexOf(h);
        if (h2[0] !== H.intro) error(src.file, `lesson must start with "## ${H.intro}" (found ${h2[0] ? `"## ${h2[0]}"` : "no ## heading"})`);
        const iCheck = at(H.check);
        if (iCheck < 0) error(src.file, `lesson needs a "## ${H.check}" section`);
        const iTask = at(H.task);
        const iRes = at(H.resources);
        if (iCheck >= 0 && iTask >= 0 && iTask < iCheck) error(src.file, `"## ${H.task}" must come after "## ${H.check}"`);
        if (iRes >= 0 && iRes !== h2.length - 1) error(src.file, `"## ${H.resources}" must be the last section`);
        if (iCheck >= 0) {
          const after = h2.slice(iCheck + 1).filter((h) => h !== H.task && h !== H.resources);
          if (after.length) error(src.file, `only "## ${H.task}" and "## ${H.resources}" may follow "## ${H.check}" (found "## ${after[0]}")`);
        }
        if (a.checks.length === 0) error(src.file, `"## ${H.check}" needs at least one <Check q="quiz-id#question-id" />`);
        if (a.checks.length > 3) warn(src.file, `${a.checks.length} <Check> cards; the layout asks for 1–3`);
      }

      const fm = item.frontmatter;
      if (fm && fm.checklist.length) {
        const ids = fm.checklist.map((c) => c.id);
        if (new Set(ids).size !== ids.length) error(item.sources.ro!.file, "checklist ids must be unique");
      }
    }
  }
}

/** PEDAGOGY §3 checks that are mechanical. Warnings only; drafts are exempt. */
function lintAssessment(course: CourseEntry, warn: (file: string, message: string) => void) {
  for (const mod of course.modules) {
    for (const item of mod.items) {
      if (!item.quiz || item.draft) continue;
      const file = item.sources.ro!.file;
      for (const f of lintQuiz(item.quiz)) warn(file, f.questionId ? `question "${f.questionId}": ${f.message}` : f.message);
    }
  }
  if (!course.exam) return;
  const efile = path.join(course.dir, "exam.yaml");
  for (const pool of course.exam.pools) {
    const mod = course.modules.find((m) => m.slug === pool.module);
    if (!mod) continue; // the loader already reports this as an error
    const msg = lintExamPool(pool.module, examEligible(mod).length, pool.count);
    if (msg) warn(efile, msg);
  }
}

function* walk(dir: string): Generator<string> {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules") continue;
      yield* walk(full);
    } else yield full;
  }
}
