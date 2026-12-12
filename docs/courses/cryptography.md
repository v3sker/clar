# Course: Criptografie și securitatea informației (`cryptography`)

Owned by the Cryptography Course Lead (`docs/ORG.md`). This is the module plan, the sources list (names only), slide errata and the status per module. The course itself lives in `content/courses/cryptography/`.

- **Professor:** Dr., conf. univ. Titu Capcelea, Departamentul de Informatică, FMI, USM
- **Moodle:** https://elearning.usm.md/course/view.php?id=1519
- **Curriculum:** F.03.O.24, semester III (year 2), 6 credits, 30 h lectures + 45 h lab, exam. Programs 0613.4 Informatică and 0613.5 Informatică Aplicată.
- **Locale:** Romanian first; Russian sources exist for Teme 1–6 and are used to cross-check facts.

## How Moodle maps to modules

Moodle groups the 12 curriculum topics into 6 "Teme", plus a separate block on user authentication. Modules follow the Moodle numbering (`number` in `module.yaml`), so a student who sees "Tema 4" on Moodle finds "Modulul 4" here.

| # | Module slug | Moodle | Curriculum topics |
|---|---|---|---|
| 1 | `fundamentals` | Tema 1 | T1 |
| 2 | `classical-ciphers` | Tema 2 + Laborator 1 | T2 |
| 3 | `stream-ciphers` | Tema 3 + Laborator 2 | T3 |
| 4 | `block-ciphers` | Tema 4 + Laborator 3 | T4, T5 (AES, Serpent, Twofish), T6 (modes) |
| 5 | `public-key` | Tema 5 + Laborator 4 | T7, T8; T9 and T10 as `gap` lessons |
| 6 | `hash-functions` | Tema 6 + Laborator 5 | T11, T12 |
| 7 | `user-authentication` | "Protocoale de autentificare" block (no Tema number) | not in the curriculum |

## Sources (by name; never committed)

| Module | Moodle materials |
|---|---|
| all | Curriculum la disciplina Criptografie și Securitatea Informației |
| 1 | Tema 1 - 2026 CrSI; Materialul teoretic - Tema N1 (ro, ru) |
| 2 | Tema 2 -2026 + Laborator N1; Materialul teoretic - Tema N2 (ro, ru); Cifruri_clasice_Probleme_rezolvari_variante_evaluare; Criptografie_Laborator_1_Cifruri_clasice_2026; Exemplu de interfață pentru Laborator N1 |
| 3 | Tema 3 - 2026; Materialul teoretic - Tema N3 (ro, ru); Cifruri_fluide_Probleme_rezolvari_variante_evaluare; Criptografie_Laborator_2_Cifruri_fluide_2026 |
| 4 | Criptografie_Tema_4_prezentare_2026 (block-cipher concept, DES, 3DES/DES-X, modes); Material teoretic - Tema N4 (ro, ru) (AES, finalists); Cifruri_bloc_Probleme_rezolvari_variante_evaluare; Criptografie_Laborator_3_Cifruri_bloc_2026; Tema 4. Sarcini pentru lucrul individual |
| 5 | Criptografie_Tema5_2026_Prezentare_Revizuita; Materialul teoretic - Tema N5 (ro, ru); Sisteme_cheie_publica_Probleme_rezolvari_variante_evaluare_v2; Criptografie_Laborator_4_Cheie_publica_Merkle_Hellman_RSA_2026; Tema 5. Sarcini pentru lucrul individual; Tema 5. Întrebări pentru autoevaluare |
| 6 | Criptografie_Tema6_Functii_hash_criptografice; Material teoretic Tema N6 (ro, ru); Material teoretic Tema N6 - Material suplimentar despre MAC-uri ro; Funcții hash criptografice - Probleme practice pentru evaluare; Criptografie_Laborator_5_Functii_hash_criptografice_2026; Tema 6. Sarcini pentru lucru individual; Tema 6. Întrebări pentru autoevaluare |
| 7 | Protocoale de autentificare a utilizatorilor; Probleme practice la Autentificarea utilizatorilor |

Workers get the PDFs from the Course Lead's scratch folder (or the owner), never from the repo.

## Modules

Lesson slugs are listed in course order. All are `draft: true` stubs until their module PR lands. Each module also gets `quiz` (≥ 2 exam-tagged questions per test-paper problem type, PEDAGOGY §3.5) added by its worker.

### 1. `fundamentals`: Concepte fundamentale ale criptografiei

Lessons: `why-cryptography`, `security-services`, `history`, `cryptosystem`, `symmetric-and-asymmetric`, `attacks-and-kerckhoffs`, `confusion-and-diffusion`, `primitives-map`, `problems` (from the exercises at the end of the Tema 1 slides; there is no separate problem set).

Status: written (issue #26). The problems page numbers the 16 exercise slides (105–120) as problems 1–16. Assessment is split per PEDAGOGY §3.1 (PR #45): `quiz` (`m1-quiz`, 24 questions, 22 `exam`) and `exercises` (`m1-exercises`, after `problems`, the 16 computed test-paper questions with new numbers, all `exam`). Instruments: `KeyspaceCalculator` (`lib/keyspace.ts`, `lib/format.ts`) and `AvalancheDemo` (Caesar vs. SHA-256, `lib/caesar.ts`, `lib/sha256.ts` tested on FIPS 180-2 vectors). Caesar alphabets use LetterGrid (#34) and the avalanche bits use BitGrid (#33); other diagrams are plain SVG until FlowDiagram (#35) lands. The theory PDF (Materialul teoretic - Tema N1) is image-only; lessons follow the 2026 slides and cite the theory slides by number.

Visuals and instruments: `Scene` with Alice/Bob/Eva for passive vs. active adversaries and the four security services; a key-space and brute-force-time calculator (`lib/keyspace.ts`); a diagram of the symmetric and asymmetric models; an avalanche toggle (flip one input bit, watch the output) previewing confusion and diffusion.

### 2. `classical-ciphers`: Cifruri clasice

Lessons: `transposition`, `cardano-grille`, `multiple-transposition`, `monoalphabetic`, `affine-cipher`, `fractionation`, `homophonic-and-book`, `playfair-and-four-square`, `vigenere`, `adfgvx`, `frequency-analysis`, `problems` (15 problem types), `lab-1` (3 variants: transposition, affine, Vigenère/Playfair, ADFGX/ADFGVX).

Visuals and instruments: a letter grid (transposition tables, Polybius, Playfair and four-square keys, tabula recta) with cell highlighting; a rotating Cardano grille; a Caesar/affine wheel; extended Euclid as a `Stepper` table; a Playfair bigram stepper; an ADFGVX two-stage stepper; a letter-frequency histogram with a crack-the-shift demo. Logic and tests in `lib/classical/*.ts` against every worked example and problem.

Kasiski / index of coincidence: decided in the module PR (#27) not to add a `gap` lesson. The slides name the Kasiski test (slide 101) and problem 12 asks about the period; `frequency-analysis` explains Kasiski's idea in one section, says in the text that the example goes beyond the slides, and computes it in `lib/classical/frequency.ts`. The index of coincidence is left out.

Status: written (issue #27). Assessment split per PEDAGOGY §3.1: `quiz` (`m2-quiz`, 25 questions: goal checks plus problem types 5 and 7, and the concept part of 6) and `exercises` (`m2-exercises`, 25 questions, all `exam`, after `problems`: problem types 1–4, 6, 8–15, with new data computed and tested in `lib/classical/module2.test.ts`). The professor's unsolved evaluation variants V1–V4 are listed by name on the problems page as practice and get no answer keys (PEDAGOGY §3.5, PR #55). The problems page also solves the computable self-assessment exercises of slides 113–117 (9, 13, 14, 15, 16); 10–12 are left as lab practice because their conventions are the student's to declare. Instruments: `CardanoGrille`, `CipherWheel`, `FrequencyHistogram` (reference profile computed from an original Romanian paragraph, no typed language statistics); grids and steppers computed from `lib/classical/` (`TranspositionTable`, `KeySquare`, `SubstitutionTable`, `TabulaRecta`, `VigenereTable`, `EuclidSteps`, `PlayfairSteps`, `AdfgxSteps`). `lib/classical/modular.ts` (extended Euclid with every row, modular inverse) is meant for module 5. The theory PDF (Materialul teoretic - Tema N2, ro) is image-only; its worked examples were read from the rendered pages and are cited as "Materialul teoretic - Tema N2 (ro), slides N". The Nihilist sum Y + Y = 108 follows the 2026 convention (slide 55); the theory material's "08" is the mod-100 variant and is explained in a note, not logged as an erratum.

### 3. `stream-ciphers`: Cifruri fluide

Lessons: `bits-and-xor`, `one-time-pad`, `keystream-generators`, `a5-1`, `rc4`, `trivium`, `salsa20`, `problems` (8 problem types), `lab-2`.

Visuals and instruments: a bit/byte grid with XOR rows (plaintext ⊕ keystream = ciphertext; key reuse shown as C1 ⊕ C2); an LFSR stepper; an A5/1 three-register stepper with majority clocking; RC4 KSA/PRGA on a small S array; a Trivium register view; a Salsa20 4×4 state with quarterround as ARX steps. Test against the slides' worked examples and the official test vectors (RC4, Salsa20, Trivium).

### 4. `block-ciphers`: Cifruri bloc

Lessons: `block-cipher-concept`, `sp-and-feistel`, `des-overview`, `des-round-function`, `des-key-schedule`, `triple-des-and-desx`, `aes-overview`, `aes-round`, `aes-key-expansion`, `serpent-and-twofish`, `ecb-and-cbc`, `cfb-ofb-ctr`, `problems` (8 problem types), `lab-3` (DES + 3DES-EDE3 + two modes per variant), `individual-4`.

Visuals and instruments: a Feistel network diagram you can run forward and backward; a DES round stepper (E, S-box lookup, P) and a key-schedule view (PC-1, shifts, PC-2); an AES 4×4 state with SubBytes/ShiftRows/MixColumns/AddRoundKey; a mode-of-operation diagram set; an ECB vs. CBC image demo (original SVG/bitmap, not the classic penguin). DES and AES tested against FIPS test vectors and the professor's examples.

Largest module (three curriculum topics). If the worker finds it over ~4 h of study, split the AES lessons into their own PR, not a new module.

### 5. `public-key`: Criptografie cu cheie publică

Lessons: `key-distribution`, `trapdoor-functions`, `knapsack`, `merkle-hellman`, `rsa`, `modular-exponentiation`, `rsa-oaep`, `miller-rabin`, `elgamal` (gap), `elliptic-curves` (gap), `elliptic-curve-cryptosystems` (gap), `problems` (10 problem types), `lab-4` (Merkle–Hellman, RSA, RSA-OAEP), `individual-5`.

Visuals and instruments: an n(n−1)/2 key-count graph; a knapsack greedy stepper; a Merkle–Hellman key-generation and decryption stepper; square-and-multiply as a bit table; an extended-Euclid stepper (shared with module 2); an OAEP data-flow diagram; an elliptic curve over a small field as a dot grid with point addition. Everything in `lib/pk/*.ts` with BigInt and tests.

Gap lessons: the curriculum's T9 (Elgamal) and T10 (elliptic curves, Menezes–Vanstone) have no Moodle slides. The Tema 5 individual tasks and self-assessment questions do ask about them, so the gap lessons take their exercises from there and their theory from standard references, marked `gap: true`. Rabin appears only in the self-assessment questions; it is left out unless the owner asks for it.

Miller–Rabin is not a gap: Materialul teoretic - Tema N5 (ro), pp. 59–60 and 91–95 cover it, except for the test itself, which the lesson adds from a standard reference. The same scan is the only source for RSA-OAEP, square-and-multiply and extended Euclid (pp. 45–95); the Russian text stops after Merkle–Hellman. Split: #88 (M5a), #89 (M5b), #90 (M5c), #91 (M5d) and #92 (M5e) run in parallel on the shared `lib/pk/arith.ts`; #93 (M5f, problems, quiz, lab, individual work) comes last.

Status: written (issue #30). Assessment split per PEDAGOGY §3.1: `quiz` (`m5-quiz`, 25 questions, 17 `exam`) and `exercises` (`m5-exercises`, after `problems`, 25 questions, 23 `exam`), with every key checked in `lib/pk/module5.test.ts`. The problems page solves the professor's 10 solved problems; V1–V4, slides 46 and 52–55 and the 30 individual tasks are named as unsolved practice. Questions on the gap lessons (Elgamal, curves) are not tagged `exam`. The lab 4 handout has no point-based grading table. Self-assessment questions 9–10 (Rabin) have no lesson, and `individual-5` says so.

### 6. `hash-functions`: Funcții hash și MAC

Lessons: `integrity-and-hashing`, `hash-security-properties`, `merkle-damgard`, `block-cipher-hashing`, `md4-and-md5`, `sha-1`, `sha-2`, `sponge-and-sha-3` (gap), `mac`, `problems` (12 problem types), `lab-5`, `individual-6`.

Visuals and instruments: an avalanche demo (change one character, see the digest bits flip); a padding calculator for MD5/SHA-256 (bytes, the 1 bit, zeros, length field) on a byte grid; a Merkle–Damgård chain diagram; an MD5/SHA-256 step view on one block; a birthday-paradox calculator; an HMAC data-flow diagram. Tested against the RFC/FIPS vectors in the slides.

Gap: the sponge construction and SHA-3 (curriculum T11/T12, Tema 6 self-assessment questions 15–16) are not in the slides. MD6 is named in the curriculum only and is left out.

Sources checked (December 2026): the Tema 6 slides are text; the Romanian theory PDF (128 pages) and the MAC supplement (56 pages) are scanned images, read visually; the Russian theory text stops before the algorithms, so MD4, MD5, SHA-1, SHA-2 and the block-cipher schemes come from the slides and the Romanian scan. About 90 test vectors (slides, theory, lab, individual tasks, including SHA-3) and every worked number in the 12 problems were recomputed and are correct; the errors found are listed in the issues and go to the errata table. `block-cipher-hashing` is not a gap, but Miyaguchi–Preneel and the double-length MDC-2, MDC-4 and Hirose (self-assessment 10–11) come from a standard reference. Split: #103 (M6a), #104 (M6b), #105 (M6c), #106 (M6d) and #107 (M6e) run in parallel on the shared `lib/hash/words.ts` (word arithmetic, byte order, Merkle–Damgård padding); #108 (M6f, problems, quiz, exercises, lab, individual work) came last.

Status: written (#31). Assessment split per PEDAGOGY §3.1: `quiz` (`m6-quiz`, 25 questions, 19 `exam`) and `exercises` (`m6-exercises`, after `problems`, 21 questions, all `exam`), with every key and every problem value checked in `lib/hash/module6.test.ts`. The problems page solves the professor's 12 solved problems, the slide exercises 1–3 and the T-ro test subjects pp. 114–128; V1–V4 are named as unsolved practice, and the S 148–150 questions map to lessons in a table. Every problem type has at least two `exam` questions with our own numbers. Lab 5 keeps the boundary of the lessons: no worked first MD5 step or SHA-256 t = 0 values for `abc`, and no HMAC intermediates for RFC 4231 case 1; the published final values are shown. The lab handout has no point-based grading table. `individual-6` lists the 10 implementation tasks with their vector tables (checked against `lib/hash/`) and maps the 16 self-assessment questions to the lessons.

### 7. `user-authentication`: Autentificarea utilizatorilor

Lessons: `authentication-basics`, `passwords-and-salt`, `one-time-passwords`, `challenge-response-symmetric`, `challenge-response-public-key`, `zero-knowledge`, `problems` (11 problem types).

Visuals and instruments: protocol sequence diagrams (A ↔ B messages, with an attacker interleaving, e.g. Lowe's attack on Needham–Schroeder); a password-entropy calculator; a Lamport hash-chain stepper; the Ali Baba cave as a `Scene`; a Fiat–Shamir round with small numbers.

No Moodle Tema number; it is module 7 so the Moodle numbering of 1–6 stays intact. There is no lab.

Sources checked (December 2026): two text PDFs, the slides *Protocoale de autentificare a utilizatorilor* (92 slides) and the problem set *Probleme practice la Autentificarea utilizatorilor* (11 solved problems with unsolved V1–V4). Every number and interleaving in the 11 problems, the Lamport indices and the Fiat–Shamir algebra were rechecked and are correct. Errors: the entropy table on slide 16 (n = 5: 25.9 and 32.9 should be 25.8 and 32.8), and the ISO protocol and its attack on slides 61–62, which look misprinted (see #118). The shared `ProtocolDiagram` (#36) is not built, so M7c builds a course-local sequence diagram that the problems page reuses. Split: #116 (M7a), #117 (M7b) and #118 (M7c) run in parallel; #119 (M7d, problems, quiz, exercises) comes last.

Status: written (issue #32). Six lessons (#121 M7a, #122 M7b, #123 M7c) and the assessment (#119, M7d, PR #124). The `problems` page solves the 11 problems of P and only names V1–V4; problems 4–11 are drawn with M7c's `AuthSequence`/`AuthSteps` and every interleaving and every professor's correction is replayed in the symbolic model (`lib/auth/problems.ts`, built on `lib/auth/protocols.ts`, which M7d extended with public tags ℓ_I/ℓ_R, XOR of nonces, prior attacker knowledge and protocols defined outside the file). The slides have no question list; slides 91–92 (comparison and final ideas) are mapped to the lessons and problems in a table on the page. Assessment split per PEDAGOGY §3.1: `quiz` (`m7-quiz`, 25 questions: 12 lesson checks and 13 problem-type questions) and `exercises` (`m7-exercises`, 15 questions, all `exam`, after `problems`). Every problem type has at least 2 `exam` questions with our own numbers (password spaces 12 + 6 symbols, Lamport with n_max = 9, bytes 9E, 5A, C3) and our own protocol variants (none is one of V1–V4); every key, the wrong answers the explanations name and the order questions against the replayed transcripts are checked in `lib/auth/module7.test.ts`. P has no Fiat–Shamir problem, so the zero-knowledge questions carry no `exam` tag. Every value and interleaving in P's solved part was rechecked and is correct.

## Practice exam

`exam.yaml` draws 30 `exam`-tagged questions, one per lecture hour of the official curriculum (F.03.O.24, 30 h of lectures): fundamentals 2 (T1), classical-ciphers 2 (T2), stream-ciphers 3 (T3), block-ciphers 8 (T4–T6), public-key 9 (T7–T10), hash-functions 6 (T11–T12). Every module has at least twice as many `exam` questions as its pool. `user-authentication` is not in the curriculum and is left out of the exam (owner's decision, December 2026); its quiz and exercises stay as practice. The curriculum gives no exam length, time limit or pass mark (only that the exam is 40 % of the final grade, with 60 % from the semester), so the practice exam is untimed and passes at 50 %, the 5 of the 10-point scale.

## Shared components requested

Filed as `design` issues; course-specific instruments stay in `content/courses/cryptography/components/` with logic in `lib/`.

- **Bit/byte grid:** bits or hex bytes in rows, highlighting, XOR between rows, grouping (4/8/32/64). Modules 3, 4, 6.
- **Letter grid:** square or rectangular grid of letters with headers, highlighting of cells, rows and columns. Modules 2, 4 (AES state could reuse it).
- **Block/data-flow diagram:** boxes, arrows, ⊕ nodes, labelled wires, with an optional step-by-step highlight. Feistel, modes, Merkle–Damgård, HMAC, OAEP. Modules 1, 4, 5, 6.
- **Protocol sequence diagram:** two or three parties, ordered messages, an optional attacker lane. Module 7, and the hybrid-encryption flow in module 5.

## Slide errata

Module 1: every value on the Tema 1 slides (Caesar example, slides 73–78; formulas on slides 48, 86, 111) was recomputed in `lib/fundamentals.test.ts` and found correct. Workers add rows here, with the correct value computed and tested in `lib/` and shown in a `slide-erratum` callout.

| Module | Source, location | What the slide says | Correct | Test |
|---|---|---|---|---|
| 2 | Materialul teoretic - Tema N2 (ro), slide 24 (Cardano, Exemplul 2.1.7) | 4th group EEUAOURO_ | EEUAONRO_ (cell row 3, col 6 holds N; the table has 4 N and 2 U) | `lib/classical/classical.test.ts`, "erratum MT s.24" |
| 2 | Materialul teoretic - Tema N2 (ro), slides 77–78 (Playfair MURPHY, Exemplul 2.1.20) | RE → GM (first RE), IN → QF; four E's → M, G, L, I | RE → MG, IN → FQ; ciphertext YQQBSZXGQTOMAVRLMGNPQIESAYRPFQIGMGLMEPIT; E's → G, G, L, I | `lib/classical/classical.test.ts`, "erratum MT s.77–78" |
| 2 | Materialul teoretic - Tema N2 (ro), slide 64 (checkerboard PLAYWRIGHT, Exemplul 2.1.17) | 74 digits, Y in QUICKLY coded 34 (decodes as V) | Y = 4; 73 digits, 1136311118392321236362053526310192305121118364210501235142170191923712619 | `lib/classical/classical.test.ts`, "checkerboard, columns PLAYWRIGHT" |
| 4 | Criptografie_Tema_4_prezentare_2026, slide 90 (Tabelul 2.3.9, chei semi-slabe DES) | $C_0$, $D_0$ columns give $\{01\}^{14}$ where the key yields $\{10\}^{14}$ and vice versa (e.g. 01FE01FE01FE01FE listed with $\{01\}^{14}$) | swap $\{01\}^{14}$ and $\{10\}^{14}$ in every row: 01FE01FE01FE01FE has $C_0 = D_0 = \{10\}^{14}$ (first bit of $C_0$ is key bit 57 = 1); the key pairs and the $\{0\}^{28}$, $\{1\}^{28}$ entries are correct | `lib/block/des.test.ts`, "slide-erratum, Table 2.3.9" |
| 5 | Criptografie_Tema5_2026_Prezentare_Revizuita, slide 9; Materialul teoretic - Tema N5 (ru), figura 1.1.1 | $n(n-1)/2$ *perechi de chei* in the symmetric model | $n(n-1)/2$ *chei*, one per pair of users (10 for $n = 5$) | `lib/pk/concepts.test.ts`, "matches the professor: n = 5 (slide 9)…" |
| 5 | Materialul teoretic - Tema N5 (ru), pp. 14–15 (Exemplele 1.2.1–1.2.2) | no polynomial algorithm *exists* for factoring and the discrete logarithm | none is *known* (pp. 13 and 18 of the same material say existence is not proven) | wording, no test |
| 5 | Criptografie_Tema5_2026_Prezentare_Revizuita, slide 21 (Exemplul 1.3.1) | last block of MAINE LA USM is 4368 | 4668 | `lib/pk/knapsack.test.ts`, "slide 21: MAINE LA USM…" |
| 5 | Materialul teoretic - Tema N5 (ro), p. 58 (Figura 1.4.3) | RSA modulus 59197 | 159197 = 397 · 401 | `lib/pk/rsa.test.ts`, "erratum, Figura 1.4.3 (T-ro p. 58)…" |
| 5 | Materialul teoretic - Tema N5 (ro), p. 69 | the $lHash$ table is for a label L that is *not* empty | L *is* empty; every listed value is the hash of the empty string | `lib/pk/oaep.test.ts`, "every listed value is the hash of the empty string" |
| 5 | Materialul teoretic - Tema N5 (ro), p. 94 | small primes 3, 5, 7, 11, …, 256 | the last prime is 251; 256 is only the bound | `lib/pk/miller-rabin.test.ts`, "slide-erratum, p. 94…" |
| 5 | Tema 5. Sarcini pentru lucrul individual, task 20 | asks for (2,7) + (5,2) and (3,6) + (3,6) on $y^2 = x^3 + 2x + 2$ mod 17 | none of the three points is on that curve; all are on the mod 11 curve of task 23 | `lib/pk/module5.test.ts`, "task 20…" |
| 5 | Tema 5. Sarcini pentru lucrul individual, task 8a | RSA modulus $n = 100$ | not a product of two distinct primes; slide 55 has the same text with $n = 143$ | `lib/pk/module5.test.ts`, "task 7g… task 8a…" |
| 5 | Tema 5. Sarcini pentru lucrul individual, task 7g | $p = 19$, $q = 23$, $e = 3$, find $d$ | $e$ shares a factor with $\varphi(n)$, so it is not a valid public exponent | `lib/pk/module5.test.ts`, "task 7g… task 8a…" |
| 5 | Tema 5. Sarcini pentru lucrul individual, tasks 8 and 14.2 | letters A–Z coded 01–25 | 26 letters need 01–26, as on slide 55 | count, no test |
| 5 | Tema 5. Sarcini pentru lucrul individual, task 19 | refers to Exemplul 3.6.3 | the example is not in the Moodle files; ask the professor | missing source, no test |
| 6 | Materialul teoretic - Tema N6 (ro), p. 51 (MD4) | a collision attack on all three rounds of MD4 "remains open" | full MD4 collisions are practical (Dobbertin, 1996); slide 60 says so | wording, no test |
| 6 | Materialul teoretic - Tema N6 (ro), p. 72 (SHA-1 expansion) | $X_j = X_{j-3} \oplus X_{j-8} \oplus X_{j-14} \oplus X_{j-16}$, no rotation | with the rotation by 1, as on p. 68 and slide 80; without it the algorithm is SHA-0 (SHA-0("abc") = `0164b8a9…f880`) | `lib/hash/sha.test.ts`, "slide erratum (T-ro p. 72)…" |
| 6 | Materialul teoretic - Tema N6 (ro), p. 125 (MD5, 67 characters) | the length field `0…01000011000` written big-endian, `00 00 00 00 00 00 02 18` | MD5 is little-endian: `18 02 00 00 00 00 00 00` (S 159, lab 5 p. 7); the big-endian field gives a wrong digest | `lib/hash/md4-md5.test.ts`, "slide error: T-ro p. 125…" (the big-endian field gives a wrong digest); also `lib/hash/module6.test.ts` |
| 6 | Material teoretic Tema N6, material suplimentar despre MAC-uri (ro), p. 49 (CMAC subkeys) | $K_1 = \mathrm{rol}(L, 1)$: a rotation | a left shift ($L \ll 1$, NIST SP 800-38B); they differ when the top bit is 1 (RFC 4493: $K_2$ ends …513b, rotation gives …513a) | `lib/hash/mac.test.ts`, "slide-erratum (MAC p. 49)…" |
| 6 | Criptografie_Laborator_5, p. 25 (HMAC-SHA-256, RFC 4231 case 1) | tag of 63 hex digits, ending …2e32cff | the last digit, 7, is missing: …2e32cff7 | `lib/hash/mac.test.ts`, "slide-erratum (L5 p. 25)…" |
| 7 | Protocoale de autentificare a utilizatorilor, slide 16 (entropy table) | n = 5: 25.9 bits for c = 36 and 32.9 for c = 95 | $5 \log_2 36 = 25.85…$ and $5 \log_2 95 = 32.85…$: 25.8 and 32.8; the other 22 values are correct | `lib/auth/passwords.test.ts`, "slide-erratum: n = 5 with c = 36 and c = 95 is 25,8 and 32,8, not 25,9 and 32,9" |
| 7 | Protocoale de autentificare a utilizatorilor, slides 61–62 (ISO protocol with private-key operations and its attack) | message 3 $r'_A, \mathrm{ID}_B, D_A(r_A, r'_A, \mathrm{ID}_B)$; last attack message $D_A(r_A, r'_C, \mathrm{ID}_B)$; message 4 with $\mathrm{ID}_A$ | message 3 $D_A(r'_A, r_B, \mathrm{ID}_B)$ (preliminary ISO/IEC 9798-3, Diffie, van Oorschot and Wiener 1992, §6); the attack's last message is $D_A(r_A, r_B, \mathrm{ID}_B)$; message 4 carries $\mathrm{ID}_B$. As printed, a plain replay passes and the last message cannot be produced | `lib/auth/protocols.test.ts`, "slide 61–62 erratum (ISO protocol with private-key operations)" |

The module 5 task statements (the five rows from task 20 to task 19) are flagged in a note on `individual-5`, without solving the tasks. Module 6: the professor's 12 solved problems, the 90 or so test vectors and the 10 individual-task tables were recomputed and are correct; the five rows above are the only errors found. The L5 formulas for F, G, Ch and Maj lose their negation bars in plain text but are correct in the PDF, so they are not errata.

## Status

| # | Module | Status | Issue | PR |
|---|---|---|---|---|
| 1 | fundamentals | done | #26 | #44 |
| 2 | classical-ciphers | done | #27 | #54 |
| 3 | stream-ciphers | done | #28, #67–#70 | #66, #71, #72, #73, #76 |
| 4 | block-ciphers | done | #29, #61–#65 | #60, #82, #83, #84, #85, #86 |
| 5 | public-key | done | #30, #88–#93 | #94 (scaffold), #95, #96, #98, #99, #100, #101 |
| 6 | hash-functions | done | #31, #103–#108 | #109 (scaffold), #110, #111, #112, #113, #114, #115 |
| 7 | user-authentication | done | #32, #116–#119 | #120 (scaffold), #121, #122, #123, #124 |
