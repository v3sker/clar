# Writing a course for Clar

This is the practical guide. The contract behind it is [ARCHITECTURE.md](ARCHITECTURE.md) (§3 content model, §8 attribution); the rules every contributor follows are in [CLAUDE.md](../CLAUDE.md). **What makes a good lesson, quiz and exam, and how a module is accepted, is in [PEDAGOGY.md](PEDAGOGY.md): read it before writing content.** Copy from a real course: `content/courses/cryptography/` for math and steppers, `content/courses/web-development-php/` for runnable code.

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
  assets/                     original images and SVGs (cover.svg: the catalog cover)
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
cover: assets/cover.svg                 # optional
modules: [fundamentals, classical-ciphers, block-ciphers]
```

- `attribution: ported-with-tweaks` (a professor's Moodle course) **requires** `professor` and `moodle`; the build fails without them. The course header and every lesson footer show "Curs de Prof. X, publicat pe Moodle USM · adaptat de studenți".
- `attribution: original` (written from scratch) requires `authors: [{ name, github? }]` instead.
- `cover` (optional) is the drawing on the catalog card and the course page. Draw it yourself from the subject (Cryptography: a field of bits that turns orderly under a lens; PHP: database rows poured into a page template), never a slide image, stock photo or emoji. Rules, checked by `content:check`: one `<svg>` with a 2:1 `viewBox` (e.g. `0 0 480 240`); colours only `currentColor` (a muted grey) or `var(--accent)`, `var(--bg-elevated)` and the other tokens, so it works in dark mode; no `<script>`, `<style>`, links, `<image>` or `id` attributes. Without a cover the card shows a pattern generated from the course slug.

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
duration: 25                  # minutes; 10–25, split the lesson above 30
gap: false                    # true: in the curriculum, no Moodle material → banner (PEDAGOGY §4)
draft: false                  # true: shown as "în pregătire", not counted in progress, not linted
sources: ["Tema 4 — prezentare 2026, slides 12–19"]
---
```

`kind` defaults to `lesson`. Other kinds: `problems` (solved test-paper items), `lab`, `individual`. Labs and individual work add:

```yaml
kind: lab
deadlineHint: Săptămâna a 3-a
grading: ["Criteria, as the professor states them."]
checklist:                    # ticked by the student on the lab page, stored in progress by id (so `text` can change freely; never rename an `id`)
  - { id: key-schedule, text: "Am implementat generarea subcheilor." }
```

### Body layout (checked by `content:check`)

1. `## Introducere`: first section. Why this matters: a story, a picture, a situation, never a definition ([PEDAGOGY §2.1](PEDAGOGY.md#21-introducere-a-story-or-a-picture)).
2. Your sections: worked example or visual first, then the rule ([PEDAGOGY §2.2–2.5](PEDAGOGY.md#22-worked-example-before-the-rule)).
3. `## Verifică-te`: 1–3 `<Check q="<quiz-id>#<question-id>" />` cards testing what this lesson taught. At least one is required.
4. `## Sarcină` (optional): exercises, usually links to the module's problems or lab.
5. `## Resurse suplimentare` (optional, always last).

Only `Sarcină` and `Resurse suplimentare` may follow `Verifică-te`. The "Pe această pagină" list, the lesson overview box, attribution and the closing card ("Lecția următoare", or "Înapoi la curs" on the last page) come from the layout; don't write them in MDX. There is no "mark complete" button: following that card marks the page done (quizzes complete by passing), so never tell the student to mark a page complete.

### Writing

- Markdown, GFM tables, math with `$…$` and `$$…$$` (KaTeX), fenced code with a language (highlighted at build time).
- Links between pages start at the course and have **no locale**: `[DES](/cryptography/block-ciphers/des-overview/)`. The page's locale is added when rendering (`/ro/…` on Romanian pages, `/ru/…` on Russian ones), so translations keep the same links. Links with a locale (`/ro/…`) and relative links are rejected; broken links fail the check. `/about/` is a site page and stays as written.
- Romanian with comma-below **ș ț** (not ş ţ), all diacritics, second person *tu*, decimal comma: [PEDAGOGY §5](PEDAGOGY.md#5-romanian-style).
- **Never invent numbers.** Every value comes from the professor's materials or from tested code in `lib/`. When a slide is wrong, compute the right value, test it, log it in `docs/courses/<id>.md`, and say so:

  ```mdx
  <Callout kind="slide-erratum">
  Slide-ul 14 dă … ; valoarea corectă este … (calculată în `lib/des.ts`, testată pe exemplul rezolvat).
  </Callout>
  ```

### Components

Available in every course (`src/components/mdx/`):

| Component | Use |
| --- | --- |
| `<Callout kind="def \| note \| warn \| key \| slide-erratum" title?>` | Definitions, notes, warnings, key takeaways, slide corrections |
| `<Solution title?>` | Collapsed worked solution |
| `<Check q="quiz-id#question-id" />` | Interactive knowledge check from a quiz file: answer, check, explanation, retry |
| `<Table>` | Scroll-wrapped table (plain Markdown tables are wrapped automatically) |
| `<Example title?>` | Worked example card, auto-numbered "Exemplu N" per lesson |
| `<Figure caption description? id?>` | Numbered figure ("Figura N.") around an original SVG; `description` is the picture's accessible name |
| `<Stepper title? steps columns? interval?>` / `<Steps>` | Steps through an algorithm: play, previous, next, slider, plus the full step table (works without JS and in print) |
| `<Step title values? visual?>` | Declarative step, child of `<Stepper>`; its children are the explanation |
| `<Scene beats names? cast? title? interval?>` | Short animated story with Alice, Bob and Eva; static frames with reduced motion and in print |
| `<Ct group? align? highlight? block? label?>` | Monospace ciphertext, hex or bits, grouped and highlighted |
| `<Num base? group? align?>` | A number with its base as subscript: 1011₂ |
| `<Eq id?>` | Numbered display equation: put `$$ … $$` inside |

Every component is rendered with examples at `/dev/components/` (run `npm run dev`; the page is not in the catalog). Its source is `src/app/dev/components/showcase.mdx`.

#### Example, Figure, Eq

```mdx
<Example title="Adunare cu reducere">
$(23 + 15) \bmod 7$: întâi $23 \bmod 7 = 2$ și $15 \bmod 7 = 1$, apoi $(2 + 1) \bmod 7 = 3$.
</Example>

<Figure caption="Un cadran cu 12 poziții." description="Cadran cu acul pe 3">
  <svg viewBox="0 0 120 120" width="180">…</svg>
</Figure>

<Eq>

$$
c = m^e \bmod n
$$

</Eq>
```

Numbers ("Exemplu 1", "Figura 1.", "(1)") are CSS counters and restart in every lesson; never number by hand. Leave a blank line around `$$` inside `<Eq>`.

#### Stepper

Two ways to give it steps. Directly in MDX:

```mdx
<Stepper title="Cifrul lui Cezar, cheia 3">
  <Step title="Alegi litera" values={{ litera: "H" }}>Pornești de la litera **H**.</Step>
  <Step title="Muți 3 poziții" values={{ litera: "K" }}>H → I → J → K.</Step>
</Stepper>
```

Or, for anything computed, from a course instrument: a pure function in `lib/` (tested) produces the data and a small component maps it to `steps`. See `src/app/dev/components/EuclidDemo.tsx` and `src/components/mdx/demo/euclid.ts`.

```ts
type StepData = {
  title: string;                       // shown in the table and above the detail
  detail?: ReactNode;                  // explanation
  visual?: ReactNode;                  // optional original SVG for this step
  values?: Record<string, ReactNode>;  // named values: chips for the step, columns in the table
};
```

`columns` picks and orders the table columns (default: every key in `values`). Arrow keys, Home and End work when the player has focus; any manual input stops playback. A client-side instrument can pass `render={(step, i) => …}` for a fully custom stage.

#### Scene

```mdx
<Scene
  title="Un mesaj pe un canal nesigur"
  names={{ bob: "Serverul" }}
  beats={[
    { caption: "Alice vrea să-i scrie lui Bob.", say: { who: "alice", text: "Salut!" } },
    { caption: "Eva ascultă pe canal.", send: { from: "alice", to: "bob", label: "Salut", seenBy: "eva" } },
    { caption: "Cu criptare, Eva vede doar zgomot.", send: { from: "alice", to: "bob", label: "Xq9#kP", sealed: true, seenBy: "eva" } },
  ]}
/>
```

A beat has a required `caption` and optional `say: { who, text }` (speech bubble), `send: { from, to, label?, sealed?, seenBy? }` (an envelope travelling between two characters; `sealed` adds a padlock, `seenBy` marks who is watching) and `focus: [who, …]` (everyone else is dimmed). `who` is `"alice"`, `"bob"` or `"eva"`. The cast is whoever the beats mention (override with `cast`); `names` relabels a character without redrawing it. Alice stands on the left, Eva in the middle, Bob on the right. With `seenBy`, the envelope pauses at the watcher and a note above them shows what they read (the label, ciphertext when `sealed`). Nothing animates until the reader presses Play, a step button, a dot or an arrow key (the first beat waits in its start state, with its speech bubble shown). Jumping ahead with Next or a dot first replays the skipped beats quickly, without reading pauses; only Play waits between beats. The caption shows "Pasul N din M". Start a story with a setup beat (a `say`, no `send`) and put one action in each beat; keep envelope labels short ("200 lei → Ion").

#### Ct and Num

```mdx
<Ct group={4} highlight="4-7">0110101110010001</Ct>

<Ct block label="Text cifrat" group={2}>3AF09C1E77B2</Ct>

<Num base={2} group={4}>1011010</Num>
```

`highlight` takes 0-based inclusive character indexes ("0-3, 8"); whitespace in the value is ignored; `align="end"` counts groups from the right (the default for `Num`).

#### PHP sandboxes and exercises

Real PHP 8.3 that the reader can edit and run. The code blocks are the files; the first is the one opened.

````mdx
<PhpSandbox title="Contor" page url="/index.php" view="page">

Text scurt: ce să încerce cititorul.

```php index.php {2-3}
<?php
session_start();
$_SESSION["v"] = ($_SESSION["v"] ?? 0) + 1;
echo $_SESSION["v"];
```

</PhpSandbox>

<PhpExercise title="Dublul">

Completează `dublu()`.

```php index.php
<?php
function dublu(int $n): int { return $n; }
```

```php solution:index.php
<?php
function dublu(int $n): int { return $n * 2; }
```

```yaml tests
- { name: "dublu(4) este 8", call: "dublu(4)", equals: "8" }
```

</PhpExercise>
````

- `page` shows the result in a small browser (address bar, forms, links, HTML / HTTP / Stare tabs); without it, plain output. `view`: `page | html | http | state`, the tab open after a run. `root="public"` sets the document root. `error` says the code is meant to fail.
- `{2-3}` after a file name marks lines. A `text output` block is the expected output, shown before the first run; the course test compares it with the real one.
- Files may be any type (`json storage/users.json`). A plain `php` block outside a sandbox is only shown, but its syntax is still tested.
- **Checks:** a `name`, then either `call` + `equals` (PHP expressions, after the entry file ran) or a request (`url`, `post: { field: value }`, or `steps: [{ url, post }]`) with any of `contains`, `lacks` (lists or one string), `output` (exact), `status`, `location`, `cookie`. `files` replaces a file for that check. `contains` matches the HTML or the visible text; `lacks` looks at the HTML only.
- The starter must fail at least one check and the solution must pass all; copy `content/courses/web-development-php/lib/course.test.ts` to test that for a new course.
- There is no database, network or `mail()`. A script stops after 5 seconds.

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
    type: single                # single | multiple | numeric | text | order | code
    q: Câte runde are DES?
    options: ["8", "12", "16", "32"]
    answer: 2                   # index into options (0-based)
    explain: "DES aplică 16 runde Feistel."
    tags: [exam]                # eligible for the practice exam
```

- `multiple`: `answer: [0, 2]`; the student must tick exactly those. `order`: `answer` is the correct order as option indexes (a permutation of all options); the student sees the options shuffled and arranges them with up/down buttons. `numeric`: `answer: 42`, optional `tolerance` (absolute, inclusive; default 0); the student may type `3,5` or `−2`. `text`: `answer: "răspuns"` or a list of accepted answers; compared after ignoring case, repeated spaces and diacritics, so list real alternatives (`[invers, inversul]`), not spelling variants. Single spaces still count (`0110 1011` ≠ `01101011`), so for hex and bit strings add `format: hex` or `format: bits`: all whitespace, a leading `0x` (hex) and case are ignored, one form in `answer` is enough (`answer: "3A F0"`), and `content:check` rejects answers that are not valid hex / bits.
- Any question may show a program: `code: |` (PHP by default, or `codeLang: html`). With `tags: [output]` the course test runs it and compares the output with the accepted answer, so "Ce afișează codul?" can never have a wrong key.
- `code`: the student writes PHP. Give `starter`, `solution` and `tests` (same checks as `PhpExercise`, below); optional `file` (default `index.php`). It is right when every test passes.
- Grading is all-or-nothing per question. A quiz is passed at **70%**, which marks the quiz item complete for the student; the score of every attempt is stored (best, last, attempts).
- `q`, `options` and `explain` accept inline Markdown: `$math$`, `` `code` `` and `**bold**` (no paragraphs or lists). In a plain YAML value write LaTeX with single backslashes (`q: Cât este $a \bmod n$?`); inside double quotes the backslash must be doubled (`"$a \\bmod n$"`). Always write an `explain`: it is shown after the student checks, right or wrong.
- Every distractor is the answer of a specific common mistake; no "toate/niciuna" options; no answer guessable by length or position; keep `explain` to one or two sentences ([PEDAGOGY §3](PEDAGOGY.md#3-quizzes-and-the-practice-exam)).
- Every expected answer to a computation comes from the professor's solution or from `lib/` code with a test, never computed by hand.
- `<Check q="quiz-id#question-id" />` in a lesson uses the same question and engine. Its answer counts toward the quiz's "answered" marks but not toward the quiz score.
- List the quiz in `module.yaml` `items` under its file slug (`quiz`). A quiz holds at most 25 questions; a module that needs more splits into `quiz.ro.yaml` and `exercises.ro.yaml` (two quiz items, `exercises` after `problems`; [PEDAGOGY §3.1](PEDAGOGY.md#31-what-a-quiz-is-for)). Quiz `id`s stay unique within the course (`m1-quiz`, `m1-exercises`).

### Practice exam (`exam.yaml`)

Optional, next to `course.yaml`. The course page then links to `/ro/<course>/exam/`.

```yaml
title: "Examen de probă: cifruri bloc"   # optional
timeLimit: 45                            # minutes; omit for no timer
passPercent: 60                          # default 50
pools:
  - { module: fundamentals, count: 3 }   # module slug, number of questions to draw
  - { module: block-ciphers, count: 5 }
```

Each attempt draws `count` questions per pool, at random, from the questions tagged `exam` in that module's quizzes, then mixes them. So tag **more** questions `exam` than the pool draws (aim for at least twice), or every attempt is the same exam. `content:check` fails if a pool asks for more than the module has. At the end the student sees a score per module and links back to the lessons to re-read. Problems pages are not drawn, so turn each test-paper problem type into ≥ 2 `exam`-tagged `numeric`/`text` questions with new numbers ([PEDAGOGY §3.5](PEDAGOGY.md#35-turning-test-paper-problems-into-exam-questions)).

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
- [ ] For a finished module: the acceptance checklist in [PEDAGOGY §6](PEDAGOGY.md#6-accepting-a-module-as-done) is ticked in the PR description.
