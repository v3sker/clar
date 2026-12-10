# Worker brief: writing course content for Clar

Read this and `CLAUDE.md`, then your issue. You don't need the other docs: this page condenses `docs/AUTHORING.md` (files) and `docs/PEDAGOGY.md` (teaching). If they disagree with this page, they win; tell the Course Lead. Your Course Lead gives you a **source digest** (slide ranges, problems, numbers) for your part. Ask the Course Lead for a PDF page only when the digest isn't enough. Never commit sources or extracted text.

## Files

- Module folder: `content/courses/<course>/modules/NN-<module>/`. Order and membership come from `module.yaml` `items`. Every file must be listed there, and stubs already exist for planned lessons.
- Lesson `<slug>.ro.mdx` frontmatter: `title`, `description` (one line), `overview` (≤ 5 bullets, "what you'll learn"), `duration` (10–25), `sources: ["<PDF name>, slides a–b", …]`, `draft: false` when done, `gap: true` only for curriculum topics with no Moodle material.
- Kinds: `problems` (the professor's solved problems), `lab` and `individual` (add `grading` and `checklist: [{id, text}]`).
- Quiz `quiz.ro.yaml`: `id`, `title`, `questions: [{id, type: single|multiple|numeric|text|order, q, options?, answer, explain, tags?: [exam], format?: hex|bits, tolerance?}]`. At most 25 questions; past that, add `exercises.ro.yaml` listed after `problems`.
- Links have no locale: `[DES](/cryptography/block-ciphers/des-overview/)`.
- Logic lives in `content/courses/<course>/lib/` with `*.test.ts`. Instruments go in `components/` and are exported from `components/index.ts`. Only touch the lib and component files your issue names, so parallel workers don't collide.

## Lesson layout (checked by `content:check`)

1. `## Introducere`: a situation, a picture or a surprising question, in 3–8 sentences. Never a definition, and never a history paragraph unless the history is the point.
2. Your sections, each in the order **worked example → rule → pitfall**. The example uses the professor's worked example when there is one, with small real numbers. Then state the rule once (`Callout kind="def"` or `Eq`), then the common confusion (`Callout kind="warn"`). Theory the professor examines, or that makes the method correct, stays in full after the example; put long proofs in `<Solution title="Demonstrație">`.
3. `## Verifică-te`: 1–3 `<Check q="<quiz-id>#<question-id>" />`, with at least one that makes the student compute.
4. Optional, in this order and nothing else after `Verifică-te`: `## Sarcină` (which problems or lab items fit this lesson), then `## Resurse suplimentare`.

One lesson is one idea, about 600–1500 words. Split it if it runs over 30 minutes.

## Components

`Callout kind=def|note|warn|key|slide-erratum`, `Example`, `Solution`, `Figure caption description` (original SVG using `var(--…)` theme colors), `Eq`, `Stepper`/`Step` (algorithms with ≥ 4 steps; values from `lib/`), `Scene` (Alice/Bob/Eva, for protocols and attacks), `Ct` (hex or bits, `group`, `highlight`), `Num`, `Table`, `BitGrid` (rows of bits or hex, with ops such as XOR, diff and spans), `LetterGrid` (letter tables and squares with marks). See them live at `/dev/components/`. Copy patterns from merged modules (`01-fundamentals`, `02-classical-ciphers`). Grids and steppers only display values: compute everything in tested `lib/` code. No copied slide images and no emoji icons.

## Accuracy

- Every number, key, vector and example comes from the professor's material or from a passing `lib/` test. Standard algorithms are also tested against official vectors (FIPS, RFC). Nothing is typed from memory.
- **Slide errors:** compute the right value, test it, and show `<Callout kind="slide-erratum">Slide-ul N dă …; valoarea corectă este … (lib/x.ts).</Callout>`. Then report it to the Course Lead, who logs it in `docs/courses/<course>.md`.
- **Exam questions use our own numbers.** Never publish answers to the professor's unsolved evaluation variants (test papers or exam variants without solutions). Link them by name from the problems page as unsolved practice.
- Every problem type on the professor's test papers goes solved on `problems` and becomes ≥ 2 `exam`-tagged questions with new numbers from `lib/`, one question per final value.
- A lesson that goes beyond its sources says so in the text.

## Quiz quality

Every quiz question has an `explain` of 1–2 sentences: why the answer is right, plus the mistake behind the most tempting wrong option. Prefer `numeric`/`text` (computations) and `order` (procedures) over choices. Every distractor is the result of a nameable mistake (off-by-one, swapped neighbors, another algorithm's property, a skipped step). No "toate/niciuna" options. Vary the position of the correct answer. For hex and bit answers, state the length in `q` and set `format`.

## Romanian

Comma-below **ș ț** (never ş ţ), all diacritics, *tu* ("Alegi o cheie"). Short sentences; no "evident" or "se observă cu ușurință". Decimal comma (3,14) and spaced thousands (65 537). Headings in sentence case. „Ghilimele” in prose. On first use, give the Romanian term first, then the English in parentheses.

## Before you open the PR

- [ ] `npm run content:check`, `npm test` and `npm run build` pass.
- [ ] Each lesson opens with a situation or picture, has an example before each rule, and has Check cards that test what it taught.
- [ ] Every number traces to the material or a test; every slide error has a callout and a test.
- [ ] Visuals are original SVG with a `description`, readable in light and dark mode and at 390 px (check each page with a text read; take one screenshot per page per width at the end).
- [ ] Romanian per above; `sources:` on every lesson; no source material in the diff.
- [ ] One PR that closes your issue; list any slide errors in the PR body. The Course Lead reviews and merges; don't merge yourself.
