/**
 * Content loader: reads content/, validates it with the zod schemas and builds
 * the in-memory index that routes (generateStaticParams) and pages use.
 *
 * Runs at build time only (Node fs). Problems are collected as issues rather
 * than thrown, so `npm run content:check` can report all of them at once;
 * `getContentIndex()` throws if any error remains, which fails `next build`.
 */
import { checkCoverSvg, prepareCoverSvg } from "./cover";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import YAML from "yaml";
import type { ZodType } from "zod";
import {
  courseSchema,
  examSchema,
  glossarySchema,
  moduleSchema,
  pageFrontmatterSchema,
  quizSchema,
  redirectsSchema,
  upcomingSchema,
  slug as slugSchema,
  type CourseMeta,
  type ExamConfig,
  type Glossary,
  type ItemKind,
  type Locale,
  type ModuleMeta,
  type PageFrontmatter,
  type Question,
  type Quiz,
  type Redirect,
  type UpcomingCourse,
} from "./schema";

/** An upcoming course with its cover resolved to inline SVG markup (like `CourseEntry.cover`). */
export type UpcomingEntry = Omit<UpcomingCourse, "cover"> & { cover?: string };

export type ContentIssue = { file: string; message: string; level: "error" | "warning" };

export type ItemSource = {
  /** Absolute path of the file for this locale. */
  file: string;
  /** MDX body (without frontmatter); empty for quizzes. */
  body: string;
};

export type ItemEntry = {
  courseSlug: string;
  moduleSlug: string;
  slug: string;
  /** Progress key: `module/item`. Unique within a course. */
  id: string;
  kind: ItemKind;
  title: string;
  description: string;
  draft: boolean;
  gap: boolean;
  duration?: number;
  /** Frontmatter for MDX pages; undefined for quizzes. */
  frontmatter?: PageFrontmatter;
  quiz?: Quiz;
  /** Per-locale sources that exist. Romanian always exists. */
  sources: Partial<Record<Locale, ItemSource>>;
};

export type ModuleEntry = {
  courseSlug: string;
  slug: string;
  dir: string;
  number: number;
  meta: ModuleMeta;
  items: ItemEntry[];
};

export type CourseEntry = {
  slug: string;
  dir: string;
  meta: CourseMeta;
  modules: ModuleEntry[];
  glossary: Partial<Record<Locale, Glossary>>;
  /** Every quiz in the course, by quiz id. */
  quizzes: Map<string, Quiz>;
  hasComponents: boolean;
  /** Inline SVG markup of `cover`, checked by `checkCoverSvg`. */
  cover?: string;
  /** Practice-exam config from exam.yaml, if the course has one. */
  exam?: ExamConfig;
};

export type ContentIndex = {
  root: string;
  courses: CourseEntry[];
  redirects: Redirect[];
  /** Courses announced in the catalog before they have content (content/upcoming.yaml). */
  upcoming: UpcomingEntry[];
  issues: ContentIssue[];
};

const LOCALE_FILE = /^(?<slug>[a-z0-9-]+)\.(?<locale>[a-z]{2})\.(?<ext>mdx|yaml)$/;
/** Files that may sit in a module folder without being listed in `items`. */
const MODULE_RESERVED = new Set(["module.yaml"]);
/** Entries that may sit in a course folder. */
const COURSE_ALLOWED = new Set(["course.yaml", "exam.yaml", "modules", "components", "lib", "assets", "README.md"]);

export function defaultContentRoot() {
  return path.join(process.cwd(), "content");
}

export function loadContent(root = defaultContentRoot()): ContentIndex {
  const issues: ContentIssue[] = [];
  const rel = (f: string) => path.relative(path.dirname(root), f);
  const error = (file: string, message: string) => issues.push({ file: rel(file), message, level: "error" });
  const warn = (file: string, message: string) => issues.push({ file: rel(file), message, level: "warning" });

  function parse<T>(schema: ZodType<T>, data: unknown, file: string): T | undefined {
    const r = schema.safeParse(data);
    if (r.success) return r.data;
    for (const i of r.error.issues) error(file, `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}`);
    return undefined;
  }
  function readYaml(file: string): unknown {
    try {
      return YAML.parse(fs.readFileSync(file, "utf8"));
    } catch (e) {
      error(file, `invalid YAML: ${(e as Error).message}`);
      return undefined;
    }
  }

  const coursesDir = path.join(root, "courses");
  const courses: CourseEntry[] = [];

  for (const courseSlug of listDirs(coursesDir)) {
    const dir = path.join(coursesDir, courseSlug);
    if (!slugSchema.safeParse(courseSlug).success) {
      error(dir, "course folder name is the course slug and must be kebab-case");
      continue;
    }
    for (const entry of fs.readdirSync(dir)) {
      if (entry.startsWith(".")) continue;
      if (/^glossary\.[a-z]{2}\.yaml$/.test(entry)) continue;
      if (!COURSE_ALLOWED.has(entry)) error(path.join(dir, entry), "unexpected file in course folder");
    }
    const courseFile = path.join(dir, "course.yaml");
    if (!fs.existsSync(courseFile)) {
      error(dir, "missing course.yaml");
      continue;
    }
    const meta = parse(courseSchema, readYaml(courseFile), courseFile);
    if (!meta) continue;

    // Modules: folder name may carry a number prefix (`01-fundamentals`); module.yaml `id` is the slug.
    const modulesDir = path.join(dir, "modules");
    const moduleDirs = new Map<string, string>();
    for (const folder of listDirs(modulesDir)) {
      const mdir = path.join(modulesDir, folder);
      const mfile = path.join(mdir, "module.yaml");
      if (!fs.existsSync(mfile)) {
        error(mdir, "missing module.yaml");
        continue;
      }
      const raw = readYaml(mfile) as { id?: unknown } | undefined;
      const id = typeof raw?.id === "string" ? raw.id : folder.replace(/^\d+-/, "");
      if (moduleDirs.has(id)) error(mdir, `duplicate module id "${id}"`);
      moduleDirs.set(id, mdir);
      if (!meta.modules.includes(id)) error(mdir, `module "${id}" is not listed in course.yaml \`modules\` (orphan)`);
    }

    const quizzes = new Map<string, Quiz>();
    const modules: ModuleEntry[] = [];
    const seenModules = new Set<string>();

    meta.modules.forEach((moduleSlug, mIndex) => {
      if (seenModules.has(moduleSlug)) error(courseFile, `module "${moduleSlug}" listed twice`);
      seenModules.add(moduleSlug);
      const mdir = moduleDirs.get(moduleSlug);
      if (!mdir) {
        error(courseFile, `module "${moduleSlug}" has no folder with module.yaml (id: ${moduleSlug})`);
        return;
      }
      const mfile = path.join(mdir, "module.yaml");
      const mmeta = parse(moduleSchema, readYaml(mfile), mfile);
      if (!mmeta) return;

      // Index the module folder's localized files by slug.
      const files = new Map<string, Partial<Record<string, { file: string; ext: string }>>>();
      for (const entry of fs.readdirSync(mdir)) {
        if (entry.startsWith(".") || MODULE_RESERVED.has(entry)) continue;
        const full = path.join(mdir, entry);
        const m = LOCALE_FILE.exec(entry);
        if (!m?.groups) {
          error(full, "unexpected file in module folder (expected <slug>.<locale>.mdx|yaml)");
          continue;
        }
        const { slug, locale, ext } = m.groups;
        if (!meta.locales.includes(locale as Locale)) {
          error(full, `locale "${locale}" is not in course.yaml \`locales\``);
          continue;
        }
        const byLocale = files.get(slug) ?? {};
        if (byLocale[locale]) error(full, `two files for "${slug}" in locale ${locale}`);
        byLocale[locale] = { file: full, ext };
        files.set(slug, byLocale);
      }
      for (const fslug of files.keys()) {
        if (!mmeta.items.includes(fslug)) error(path.join(mdir, fslug), `"${fslug}" is not listed in module.yaml \`items\` (orphan)`);
      }

      const items: ItemEntry[] = [];
      const seenItems = new Set<string>();
      for (const itemSlug of mmeta.items) {
        if (seenItems.has(itemSlug)) error(mfile, `item "${itemSlug}" listed twice`);
        seenItems.add(itemSlug);
        const byLocale = files.get(itemSlug);
        const base = byLocale?.ro;
        if (!base) {
          error(mfile, `item "${itemSlug}" has no ${itemSlug}.ro.mdx or ${itemSlug}.ro.yaml`);
          continue;
        }
        const id = `${moduleSlug}/${itemSlug}`;
        const sources: ItemEntry["sources"] = {};
        let item: ItemEntry | undefined;

        for (const [loc, f] of Object.entries(byLocale)) {
          if (!f) continue;
          if (f.ext !== base.ext) error(f.file, `all locales of "${itemSlug}" must use the same format (.${base.ext})`);
          if (f.ext === "yaml") {
            const quiz = parse(quizSchema, readYaml(f.file), f.file);
            if (!quiz) continue;
            sources[loc as Locale] = { file: f.file, body: "" };
            if (loc === "ro") {
              if (quizzes.has(quiz.id)) error(f.file, `quiz id "${quiz.id}" is used twice in this course`);
              quizzes.set(quiz.id, quiz);
              item = {
                courseSlug,
                moduleSlug,
                slug: itemSlug,
                id,
                kind: "quiz",
                title: quiz.title ?? "Test",
                description: quiz.description ?? "",
                draft: quiz.draft,
                gap: false,
                quiz,
                sources,
              };
            }
          } else {
            const raw = fs.readFileSync(f.file, "utf8");
            let fm: ReturnType<typeof matter>;
            try {
              fm = matter(raw);
            } catch (e) {
              error(f.file, `invalid frontmatter: ${(e as Error).message}`);
              continue;
            }
            const front = parse(pageFrontmatterSchema, fm.data, f.file);
            if (!front) continue;
            sources[loc as Locale] = { file: f.file, body: fm.content };
            if (loc === "ro") {
              item = {
                courseSlug,
                moduleSlug,
                slug: itemSlug,
                id,
                kind: front.kind,
                title: front.title,
                description: front.description,
                draft: front.draft,
                gap: front.gap,
                duration: front.duration,
                frontmatter: front,
                sources,
              };
            }
          }
        }
        if (item) items.push(item);
      }

      modules.push({ courseSlug, slug: moduleSlug, dir: mdir, number: mmeta.number ?? mIndex + 1, meta: mmeta, items });
    });

    const glossary: CourseEntry["glossary"] = {};
    for (const loc of meta.locales) {
      const gfile = path.join(dir, `glossary.${loc}.yaml`);
      if (!fs.existsSync(gfile)) continue;
      const g = parse(glossarySchema, readYaml(gfile), gfile);
      if (g) glossary[loc] = g;
    }

    const hasComponents =
      fs.existsSync(path.join(dir, "components", "index.ts")) || fs.existsSync(path.join(dir, "components", "index.tsx"));

    if (meta.sample) warn(courseFile, "sample course (marked `sample: true`); remove before the catalog goes public");

    let exam: ExamConfig | undefined;
    const efile = path.join(dir, "exam.yaml");
    if (fs.existsSync(efile)) {
      exam = parse(examSchema, readYaml(efile), efile);
      for (const pool of exam?.pools ?? []) {
        const mod = modules.find((m) => m.slug === pool.module);
        if (!mod) {
          error(efile, `pool module "${pool.module}" is not a module of this course`);
          continue;
        }
        const available = examEligible(mod).length;
        if (available < pool.count) {
          error(efile, `module "${pool.module}" has ${available} question(s) tagged \`exam\`, the pool asks for ${pool.count}`);
        }
      }
    }

    let cover: string | undefined;
    if (meta.cover) {
      const cfile = path.join(dir, meta.cover);
      if (!fs.existsSync(cfile)) error(courseFile, `cover "${meta.cover}" does not exist`);
      else {
        const svg = fs.readFileSync(cfile, "utf8");
        const problems = checkCoverSvg(svg);
        for (const p of problems) error(cfile, `cover: ${p}`);
        if (problems.length === 0) cover = prepareCoverSvg(svg);
      }
    }

    courses.push({ slug: courseSlug, dir, meta, modules, glossary, quizzes, hasComponents, exam, cover });
  }

  let redirects: Redirect[] = [];
  const rfile = path.join(root, "redirects.yaml");
  if (fs.existsSync(rfile)) {
    redirects = parse(redirectsSchema, readYaml(rfile) ?? {}, rfile)?.redirects ?? [];
  }

  const upcoming: UpcomingEntry[] = [];
  const ufile = path.join(root, "upcoming.yaml");
  if (fs.existsSync(ufile)) {
    const taken = new Set(courses.map((c) => c.slug));
    for (const u of parse(upcomingSchema, readYaml(ufile) ?? {}, ufile)?.upcoming ?? []) {
      let cover: string | undefined;
      if (u.cover) {
        const cfile = path.join(root, u.cover);
        if (!fs.existsSync(cfile)) error(ufile, `cover "${u.cover}" of "${u.id}" does not exist`);
        else {
          const svg = fs.readFileSync(cfile, "utf8");
          const problems = checkCoverSvg(svg);
          for (const p of problems) error(cfile, `cover: ${p}`);
          if (problems.length === 0) cover = prepareCoverSvg(svg);
        }
      }
      upcoming.push({ ...u, cover });
      if (taken.has(u.id)) error(ufile, `upcoming course "${u.id}" already exists in content/courses or is listed twice; remove it from upcoming.yaml`);
      taken.add(u.id);
    }
  }

  return { root, courses, redirects, upcoming, issues };
}

/** Questions of a module that the practice exam may draw (`tags: [exam]`, quiz not a draft). */
export function examEligible(mod: ModuleEntry): { quizId: string; question: Question }[] {
  return mod.items.flatMap((i) =>
    i.quiz && !i.draft ? i.quiz.questions.filter((q) => q.tags.includes("exam")).map((question) => ({ quizId: i.quiz!.id, question })) : [],
  );
}

function listDirs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort();
}

/* ------------------------------------------------------------------ access */

let cached: ContentIndex | undefined;

/** The validated index for the app. Throws on any content error. */
export function getContentIndex(): ContentIndex {
  if (cached && process.env.NODE_ENV === "production") return cached;
  const index = loadContent();
  const errors = index.issues.filter((i) => i.level === "error");
  if (errors.length > 0) {
    throw new Error(
      `Content has ${errors.length} error(s); run \`npm run content:check\`:\n` +
        errors.map((e) => `  ${e.file}: ${e.message}`).join("\n"),
    );
  }
  cached = index;
  return index;
}

export function getCourse(slug: string): CourseEntry | undefined {
  return getContentIndex().courses.find((c) => c.slug === slug);
}

/** Items in reading order across the whole course. */
export function flatItems(course: CourseEntry): ItemEntry[] {
  return course.modules.flatMap((m) => m.items);
}

/** Items that count toward progress totals (§6: drafts excluded). */
export function countedItems(course: CourseEntry): ItemEntry[] {
  return flatItems(course).filter((i) => !i.draft);
}

export function findItem(course: CourseEntry, moduleSlug: string, itemSlug: string) {
  const mod = course.modules.find((m) => m.slug === moduleSlug);
  const item = mod?.items.find((i) => i.slug === itemSlug);
  if (!mod || !item) return undefined;
  const all = flatItems(course);
  const pos = all.indexOf(item);
  return { module: mod, item, prev: all[pos - 1], next: all[pos + 1] };
}

export function itemHref(locale: string, item: Pick<ItemEntry, "courseSlug" | "moduleSlug" | "slug">) {
  return `/${locale}/${item.courseSlug}/${item.moduleSlug}/${item.slug}/`;
}

export function localize(text: Record<string, string>, locale: string): string {
  return text[locale] ?? text.ro;
}
