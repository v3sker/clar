# Writing a course for Clar

This is the practical guide. The contract behind it is [ARCHITECTURE.md](ARCHITECTURE.md) (§3 content model, §8 attribution); the rules every contributor follows are in [CLAUDE.md](../CLAUDE.md). The sample course in `content/courses/sample-clock-arithmetic/` uses every feature described here; copy from it.

## Setup

```bash
npm ci          # use ci, not install: it uses the lockfile exactly
npm run dev     # http://localhost:3000, reloads when you edit content
```

Before you open a pull request:

```bash
npm run content:check   # schemas, structure, lesson layout, links, Check refs, course lib tests
npm test                # unit tests (loader, progress, content)
npm run build           # content:check + static export into out/
npm run test:e2e        # smoke test against out/ (after build; first time: npx playwright install chromium)
```

## Never commit source materials

Moodle PDFs, slides, extracted text and slide images stay on your machine (a scratch folder outside the repo). Commit only the ported course. Cite a source by name in the lesson's `sources:` frontmatter. `content:check` fails if a PDF, PPT(X) or DOC(X) appears under `content/`.

## Folder layout

```
content/courses/<course-slug>/
  course.yaml
  glossary.ro.yaml            optional
  modules/
    01-<module-slug>/         the number prefix is for humans; ordering comes from course.yaml
      module.yaml
      <item-slug>.ro.mdx      lesson, problems, lab or individual work
      quiz.ro.yaml            a quiz is an item too
  components/index.ts         optional: course-specific React instruments
  lib/*.ts, lib/*.test.ts     optional: logic behind instruments and numbers, with tests
  assets/                     original images and SVGs
```

Every file in a module folder must be listed in that module's `items`, and every module folder in the course's `modules`. Anything else is reported as an orphan.

**Slugs** are English, lowercase kebab-case (`block-ciphers`, `des-round-function`), whatever the content language. They become the URL (`/ro/<course>/<module>/<item>/`) and the progress key, so **they are permanent once published**. To rename one, add an entry to `content/redirects.yaml`:

```yaml
redirects:
  - { from: cryptography/block-ciphers/des-round, to: cryptography/block-ciphers/des-round-function }
```

The build serves a redirect page at the old URL and moves readers' progress to the new slug.

## course.yaml

```yaml
title: { ro: "Criptografie și securitatea informației" }
description: { ro: "One or two sentences for the catalog and course page." }
attribution: ported-with-tweaks        # or: original
professor: { name: "Dr., conf. univ. …", department: "Departamentul de …, FMI" }
moodle: { url: "https://…", title: "Title as on Moodle" }
contributors:
  - { name: "Ana Popescu", github: "anapopescu" }
faculty: "Matematică și Informatică"
program: "Informatică Aplicată"
year: 2
semester: 1
locales: [ro]
tags: [securitate]
modules: [fundamentals, classical-ciphers, block-ciphers]
```

- `attribution: ported-with-tweaks` (a professor's Moodle course) **requires** `professor` and `moodle`; the build fails without them. The course header and every lesson footer show "Curs de Prof. X, publicat pe Moodle USM · adaptat de studenți".
- `attribution: original` (written from scratch) requires `authors: [{ name, github? }]` instead.
- `sample: true` marks the demo course only.

## module.yaml

```yaml
id: block-ciphers          # the module slug
number: 4                  # optional: Moodle "Tema 4" → "Modulul 4"; defaults to position
title: { ro: "Cifruri bloc" }
description: { ro: "One line under the title on the course page." }
goals:
  - "What the student can do after this module."
items: [feistel-networks, des-overview, des-round-function, quiz, problems, lab-3]
```

## Lessons (`<slug>.ro.mdx`)

### Frontmatter

```yaml
---
title: "DES: funcția de rundă"
description: One line for the course page and search engines.
overview:                     # required for lessons: shown as "Ce vei învăța" above the text
  - Expansiunea E de la 32 la 48 de biți.
duration: 25                  # minutes
gap: false                    # true: in the curriculum, no Moodle material → banner
draft: false                  # true: shown as "în pregătire", not counted in progress, not linted
sources: ["Tema 4 — prezentare 2026, slides 12–19"]
---
```

`kind` defaults to `lesson`. Other kinds: `problems` (solved test-paper items), `lab`, `individual`. Labs and individual work add:

```yaml
kind: lab
deadlineHint: Săptămâna a 3-a
grading: ["Criteria, as the professor states them."]
checklist:                    # ticked by the student, stored in progress by id
  - { id: key-schedule, text: "Am implementat generarea subcheilor." }
```

### Body layout (checked by `content:check`)

1. `## Introducere`: first section. Why this matters: a story, a picture, a situation.
2. Your sections: example or visual first, then the rule.
3. `## Verifică-te`: 1–3 `<Check q="<quiz-id>#<question-id>" />` cards. At least one is required.
4. `## Sarcină` (optional): exercises, usually links to the module's problems or lab.
5. `## Resurse suplimentare` (optional, always last).

Only `Sarcină` and `Resurse suplimentare` may follow `Verifică-te`. The "Pe această pagină" list, the lesson overview box, attribution and the bottom bar (Cursul · Marchează ca finalizat · Următoarea) come from the layout; don't write them in MDX.

### Writing

- Markdown, GFM tables, math with `$…$` and `$$…$$` (KaTeX), fenced code with a language (highlighted at build time).
- Links between pages start at the course and have **no locale**: `[DES](/cryptography/block-ciphers/des-overview/)`. The page's locale is added when rendering (`/ro/…` on Romanian pages, `/ru/…` on Russian ones), so translations keep the same links. Links with a locale (`/ro/…`) and relative links are rejected; broken links fail the check. `/about/` is a site page and stays as written.
- **Never invent numbers.** Every value comes from the professor's materials or from tested code in `lib/`. When a slide is wrong, compute the right value, test it, and say so:

  ```mdx
  <Callout kind="slide-erratum">
  Slide 14 shows … ; the correct value is … (computed in `lib/des.ts`, tested against the worked example).
  </Callout>
  ```

### Components

Available in every course (`src/components/mdx/`):

| Component | Use |
| --- | --- |
| `<Callout kind="def \| note \| warn \| key \| slide-erratum" title?>` | Definitions, notes, warnings, key takeaways, slide corrections |
| `<Solution title?>` | Collapsed worked solution |
| `<Check q="quiz-id#question-id" />` | Knowledge check from a quiz file |
| `<Table>` | Scroll-wrapped table (plain Markdown tables are wrapped automatically) |

More shared components (Example, Figure, Stepper, Scene, Ct, …) arrive with workstream B. To use a component that doesn't exist yet, `content:check` will fail with "unknown component"; that is intended.

**Course-specific instruments** go in `content/courses/<id>/components/index.ts(x)` (named exports become MDX components) with their logic in `lib/` and tests in `lib/*.test.ts`. Register the course once in `src/content/course-components.ts`:

```ts
import * as cryptography from "@content/courses/cryptography/components";
export const courseComponents = { cryptography };
```

Draw visuals yourself as SVG using the CSS variables in `src/app/globals.css` (`var(--accent)`, `var(--fg-muted)`, …) so they follow light and dark mode. No copied slide images, no emoji icons.

## Quizzes (`quiz.ro.yaml`)

```yaml
id: block-ciphers-quiz          # unique within the course; Check cards use it
title: "Test: cifruri bloc"
questions:
  - id: des-rounds              # stable: progress and Check cards key on it
    type: single                # single | multiple | numeric | text | order
    q: Câte runde are DES?
    options: ["8", "12", "16", "32"]
    answer: 2                   # index into options (0-based)
    explain: "DES aplică 16 runde Feistel."
    tags: [exam]                # eligible for the practice exam
```

- `multiple`: `answer: [0, 2]`. `order`: `answer` is the correct order as option indexes (a permutation). `numeric`: `answer: 42`, optional `tolerance`. `text`: `answer: "răspuns"` or a list of accepted answers.
- List the quiz in `module.yaml` `items` under its file slug (`quiz`).

## Glossary (`glossary.ro.yaml`)

```yaml
terms:
  - { id: feistel-network, term: rețea Feistel, definition: "…", see: [round-function] }
```

## Checklist before a pull request

- [ ] `npm run content:check` passes with no errors.
- [ ] Every number is from the professor's material or tested in `lib/`.
- [ ] The professor and the contributors are credited in `course.yaml`.
- [ ] No PDFs, slides or extracted text in the diff.
- [ ] Pages look right at 1280px and 390px wide, in light and dark mode.
