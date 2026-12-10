# Clar

Clear, structured courses, by students for students.

A lot of university courses live as a dozen dense PDFs on Moodle: correct, but hard to learn from. Clar rebuilds them into guided lessons, in the spirit of The Odin Project: each lesson starts with a situation or a worked example, then states the rule, then lets you check yourself. Diagrams, interactive tools, quizzes, labs and practice exams replace needlessly abstract text. The professor's content and rigor stay; the order and the presentation change.

It starts with courses from USM (Universitatea de Stat din Moldova), always credited to their professors, and is open to courses written from scratch. Clar is made by students; lessons are in Romanian first, Russian later.

## Where it is

**https://clar.v3.md**

Courses available now:

| Course | Professor | Status |
| --- | --- | --- |
| [Criptografie și securitatea informației](https://clar.v3.md/ro/cryptography/) (Cryptography) | Dr., conf. univ. Titu Capcelea, Departamentul de Informatică, FMI, USM | Modules 1–3 of 7 published; the rest are in progress |

Each course is a port of the professor's Moodle course, adapted by students, and credits the professor on every page.

## Using it

- No account. Your progress (completed lessons, quiz scores, lab checklists) is stored **in your browser** and never leaves it.
- Switching laptops or browsers? Open the **settings menu** and **export** your progress as a JSON file, then **import** it on the other device. Importing merges with what is already there, so an old file never erases newer work.

## Writing or editing a course

Every course is a folder of MDX and YAML files; there is no database or CMS. The full guide is [docs/AUTHORING.md](docs/AUTHORING.md); what makes a good lesson, quiz and exam is in [docs/PEDAGOGY.md](docs/PEDAGOGY.md). Read PEDAGOGY before writing content. The demo course in `content/courses/sample-clock-arithmetic/` uses every feature; copy from it.

### The hard rules

- **Credit the professor.** A ported course sets `professor`, `moodle`, `attribution` and `contributors` in `course.yaml`; the build fails without them.
- **Never commit Moodle source materials:** no PDFs, slides, slide images or extracted text. Keep them in a scratch folder outside the repo. `content:check` rejects PDF, PPT(X) and DOC(X) files under `content/`.
- **No invented numbers.** Every value comes from the professor's materials or from tested code in `content/courses/<id>/lib/*.test.ts`. If a slide is wrong, compute the right value, test it, and show it in a `slide-erratum` callout.
- **Original visuals only.** Draw SVGs yourself; no copied slide illustrations, stock images or emoji icons.
- **Slugs are permanent** once published, because URLs and progress are keyed by them. Renames go through `content/redirects.yaml`.

### Layout of a course

```
content/courses/<course-slug>/
  course.yaml               title, professor, Moodle link, contributors, module order
  modules/
    01-<module-slug>/
      module.yaml           title, goals, ordered list of items
      <item-slug>.ro.mdx    a lesson, problems page, lab or individual work
      quiz.ro.yaml          the module quiz
  components/               optional: course-specific interactive tools
  lib/*.ts, lib/*.test.ts   optional: the logic and numbers behind them, with tests
  assets/                   original SVGs (cover.svg is the catalog cover)
```

Slugs are English kebab-case (`block-ciphers`, `des-round-function`) and become the URL: `/ro/<course>/<module>/<item>/`.

### A lesson

```mdx
---
title: "DES: funcția de rundă"
description: One line for the course page and search engines.
overview:
  - Expansiunea E de la 32 la 48 de biți.
duration: 25
sources: ["Tema 4 — prezentare 2026, slides 12–19"]
---

## Introducere
Why this matters: a story or a picture, never a definition.

## …your sections…
Worked example or visual first, then the rule.

## Verifică-te
<Check q="block-ciphers-quiz#des-rounds" />
```

`## Introducere` comes first and `## Verifică-te` (1–3 `<Check>` cards) is required; only `## Sarcină` and `## Resurse suplimentare` may follow it. Components (`Callout`, `Example`, `Figure`, `Stepper`, `Scene`, …) are listed in AUTHORING and shown live at `/dev/components/` when the dev server runs.

### Quiz questions

Add them to the module's `quiz.ro.yaml`:

```yaml
- id: des-rounds          # stable: progress and Check cards key on it
  type: single            # single | multiple | numeric | text | order
  q: Câte runde are DES?
  options: ["8", "12", "16", "32"]
  answer: 2               # 0-based index into options
  explain: "DES aplică 16 runde Feistel."
  tags: [exam]            # eligible for the practice exam
```

Every distractor should be the answer of a real mistake, and every computed answer comes from the professor's solution or tested `lib/` code.

### Check your work

```bash
npm run content:check   # schemas, lesson layout, links, Check refs, course lib tests
```

Then open a pull request (see below), with the checklist from AUTHORING in its description.

## Helping development

### Setup

You need Node 20.9 or newer (`.nvmrc` pins 22) and npm.

```bash
npm ci                  # install exactly what the lockfile says
```

```bash
npm run dev             # http://localhost:3000, reloads when you edit content
```

```bash
npm run content:check   # validate content/ (also runs before every build)
```

```bash
npm test                # unit tests (Vitest)
```

```bash
npm run build           # content:check + static export into out/
```

```bash
npx playwright install chromium   # once, before the first e2e run
```

```bash
npm run test:e2e        # Playwright smoke tests against out/ (run after build)
```

The site is a fully static Next.js export: no server, no database. Progress lives in `localStorage`.

### Pull requests

- `main` is protected: every change lands through a pull request, and nothing merges without green CI (content check, typecheck, lint, unit tests, build, e2e).
- One task per pull request. If it fixes an issue, say `Closes #N` in the description.

### Issues

Work is tracked in [GitHub Issues](https://github.com/v3sker/clar/issues), labeled by domain: `platform` (build, routing, progress, CI), `design` (UI and visual system), `academic` (lesson, quiz and exam standards) and `course:<id>` (one course's content, e.g. `course:cryptography`). Priority is `p1` / `p2` / `p3`.

### Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the contract for structure, content format, routes and progress. Read it before any code change.
- [docs/AUTHORING.md](docs/AUTHORING.md): how to write course files.
- [docs/PEDAGOGY.md](docs/PEDAGOGY.md): what a good lesson, quiz and exam are, and when a module is done.
- [docs/DESIGN.md](docs/DESIGN.md): look, motion and layout.
- [docs/ORG.md](docs/ORG.md): who owns what and how work moves.
- [CLAUDE.md](CLAUDE.md): the rules every contributor follows.
