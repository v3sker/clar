# Clar architecture

Clear, structured courses, by students for students: university courses (starting with USM Moodle) rebuilt from their PDFs, and courses written from scratch. This document is the contract between the sessions that build the app and the sessions that write courses. Change it here first, then in code.

Status: **v0.5** (2026-12-10). v0.2 decisions approved by the owner; v0.3 records what workstream A settled while building the skeleton; v0.4 records what workstream C settled for assessments (§3.5, §5); v0.5 (CTO) aligns §2 onward with `main` after workstreams A–C merged and marks what is still planned.

Ownership: §1 belongs to the CEO, §2 onward to the CTO (`docs/ORG.md`). Items marked *planned* are agreed but not built yet.

## 1. Principles

1. **Content is code.** Courses live in this repo as MDX + YAML, reviewed through pull requests. No database, no CMS.
2. **Static first.** The whole site is pre-rendered (`output: 'export'`). It must run on any static host (GitHub Pages, Cloudflare Pages, Vercel) with no server.
3. **Progress belongs to the browser.** Stored in `localStorage` behind one interface, so a sync backend can be added later without touching UI code.
4. **Odin's skeleton, our flesh.** Course → module → lesson structure, lesson layout and "mark complete" flow follow The Odin Project. On top of that we add interactive instruments, story scenes, quizzes, labs and practice exams.
5. **Practical over abstract, but never wrong.** Lead with a picture, story or worked example, then the rule. Keep theory where it is the point. Every number comes from the professor's materials or from tested code.
6. **The professor's course, credited.** Every ported course says clearly that it is Professor X's course, published on Moodle, ported by students with minor tweaks, and names the student contributors.
7. **Design: Odin for structure, Apple for feel.** Page structure and flows follow The Odin Project; visual design and motion follow the `apple-design` skill (restraint, typography, depth, fluid interruptible motion, reduced-motion support). Any session doing UI work loads that skill first.

## 2. Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript, `output: 'export'`, `trailingSlash: true`; Node ≥ 20.9 (`.nvmrc`: 22) | Requested; static export keeps hosting free and simple |
| Content | MDX for lessons, YAML for metadata/quizzes, validated with zod | Lessons need embedded React instruments; metadata must be machine-checked |
| MDX compile | `@mdx-js/mdx` (`compile` to analyze in `content:check`, `evaluate` to render at build time) inside the in-house loader in `src/content/` (`mdx.ts`); frontmatter via `gray-matter`, YAML via `yaml`, `remark-gfm`, `rehype-slug` | No dependency on a young content framework; full control over validation |
| Math | `remark-math` + `rehype-katex`; `katex` stays on the major.minor line `rehype-katex` depends on, so its stylesheet matches the rendered HTML | Crypto and most USM courses are math-heavy |
| Code | Shiki at build time (`@shikijs/rehype`) | Zero runtime cost |
| PHP sandboxes | PHP 8.3 as WebAssembly (`php-wasm`, Apache-2.0), self-hosted under `/php/`, run in a Web Worker; CodeMirror 6 as the editor. Both load only on the first run or edit | Real PHP with no server, so the site stays a static export ([decision 0001](decisions/0001-php-in-the-browser.md)) |
| Diagrams | Hand-made SVG React components; Mermaid allowed for simple flowcharts (*planned*: not installed; adding it needs a CTO dependency decision) | Original visuals, themeable via CSS variables |
| Styling | Tailwind CSS + CSS variables for design tokens (light/dark) | Fast for app UI; tokens keep course visuals consistent |
| Client state | Small in-house store (`src/progress/store.ts`) read through `useSyncExternalStore` hooks; no state library | Progress only; no global state library needed beyond that |
| Search | Pagefind (indexes the static build), *planned* | Works with static export, no server |
| Tests | Vitest (pure logic, content validation), Playwright (smoke + assessments at 1280/390, against the static export) | Instruments must match the professor's worked examples |
| CI | GitHub Actions (`.github/workflows/ci.yml`) on every PR and push to `main`: `content:check`, typecheck, lint, unit tests, `next build`, Playwright. Deploy: *planned* | One gate for every PR |

## 3. Content model

Mapping from Odin:

| Odin | Clar | Example |
|---|---|---|
| Path | Program/year (later; for now just a flat course catalog, filterable by faculty/program/year) | Informatică Aplicată, anul II |
| Course | **Course** | Criptografie și securitatea informației (`cryptography`) |
| Section | **Module** (follows the Moodle "Tema N" numbering) | Tema 4: Cifruri bloc (`block-ciphers`) |
| Lesson | **Lesson** | DES: funcția de rundă (`des-round-function`) |
| Project | **Lab** / **Individual work** | Laboratorul 3 |
| Knowledge check | **Quiz** (per module) + inline **Check** cards | |
| — | **Problems** (solved test-paper items), **Practice exam** (whole course), **Glossary** | |

### 3.1 Directory layout

```
content/
  redirects.yaml                   # renamed slugs (below)
  upcoming.yaml                    # courses announced before they have content: id (future slug), title, cover
  upcoming/                        # their cover SVGs
  courses/
    cryptography/
      course.yaml                  # titles per locale, professor, Moodle URL, faculty, program, year, semester,
                                   # locales, tags, attribution, contributors (see §8)
      glossary.ro.yaml
      exam.yaml                    # practice-exam config: which pools, how many items, time limit
      modules/
        01-fundamentals/
          module.yaml              # id, titles, goals, curriculum tags, ordered item list
          what-is-cryptography.ro.mdx
          ...
          quiz.ro.yaml             # question pool for this module
          problems.ro.mdx          # solved problems
          lab-1.ro.mdx             # lab (kind: lab) — same format for individual work (kind: individual)
      components/                  # course-specific React instruments (DES stepper, AES state, …)
      lib/                         # pure logic for those instruments + *.test.ts against the professor's examples
      assets/                      # images, original SVGs; cover.svg = the catalog cover (optional `cover` in course.yaml)
```

- **Slugs are English**, lowercase kebab-case, for courses, modules and items (`cryptography/block-ciphers/des-round-function`), whatever the content language. Titles are localized; slugs are not.
- **Order is explicit** in `module.yaml` (`items: [what-is-cryptography, ..., quiz, problems, lab-1]`) and `course.yaml` (`modules: [...]`). Folder number prefixes are for humans only; the module slug is `module.yaml`'s `id`, and an optional `number` gives the Moodle "Tema N" (defaults to position).
- **Items are files named `<item-slug>.<locale>.mdx`** (lesson, problems, lab, individual) **or `<item-slug>.<locale>.yaml`** (quiz). Every file in a module folder must be listed in `items`, every module folder in `modules`.
- **Item IDs are `module/item`** (e.g. `block-ciphers/des-round-function`): item slugs are unique per module, not per course, so this is the key used in progress.
- **IDs are slugs and are permanent.** Progress is keyed by them. Renaming a published slug requires an entry in `content/redirects.yaml`, which the build turns into redirect pages and a progress migration.
- **No source materials in the repo.** See §8.
- **Upcoming courses:** `content/upcoming.yaml` lists courses being written (`id`, localized `title`, `attribution` as in `course.yaml`, optional `locales`, optional `cover`: an SVG path relative to `content/`, e.g. `upcoming/<id>.svg`, checked like a course cover). The catalog shows them as cards that are not links (their one link invites help on the GitHub repository); `content:check` rejects an `id` that already exists under `courses/`. When the course lands, remove its entry.
- **Cover (optional):** `cover: assets/cover.svg` in `course.yaml` names an original 2:1 SVG drawn with design tokens. It is inlined on the catalog card and the course page, so `content:check` rejects scripts, links, `id`s and hard-coded colours (`src/content/cover.ts`). Courses without one get a pattern generated from the slug.
- **Locales:** one file per locale (`*.ro.mdx`, later `*.ru.mdx`). Same slug across locales; progress is locale-independent. Missing translation falls back to Romanian with a banner (*planned*, with Russian; today only `ro` exists and UI strings in `src/i18n` already fall back key by key).

### 3.2 Lesson frontmatter

```yaml
---
title: "DES: funcția de rundă"
description: One line for the module page and SEO.
overview:                       # Odin's "Lesson overview": what you'll learn about (max ~7)
  - Expansiunea E de la 32 la 48 de biți.
  - ...
duration: 25                    # minutes, estimate
gap: false                      # true = topic in curriculum but no Moodle material → banner
draft: false                    # drafts render "în pregătire", excluded from progress totals
sources: [ "Tema 4 — prezentare 2026, slides 12–19" ]   # human-readable reference to the Moodle material, never the file itself
kind: lesson                    # lesson (default) | problems | lab | individual
---
```

The layout renders `overview` as the "Ce vei învăța" box above the body (required for lessons), so the MDX body does not repeat it.

### 3.3 Lesson body layout (Odin-derived, enforced by lint)

1. `## Introducere` — why this matters, ideally a story/scene or a picture.
2. Custom sections — visual or worked example first, then the rule. Abstract theory stays where it's the point.
3. `## Verifică-te` — 1–3 `<Check q="quiz-id#n" />` cards (Odin's knowledge check, but interactive).
4. `## Sarcină` (optional) — exercises, usually linking to the module's solved problems or the lab.
5. `## Resurse suplimentare` (optional).

The right-side "Pe această pagină" TOC and the bottom bar (Course · Mark complete · Next) come from the layout, not the MDX.

### 3.4 MDX component vocabulary

Shared (in `src/components/mdx/`, available to every course):
`Callout` (`def|note|warn|key|slide-erratum`), `Example`, `Solution` (collapsible), `Check`, `Figure`, `Steps`/`Stepper` (play/step/slider + full step table), `Scene` (animated story with the fixed cast Alice/Bob/Eva and relabeling), `Num` and `Eq` (math helpers: number in a base, numbered display equation), `Ct` (monospace ciphertext/bits), `Step` (declarative step inside `Stepper`), `Table` (scroll-wrapped), `PhpSandbox` and `PhpExercise` (runnable PHP, below).

**Runnable PHP** (`src/php/`, `src/components/php/`): the fenced code blocks inside `PhpSandbox`/`PhpExercise` are the files of a small project. One run is one HTTP request: `engine.ts` executes PHP, `browser.ts` keeps cookies and sessions, follows redirects and serves static files, `checks.ts` grades. The same code runs in the reader's browser (`worker.ts`) and in Vitest (`node.ts`), so a course test can run every example and solution (`content/courses/web-development-php/lib/course.test.ts`). A script is stopped after 5 seconds. The code shows as highlighted static HTML, with its expected output, before anything loads. Syntax: [AUTHORING.md](AUTHORING.md#php-sandboxes-and-exercises).

Course-specific: exported from `content/courses/<id>/components/index.ts(x)` and registered with a static import in `src/content/course-components.ts` (bundlers need static paths; `content:check` fails if a course's components are not registered). They must keep logic in `lib/` with tests.

Shared components are registered in `src/components/mdx/index.tsx` and their names listed in `src/components/mdx/names.ts` (used by `content:check` to reject unknown components). Components that need build-time data, like `Check`, are bound per page in `buildMdxComponents`. All of the components listed above are built (workstreams A and B); `Check` is interactive (workstream C). Every shared component is demonstrated at `/dev/components/` (`src/app/dev/components/showcase.mdx`), a route outside the locale tree that is not in the catalog and is `noindex`. Example/Figure/Eq numbering uses CSS counters (restart per lesson). `Stepper` and `Scene` are client components whose full content (step table, static frames) is also in the server-rendered HTML, so they stay readable without JavaScript, with reduced motion and in print.

Internal links in MDX are locale-free and course-root absolute (`/<course>/<module>/<item>/`); the renderer prefixes the page's locale, so a `*.ru.mdx` links to Russian pages with the same text. `content:check` rejects links that include a locale (`/ro/...`) and relative links, and resolves the rest against the index. Site-wide pages (`/`, `/about/`) are written as-is.

### 3.5 Quizzes, problems, labs, exams

```yaml
# quiz.ro.yaml
id: m4-quiz
questions:
  - id: des-rounds            # stable, so Check cards and progress survive reordering
    type: single              # single | multiple | numeric | text (normalized compare) | order | code
    q: Câte runde are DES?
    options: ["8", "12", "16", "32"]
    answer: 2
    explain: "DES aplică 16 runde Feistel; $f$ ..."
    tags: [exam]              # eligible for the practice exam
```

- **`<Check q="quiz-id#question-id" />`** references a question by its quiz's `id` (unique within the course) and the question's `id`.
- **Problems** are MDX pages of solved items, the professor's test-paper format, with solutions collapsed.
- **Labs / individual work** are MDX with frontmatter `kind`, `deadlineHint`, `grading` (list of the professor's criteria), and a `checklist` of `{ id, text }` entries that the student ticks off (progress stores the ticked ids, so text can be edited freely).
- **Grading** is binary per question (no partial credit), in `src/assess/grade.ts`. `single`: the right index. `multiple`: exactly the right set. `order`: exactly the right sequence (the start arrangement is a seeded shuffle that is never already solved). `numeric`: the typed number (decimal comma, `−` and spaces accepted) within `tolerance`, absolute and inclusive. `text`: equal after normalizing case, whitespace, dashes and diacritics (so `ș`, `ş` and `s` match), against any accepted answer. With optional `format: hex | bits` (only on `text`), the compare instead strips all whitespace (and a leading `0x`/`0X` for hex) and ignores case; input that is not valid hex / only 0 and 1 is wrong, and `content:check` rejects accepted answers that are not valid for the format; the input's placeholder names the format.
- **Code questions:** any question may show `code` (`codeLang: php | html`). Type `code` gives a `starter`, a `solution` and `tests` (the checks of `PhpExercise`); it is right when all tests pass. The tests run in the reader's browser.
- **Quiz page** shows all questions, one "check" for the set, feedback with `explain` per question, a score and retry. The stored score is a **percent, 0–100** (`best`, `last`); `answered[questionId]` is whether the *latest* answer to that question was right. **A quiz counts as complete at ≥ 70%**: reaching it marks the quiz item done automatically (it never un-marks; the manual "Mark complete" still works).
- **Check cards** record only into `answered` (`ProgressStore.recordAnswer`), not into `attempts`/`best`/`last`, so scattering Check cards through lessons does not distort quiz statistics.
- `q`, options and `explain` accept inline Markdown: `$math$` (KaTeX), `` `code` `` and `**bold**`. They are rendered to HTML at build time.
- **Practice exam** (`exam.yaml`, zod `examSchema`): `pools: [{ module, count }]`, optional `timeLimit` (minutes), `passPercent` (default 50). It draws `count` questions tagged `exam` from each listed module's quizzes, mixes them with a seeded shuffle per attempt, shows the score per module with links back to the lessons that carry a `Check` for each missed question (else the quiz), and stores `{ at, score, total, byModule }` via `recordExam`. An attempt in progress is kept in memory only; reloading abandons it. Problem items are **not** drawn (they are free-form, solved-with-solution pages with nothing to grade); only quiz questions are. `content:check` fails when a pool names an unknown module or asks for more questions than the module has tagged `exam`.

## 4. Routes

```
/                                         home: landing page (hero, what Clar is, link to the catalog); Romanian
/[locale]                                 catalog: every course for the locale, with covers and progress
/[locale]/[course]                        course page: modules with lesson lists + checkmarks (Odin course page)
/[locale]/[course]/[module]/[item]        lesson / quiz / problems / lab
/[locale]/[course]/exam                   practice exam
/[locale]/[course]/glossary
/about
/dev/components                           shared-component showcase (outside the locale tree, noindex)
/og/clar.png, /og/[locale]/[course].png   link-preview images (§10), PNGs written by a static route handler
```

Example: `/ro/cryptography/block-ciphers/des-round-function/`. The export uses trailing slashes (`trailingSlash: true`, one `index.html` per folder) so any static host serves clean URLs. Locale prefix from day one (`/ro/...`) so adding Russian doesn't break links (today `<html lang>` is fixed to `ro` in the root layout and pages set `lang` on their wrapper; per-locale `<html lang>` is *planned* before Russian); the rest of the path is English slugs (§3.1). `generateStaticParams` enumerates everything from the content index.

## 5. Progress (local)

One versioned document in `localStorage['clar.progress']`:

```ts
type ProgressDoc = {
  v: 1;
  courses: Record<CourseId, {
    items: Record<ItemId, { done: true; at: string }>;          // ItemId = "module/item"; lessons, quizzes, problems, labs marked complete
    quiz: Record<QuizId, { best: number; last: number; attempts: number; answered: Record<QuestionId, boolean> }>;   // best/last: percent 0–100
    checklists: Record<ItemId, string[]>;                        // ticked lab checklist items
    exams: { at: string; score: number; total: number; byModule: Record<ModuleId, [number, number]> }[];
    lastVisited?: string;                                         // ItemId of the last item opened (drives "Continuă")
  }>;
};
```

- All access goes through `ProgressStore` (`get`, `subscribe`, `markDone`, `recordQuiz`, `recordAnswer`, …). The local implementation is the only one now; a remote one can wrap it later.
- `migrate(doc)` runs on load; bump `v` on any shape change.
- `migrate` is defensive: it keeps every valid entry and drops invalid ones, never the whole document. Renamed slugs from `content/redirects.yaml` are moved on load.
- **Export / import** progress as a JSON file from the settings menu: the no-auth answer to "I switched laptops". Import **merges** into the current progress (union of completed items, best quiz scores), so importing an old file never loses work.
- Progress UI is client-only and renders after hydration (skeleton state first) to avoid mismatches with the static HTML.

## 6. Build-time validation (`npm run content:check`, runs in CI and before `next build`)

- zod-validate every YAML and frontmatter.
- Every `module.yaml` item exists; no orphan files; slugs unique.
- Every `<Check q=...>` points to an existing question; every internal link resolves.
- Lesson headings follow §3.3; no `draft` content counted in totals.
- A course `cover` exists and is a plain, token-coloured 2:1 SVG (§3.1).
- Course `lib/` tests pass (the professor's worked examples and official test vectors).
- Also enforced: every MDX file compiles; only registered components are used; no PDF/PPT(X)/DOC(X) anywhere under `content/` (§8); course components are registered; redirects point from a removed item to an existing one.
- Lesson layout rules, concretely: the first `##` is `Introducere`; `Verifică-te` exists with at least one `<Check>` (warning above 3); only `Sarcină` and `Resurse suplimentare` follow it; `Resurse suplimentare` is last. Headings are matched per locale (`src/i18n`). Drafts are exempt.
- Assessment lints (PEDAGOGY §3; warnings only, exit code unchanged; draft quizzes exempt; code in `src/content/lint-assess.ts`). Each names the file and the question, quiz or module:
  - a question without `explain`;
  - duplicate options in a question (after trim and case-fold), or a catch-all option (`toate variantele (de mai sus)`, `niciuna (dintre variante)` and similar);
  - a quiz whose correct `single` answer sits at one index in more than 60% of its `single` questions (only with at least 4 of them);
  - a quiz file with fewer than 8 or more than 25 questions (above that, split it into a quiz and exercises, PEDAGOGY §3.1);
  - a module with fewer than 2× its `exam.yaml` pool `count` in `exam`-tagged questions;
  - cedilla ş ţ Ş Ţ (U+015F, U+0163, U+015E, U+0162) in any MDX or YAML under `content/`, with file and line (use ș ț Ș Ț).

## 7. Repo layout

```
src/
  app/                 routes (§4), including dev/components (showcase)
  assess/              grading, quiz and exam logic (§3.5)
  components/ui/       app chrome: header, catalog, lesson bar, TOC, settings menu, attribution, progress badges
  components/php/      PHP workbench: code, editor, preview browser, checks
  components/mdx/      shared MDX vocabulary (§3.4), pure logic in logic/
  content/             loader: reads content/, validates (zod), compiles MDX, builds the index used by generateStaticParams
  php/                 PHP engine, simulated browser, checks, code-fence parsing (§3.4)
  progress/            ProgressStore, migrations, hooks
  i18n/                UI strings (ro complete; other locales fall back key by key)
  og/                  link previews (§10): page metadata helper, image renderer, bundled Inter (OFL) for the images
  test/                test helpers
content/               courses (§3), redirects.yaml
docs/                  this file, ORG.md, AUTHORING.md (how to write a course), per-course notes, decisions/
scripts/               content-check.ts (§6), serve-static.mjs (serves out/ for `npm start` and Playwright),
                       php-runtime.mjs (copies the PHP runtime into public/php/, git-ignored; called by next.config.ts)
e2e/                   Playwright smoke and assessment tests (static export at 1280 and 390 px)
.github/workflows/     ci.yml
```

## 8. Sources, attribution and contributions

- **Moodle PDFs never enter the repo**, not even gitignored or as extracted text. The owner hands the PDFs to the session porting that course; the session works from them locally (scratch space) and commits only the ported course. Course files cite materials by name (`sources:` frontmatter), nothing more.
- **Attribution is mandatory and visible.** `course.yaml` carries:
  ```yaml
  professor: { name: "Dr., conf. univ. Titu Capcelea", department: "Departamentul de Informatică, FMI" }
  moodle: { url: "https://...", title: "Criptografie și securitatea informației" }
  attribution: ported-with-tweaks   # the course is the professor's; students restructured it and added visuals
  contributors: [ { name: "...", github: "..." } ]
  ```
  The course page header and every lesson footer render: "Curs de Prof. X, publicat pe Moodle USM · adaptat de studenți". Courses written from scratch use `attribution: original` and list their authors in `authors: [{ name, github? }]` instead; the build fails if a course ported from Moodle lacks `professor` or `moodle`, or an original course lacks `authors`.
- **Contributions are open to students** via pull requests; `CONTRIBUTING.md` explains how (follow §3, run `content:check`). *Planned*: the file is not written yet.
- Licensing of contributed content (e.g. CC BY-NC-SA for content, company license for code) to be settled before the repo goes public.

## 9. Workstreams (sessions)

| # | Workstream | Depends on | Output |
|---|---|---|---|
| A | App skeleton: Next.js, content loader + zod schemas, routes, Odin-style layouts with `apple-design` styling, progress store, `content:check`, CI | this doc | **Done** (PR #1). Running site with one sample course (removed once real courses existed); static deploy still open |
| B | Shared MDX vocabulary + engines: Callout/Example/Solution/Check, Stepper, Scene (Alice/Bob/Eva stories), Figure | A | **Done** (PR #2). Shared components with a showcase page |
| C | Assessments: quiz engine, practice exam, lab checklists | A | **Done** (PR #3). Quiz/exam pages |
| D | Cryptography course, built **from scratch** from the Moodle PDFs the owner provides | A, B (C for its quizzes/exam) | The course, module by module |
| E | Later: Russian locale, Pagefind search, more courses, sync backend | — | |

From here on, work moves as GitHub Issues per `docs/ORG.md`; this table is history.

A goes first and alone; B and C can run in parallel once A has merged; D after B. An earlier prototype of the crypto course exists but is **not** ported: D starts from the PDFs.

## 10. Deploy and link previews

Production domain: **`https://clar.v3.md`**. Hosting provider is not decided yet (likely Cloudflare Pages). Whatever serves it, the deploy is `npm run build` and publishing `out/` as static files.

**Site origin.** `SITE_URL` in `src/og/metadata.ts` is the `metadataBase` in `src/app/layout.tsx`, which turns `og:image` and `og:url` into absolute URLs; chat apps and social sites ignore relative ones. It defaults to the production origin `https://clar.v3.md` (`SITE_URL_DEFAULT`), so production builds need no setting. Preview deploys set `NEXT_PUBLIC_SITE_URL` at build time to their own origin, without a trailing slash.

Every page has Open Graph and Twitter card tags (`pageMetadata()` in `src/og/metadata.ts`): `og:title`/`og:description` from the course, module or item `title`/`description` (an item without a description uses its course's), `og:type` (`article` for items, else `website`), `og:site_name` Clar, `og:locale` `ro_RO`, `twitter:card` `summary_large_image`, and one 1200×630 PNG with width, height and alt:

- `/og/clar.png`: the site image, for the home, catalog, Despre and 404 pages;
- `/og/<locale>/<course>.png`: the course image, for the course page and everything inside it (items, exam, glossary).

They are rendered at build time with `next/og` by `src/app/og/[...path]/route.tsx` (a force-static route handler with `generateStaticParams`), not the `opengraph-image` file convention, because the export of the latter has no `.png` extension and static hosts would serve it as `application/octet-stream`. The look is DESIGN.md §6 "Link previews". `e2e/link-previews.spec.ts` checks every page in `out/` for the tags and that each referenced image exists at 1200×630. A real preview (Telegram, WhatsApp, Slack, X) can only be checked once the site is deployed with the variable set.
