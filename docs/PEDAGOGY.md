# How Clar teaches

Owned by the Chief Academic. [AUTHORING.md](AUTHORING.md) says *how to write the files*; this document says *what a good lesson, quiz and exam are*, and how a module is accepted as done. The contract behind both is [ARCHITECTURE.md](ARCHITECTURE.md). When this doc and AUTHORING disagree, this one wins on teaching and AUTHORING wins on file format; report the conflict as an `academic` issue.

Status: **v1** (2026-12-10).

## 1. The idea in one paragraph

A student opens a Clar lesson because the professor's PDF was too dense to learn from. So every lesson answers, in this order: *why should I care* (a situation), *what does it look like* (a worked example or picture with real numbers), *what is the rule* (stated once, precisely), *can I do it* (a Check). The professor's content and rigor stay; the order and the presentation change. We never trade correctness for clarity: if a simplification would be wrong, it is not a simplification.

## 2. The lesson standard

### 2.1 Introducere: a story or a picture

The first section answers "why does this exist?" in 3–8 sentences, through one of:

- **A situation** the student recognizes: Alice sends Bob a message and Eva reads the channel (a `Scene`), a password leak, a bank transfer, a locked door.
- **A picture**: one original SVG `Figure` that shows the whole idea before any formula (a Feistel ladder, a clock face for modular arithmetic).
- **A question with a surprising answer**: "Câte chei are cifrul lui Cezar? Le poți încerca pe toate în cinci secunde."

Not allowed as an introduction: a definition, a history paragraph ("În anul 1977 …") unless the history *is* the motivation, or a restatement of the "Ce vei învăța" box (the layout already shows it).

### 2.2 Worked example before the rule

Each concept section follows **example → rule → (edge case)**:

1. A concrete instance with small real numbers, walked through step by step (`Example`, or a `Stepper` when there are more than ~4 steps).
2. The general rule, stated once, as a `Callout kind="def"` or `Eq` when it is a definition or a formula the student must remember.
3. Where it breaks or what is commonly confused (`Callout kind="warn"`).

The example uses the professor's own worked example when there is one (so the student recognizes it on the exam), otherwise one computed in tested code (§4).

### 2.3 When abstract theory stays

Keep the formal statement, proof or derivation when **any** of these hold:

- the professor examines it (it appears in a test paper, exam question list or the "întrebări pentru examen" list);
- it is what makes the method correct or secure and the student must be able to argue it (why RSA decryption inverts encryption, why a Feistel round is invertible even when $f$ is not);
- later lessons build on it.

Then present it *after* the example, in full, with each step justified. Put long proofs in a `Solution` titled "Demonstrație" so the lesson reads straight through, but never delete them. Drop only what is decoration: repeated definitions, historical asides, notation introduced and never used.

### 2.4 Length

- One lesson = one idea a student can explain to a friend afterwards. `duration` 10–25 minutes; **split above 30**.
- Roughly 600–1500 words of prose, not counting examples and solutions.
- If the overview needs more than 5 bullets, it is two lessons.
- A module has 3–12 lessons (one module per Moodle Tema; never split a Tema across modules, but group related algorithms into one lesson before going above 8), then its `quiz`, `problems`, `exercises` (if split, §3.1) and lab (if any).

### 2.5 Text, visual, Stepper or Scene

| Use | When | Not when |
|---|---|---|
| **Plain text** | Definitions, arguments, comparisons, anything read once | The student must *see* structure or movement |
| **`Figure` (static SVG)** | Structure: a block diagram, a state matrix, a round, a protocol layout | It would only decorate; one per idea, not one per paragraph |
| **`Stepper`** | An algorithm with ≥ 4 steps where intermediate values matter (Euclid, a DES round, square-and-multiply). Values come from tested `lib/` code | 2–3 steps: write them as a list or an `Example` |
| **`Scene`** | Who sends what to whom, and who sees it: protocols, attacks, key exchange | A single computation; anything without at least two parties |
| **Course instrument** (custom component) | The student should *play*: change a key, a plaintext, a parameter, and watch the result. Worth it for the course's 3–6 central algorithms | Something a `Stepper` already shows; each instrument costs code, tests and review |
| **Table** | Comparing ≥ 3 things on ≥ 2 properties (DES vs AES vs …) | Two items: use a sentence |

Every visual is original SVG using the theme variables, with a `description` (its accessible name) and readable without color alone. No copied slide images, no emoji icons. A visual that needs a paragraph to explain is not working; redraw it.

### 2.6 Verifică-te and Sarcină

- 1–3 `Check` cards per lesson, each testing something the lesson *taught*, not a fact mentioned in passing. At least one should make the student compute or apply, not recall.
- `Sarcină` points to the module's `problems` page or lab, naming which items fit this lesson.

## 3. Quizzes and the practice exam

### 3.1 What a quiz is for

A module quiz checks that the student can do what the module's `goals` promise. Each goal has at least two questions. Check cards reuse quiz questions rather than adding separate ones.

**Size: 8–25 questions per quiz file**, aiming for 8–15. A quiz is one page with one "check" and a 70% pass mark, so a longer one tires the student and blurs what they missed. When the goals plus the test-paper questions of §3.5 need more than 25, split the module into two quiz items:

- `quiz` (title "Test: …"): the goal check, mostly concepts, procedures and one or two computations per goal;
- `exercises` (title "Exerciții: …"): the computed test-paper questions with new numbers (§3.5), listed in `module.yaml` **after** `problems`, so the student sees the method solved first and then practises it.

Both are ordinary quizzes: both count toward the module's progress and both feed the practice exam (it draws from every quiz in a module). Check cards may point into either.

### 3.2 Choosing the question type

Prefer the type that makes the student **produce** the answer:

1. **`numeric` / `text`** for anything computed: a residue, a key, an inverse, a number of rounds, a ciphertext letter group. This is the default for crypto computations.
2. **`order`** for procedures: the steps of an algorithm, the messages of a protocol.
3. **`single` / `multiple`** for concepts, properties and classifications, where producing the answer would be ambiguous.

### 3.3 Good distractors

A wrong option must be **the answer a student gets by making a specific, common mistake**. Write down the mistake (in your head or in `explain`) for each one:

- an off-by-one or wrong direction (shift by $-k$ instead of $+k$, 15 rounds instead of 16);
- confusing two neighbours (block size vs key size, $\varphi(n)$ vs $n-1$, encrypting with the private key);
- a real property of a *different* algorithm;
- a step skipped (forgetting the final reduction mod $n$).

Not allowed: joke options, "toate variantele de mai sus" / "niciuna", options that differ only in wording, an option visibly longer or more qualified than the others, negations ("Care NU …") unless the negation is the point. Keep options parallel in form and length; vary the position of the correct one across the quiz.

`explain` (1–2 sentences, always present) says why the answer is right **and**, for a choice question, names the mistake behind the most tempting distractor.

### 3.4 Numeric and text answers

- `numeric` for integers and decimals. Give `tolerance` only for genuinely approximate values (probabilities, entropy), and say the rounding in `q` ("rotunjit la 2 zecimale").
- `text` for letters, words, hex and bit strings. State the expected format in `q` ("scrie textul cifrat cu majuscule"). For hex and bit strings add `format: hex` or `format: bits`: spaces, a `0x` prefix and case then don't matter, so one form in `answer` is enough. Leading zeros **do** count (`03AF0` ≠ `3AF0`, because block and key width matter), so state the expected length in `q` ("16 cifre hex", "64 de biți").
- The expected answer is computed in `lib/` and checked by a test, or copied from the professor's solution (§4). Never computed by hand in the YAML.

### 3.5 Turning test-paper problems into exam questions

The professor's test papers (lucrări de evaluare, bilete, problems at the end of a Tema) are the best predictor of the exam, but `problems` pages are not drawn into the practice exam. So for **every problem type** on a test paper:

1. Put the original problem, solved, on the module's `problems` page (the professor's numbers, full solution in `Solution`).
2. Add **at least two** quiz questions of the same type to the module quiz, with **different numbers** (so memorizing the problems page does not answer them), computed in `lib/` and tested. The new numbers are **our own**: never publish an answer key for the professor's *unsolved* evaluation variants ("variante de evaluare", test or exam papers without solutions), since the professor may reuse them in graded work. Link those variants as unsolved practice from the problems page instead (by name, as in `sources:`). Using them with answers needs the professor's consent, which only the CEO can ask for. Split a multi-part problem into one question per final value the student must produce ("Calculează $d$", "Calculează $c$").
3. Tag them `exam`. In `explain`, link the method: "Aceeași metodă ca problema 3 din [Probleme](/cryptography/…/problems/)."

A problem whose answer is a proof or an essay stays on the problems page only; cover its *ingredients* with concept questions instead.

### 3.6 Tagging `exam`

Tag a question `exam` when it would be fair on the professor's exam: it tests a module goal, at exam difficulty, without depending on wording from our lesson. Do not tag warm-up recall questions. Each module should have **at least twice** as many `exam` questions as its pool in `exam.yaml` draws, and the pool sizes should follow the weight the professor gives each topic. `exam.yaml` `timeLimit` and `passPercent` follow the professor's exam format when known (record the source in `docs/courses/<id>.md`).

## 4. Accuracy

1. **Every number, key, vector and example comes from the professor's materials or from tested code** in `content/courses/<id>/lib/*.test.ts`. Tests use the professor's worked examples and, for standard algorithms, the official test vectors (FIPS, RFC). No number is typed from memory or from a non-official website.
2. **Slide errors** are corrected, not copied. Compute the right value in `lib/`, test it, and show the correction where the student would otherwise be confused:
   `<Callout kind="slide-erratum">Slide-ul 14 dă … ; valoarea corectă este … (calculată și testată în lib/des.ts).</Callout>` Log every erratum in `docs/courses/<id>.md`.
3. **Every lesson cites its sources** in `sources:` by name and slide/page range. A lesson that teaches beyond its sources says so in the text.
4. **Gap lessons.** A topic in the official curriculum (fișa disciplinei) with no Moodle material gets a lesson with `gap: true`, written from standard references named in `Resurse suplimentare`. It follows this standard in full; its quiz questions are tagged `exam` only if the curriculum lists the topic for the exam. Gaps are listed in `docs/courses/<id>.md`.
5. **Terminology** follows the professor's Romanian terms. Where the professor uses a non-standard term, use it and give the standard one once in parentheses. Every term defined with `Callout kind="def"` goes in the glossary.

## 5. Romanian style

- **Diacritics always**, with comma below: **ș ț** (U+0219, U+021B), never cedilla ş ţ; **ă â î** per current norms (â inside words: *România, când*; î at word start and end: *înțelege, a urî*).
- **Register:** plain and direct, second person singular (*tu*: "Alegi o cheie", "Observă că …"). Short sentences. No "se poate observa cu ușurință că", "evident", "trivial".
- **Terms:** Romanian first, English in parentheses on first use when students will meet it in literature (*cifru bloc (block cipher)*). Algorithm names stay as they are (DES, AES, RSA).
- **Numbers:** decimal comma (*3,14*), space-separated thousands (*65 537*), math in KaTeX. Hex and bits in `Ct`/`Num`.
- **Headings** in sentence case: "Funcția de rundă", not "Funcția De Rundă".
- **Quotes** „așa”, not "așa", in prose (YAML values may use plain quotes for syntax).

## 6. Accepting a module as done

The Course Lead asks for acceptance on the module's PR (or a follow-up PR) with this list ticked; the Chief Academic reviews against it and merges or requests changes.

**Structure**
- [ ] Every Moodle topic of this Tema is covered by a lesson, or listed as deliberately merged/dropped in `docs/courses/<id>.md` with a reason.
- [ ] Curriculum topics with no material have `gap: true` lessons, or an open `course:<id>` issue.
- [ ] Module `goals` are what a student can *do*; each goal is taught by a lesson and tested by ≥ 2 quiz questions.
- [ ] Lessons are 10–25 min, overview ≤ 5 bullets.

**Teaching**
- [ ] Each lesson opens with a story, scene, picture or question (§2.1).
- [ ] Each concept has a worked example before its rule (§2.2); theory the professor examines is kept in full (§2.3).
- [ ] Visuals follow §2.5; all are original SVG with a `description`, readable in light and dark mode and at 390 px.
- [ ] Each lesson's Check cards test what it taught; at least one makes the student compute or apply.

**Assessment**
- [ ] Each quiz has 8–25 questions (split into `quiz` + `exercises` above 25, §3.1), mostly `numeric`/`text`/`order` for computations and procedures; every question has `explain`.
- [ ] Every distractor corresponds to a nameable mistake; no "toate/niciuna" options; positions vary.
- [ ] Every problem type on the professor's test papers is on the `problems` page and has ≥ 2 `exam`-tagged quiz questions with new numbers (§3.5).
- [ ] The module has ≥ 2× as many `exam` questions as its `exam.yaml` pool draws.

**Accuracy**
- [ ] Every number traces to the professor's material or a passing `lib/` test; standard algorithms are tested against official vectors.
- [ ] Every slide error found has a `slide-erratum` callout, a test, and a line in `docs/courses/<id>.md`.
- [ ] `sources:` filled on every lesson; no source material in the diff.

**Language and checks**
- [ ] Romanian per §5 (comma-below ș ț, *tu*, decimal comma, sentence-case headings).
- [ ] `npm run content:check`, `npm test` and `npm run build` pass.

A course is accepted as done when every module is accepted, `exam.yaml` covers every module in proportion to the professor's weighting, and one full practice-exam run by the reviewer finds no wrong answer key.
