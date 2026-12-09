# Clar architecture

Clear, structured courses, by students for students: university courses (starting with USM Moodle) rebuilt from their PDFs, and courses written from scratch. This document is the contract between the sessions that build the app and the sessions that write courses. Change it here first, then in code.

Status: **v0.2** (2026-12-09), decisions approved by the owner.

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
| Framework | Next.js (App Router), TypeScript, `output: 'export'` | Requested; static export keeps hosting free and simple |
| Content | MDX for lessons, YAML for metadata/quizzes, validated with zod | Lessons need embedded React instruments; metadata must be machine-checked |
| MDX compile | `next-mdx-remote/rsc` (or `@mdx-js/mdx`) inside a small in-house loader in `src/content/` | No dependency on a young content framework; full control over validation |
| Math | `remark-math` + `rehype-katex` | Crypto and most USM courses are math-heavy |
| Code | Shiki at build time | Zero runtime cost |
| Diagrams | Hand-made SVG React components; Mermaid allowed for simple flowcharts | Original visuals, themeable via CSS variables |
| Styling | Tailwind CSS + CSS variables for design tokens (light/dark) | Fast for app UI; tokens keep course visuals consistent |
| Client state | Small store on `useSyncExternalStore` (or zustand with `persist`) | Progress only; no global state library needed beyond that |
| Search | Pagefind (indexes the static build) | Works with static export, no server |
| Tests | Vitest (pure logic, content validation), Playwright (smoke + screenshots at 1280/390) | Instruments must match the professor's worked examples |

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
      assets/                      # images, original SVGs
```

- **Slugs are English**, lowercase kebab-case, for courses, modules and items (`cryptography/block-ciphers/des-round-function`), whatever the content language. Titles are localized; slugs are not.
- **Order is explicit** in `module.yaml` (`items: [what-is-cryptography, ..., quiz, problems, lab-1]`) and `course.yaml` (`modules: [...]`). Folder number prefixes are for humans only.
- **IDs are slugs and are permanent.** Progress is keyed by them. Renaming a published slug requires an entry in `content/redirects.yaml`, which the build turns into redirect pages and a progress migration.
- **No source materials in the repo.** See §8.
- **Locales:** one file per locale (`*.ro.mdx`, later `*.ru.mdx`). Same slug across locales; progress is locale-independent. Missing translation falls back to Romanian with a banner.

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
---
```

### 3.3 Lesson body layout (Odin-derived, enforced by lint)

1. `## Introducere` — why this matters, ideally a story/scene or a picture.
2. Custom sections — visual or worked example first, then the rule. Abstract theory stays where it's the point.
3. `## Verifică-te` — 1–3 `<Check q="quiz-id#n" />` cards (Odin's knowledge check, but interactive).
4. `## Sarcină` (optional) — exercises, usually linking to the module's solved problems or the lab.
5. `## Resurse suplimentare` (optional).

The right-side "Pe această pagină" TOC and the bottom bar (Course · Mark complete · Next) come from the layout, not the MDX.

### 3.4 MDX component vocabulary

Shared (in `src/components/mdx/`, available to every course):
`Callout` (`def|note|warn|key|slide-erratum`), `Example`, `Solution` (collapsible), `Check`, `Figure`, `Steps`/`Stepper` (play/step/slider + full step table), `Scene` (animated story with the fixed cast Alice/Bob/Eva and relabeling), `Math` helpers, `Ct` (monospace ciphertext/bits), `Table` (scroll-wrapped).

Course-specific: imported from `content/courses/<id>/components` and registered in that course's MDX scope. They must keep logic in `lib/` with tests.

### 3.5 Quizzes, problems, labs, exams

```yaml
# quiz.ro.yaml
id: m4-quiz
questions:
  - id: des-rounds            # stable, so Check cards and progress survive reordering
    type: single              # single | multiple | numeric | text (normalized compare) | order
    q: Câte runde are DES?
    options: ["8", "12", "16", "32"]
    answer: 2
    explain: "DES aplică 16 runde Feistel; $f$ ..."
    tags: [exam]              # eligible for the practice exam
```

- **Problems** are MDX pages of solved items, the professor's test-paper format, with solutions collapsed.
- **Labs / individual work** are MDX with frontmatter `kind`, `deadlineHint`, `grading` (the professor's criteria), and a `checklist` that the student ticks off (stored in progress).
- **Practice exam** draws from `tags: [exam]` questions and problem items across modules per `exam.yaml`, optional timer, shows the score breakdown per module and links back to the lessons.

## 4. Routes

```
/                                         catalog (all courses)
/[locale]/[course]                        course page: modules with lesson lists + checkmarks (Odin course page)
/[locale]/[course]/[module]/[item]        lesson / quiz / problems / lab
/[locale]/[course]/exam                   practice exam
/[locale]/[course]/glossary
/about
```

Example: `/ro/cryptography/block-ciphers/des-round-function`. Locale prefix from day one (`/ro/...`) so adding Russian doesn't break links; the rest of the path is English slugs (§3.1). `generateStaticParams` enumerates everything from the content index.

## 5. Progress (local)

One versioned document in `localStorage['clar.progress']`:

```ts
type ProgressDoc = {
  v: 1;
  courses: Record<CourseId, {
    items: Record<ItemId, { done: true; at: string }>;          // lessons, problems, labs marked complete
    quiz: Record<QuizId, { best: number; last: number; attempts: number; answered: Record<QuestionId, boolean> }>;
    checklists: Record<ItemId, string[]>;                        // ticked lab checklist items
    exams: { at: string; score: number; total: number; byModule: Record<ModuleId, [number, number]> }[];
    lastVisited?: string;
  }>;
};
```

- All access goes through `ProgressStore` (`get`, `subscribe`, `markDone`, `recordQuiz`, …). The local implementation is the only one now; a remote one can wrap it later.
- `migrate(doc)` runs on load; bump `v` on any shape change.
- **Export / import** progress as a JSON file from the settings menu: the no-auth answer to "I switched laptops".
- Progress UI is client-only and renders after hydration (skeleton state first) to avoid mismatches with the static HTML.

## 6. Build-time validation (`npm run content:check`, runs in CI and before `next build`)

- zod-validate every YAML and frontmatter.
- Every `module.yaml` item exists; no orphan files; slugs unique.
- Every `<Check q=...>` points to an existing question; every internal link resolves.
- Lesson headings follow §3.3; no `draft` content counted in totals.
- Course `lib/` tests pass (the professor's worked examples and official test vectors).

## 7. Repo layout

```
src/
  app/                 routes (§4)
  components/ui/       app chrome: sidebar, course page, lesson layout, progress badges
  components/mdx/      shared MDX vocabulary (§3.4)
  content/             loader: reads content/, validates, builds the in-memory index used by generateStaticParams
  progress/            ProgressStore, migrations, hooks
  i18n/                UI strings (ro, ru)
content/               courses (§3)
docs/                  this file, AUTHORING.md (how to write a course), per-course notes
scripts/               content:check, pdf → text extraction helpers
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
  The course page header and every lesson footer render: "Curs de Prof. X, publicat pe Moodle USM · adaptat de studenți". Courses written from scratch use `attribution: original` and list their authors instead; the build fails if a course ported from Moodle lacks `professor` or `moodle`.
- **Contributions are open to students** via pull requests; `CONTRIBUTING.md` explains how (follow §3, run `content:check`).
- Licensing of contributed content (e.g. CC BY-NC-SA for content, company license for code) to be settled before the repo goes public.

## 9. Workstreams (sessions)

| # | Workstream | Depends on | Output |
|---|---|---|---|
| A | App skeleton: Next.js, content loader + zod schemas, routes, Odin-style layouts with `apple-design` styling, progress store, `content:check`, CI, static deploy | this doc | Running site with one sample course |
| B | Shared MDX vocabulary + engines: Callout/Example/Solution/Check, Stepper, Scene (Alice/Bob/Eva stories), Figure | A | Shared components with a showcase page |
| C | Assessments: quiz engine, practice exam, lab checklists | A | Quiz/exam pages |
| D | Cryptography course, built **from scratch** from the Moodle PDFs the owner provides | A, B (C for its quizzes/exam) | The course, module by module |
| E | Later: Russian locale, Pagefind search, more courses, sync backend | — | |

A goes first and alone; B and C can run in parallel once A has merged; D after B. An earlier prototype of the crypto course exists but is **not** ported: D starts from the PDFs.
