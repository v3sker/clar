# Clar design system

Owner: **Chief Design** (`docs/ORG.md`). Status: **v0.5** (2026-12-10). v0.1 was written from `main`; v0.2 adds the Odin lesson layout, completion on Next, the manual theme choice, BitGrid/LetterGrid, and the Scene start behaviour; v0.3 adds Inter off Apple platforms and the lesson sidebar's static top block; v0.4 adds the home hero, course covers and the Despre page; v0.5 adds link-preview images.

How Clar looks, moves and lays out pages, and which lesson component to reach for. Follow it without reading code; when it and the code disagree, file a `design` issue. Structure comes from The Odin Project, feel from the `apple-design` skill (load it before UI work).

## 1. Rules

1. **Tokens only.** Every colour, radius, shadow, easing and duration comes from a CSS variable in `src/app/globals.css` (Tailwind: `bg-bg-elevated`, `text-fg-muted`, `border-separator`, `text-accent`, …). No hex values, no Tailwind palette colours (`blue-500`), in app code, components or course SVG. SVG uses `currentColor` or `var(--…)` so it follows dark mode.
2. **Restraint.** One accent (blue). Colour carries meaning (§3), never decoration: no gradients, glows, coloured backgrounds on whole sections, gradient text, emoji, uppercase tracked labels.
3. **Content first.** Chrome is translucent and thin; the lesson text column is the page. No hero banners on lesson pages.
4. **Light, dark, contrast, transparency.** Everything works in all four: tokens already switch on `prefers-color-scheme`, `prefers-contrast: more` and `prefers-reduced-transparency`. Readers can override the system theme in the settings menu (Sistem / Luminos / Întunecat, stored in `localStorage` as `clar:theme`); a script in `<head>` sets `data-theme="light"|"dark"` on `<html>` before paint. So any dark rule keys on both `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) … }` and `:root[data-theme="dark"] …`; never on the media query alone. Check both themes, and the reverse case (dark OS + Luminos), before merging.
5. **Readable without JavaScript and in print.** Interactive components render a static fallback (full step table, static scene frames, open solutions in print).
6. **Romanian UI strings**, short and plain ("Lecția următoare", not "Mergi la lecția următoare acum").

## 2. Type

`--font-sans` is `-apple-system, BlinkMacSystemFont, var(--font-inter), system-ui, sans-serif`: **Apple platforms (macOS, iOS, iPadOS) use the system font (SF Pro)**, everything else uses **Inter**, self-hosted by `next/font` in `src/app/layout.tsx` (subsets `latin`, `latin-ext` for ș ț ă â î, `cyrillic` for Russian; `preload: false`). The two Apple names only resolve on Apple, so Apple devices never download Inter. Never bundle SF Pro files: its licence allows it only on Apple platforms. `--font-mono` (`ui-monospace`, then installed fonts only) is for code, bits and hex. Tracking tightens as size grows; body tracking stays 0.

| Role | Use | Spec |
|---|---|---|
| `text-display` | Page title on home and catalog only | 32→48 px fluid, 1.06, −0.025em, 700 |
| `text-title` | Course, module, lesson H1 | 26→36 px fluid, 1.12, −0.02em, 700 |
| `.prose h2` | Lesson sections (`## Introducere`) | 24 px, 1.25, −0.015em, 700 |
| `text-headline` / `.prose h3` | Card titles, subsections | 19 px, 1.3, −0.012em, 600 |
| Prose body | Lesson text | 17 px, 1.7, max width `--content-width` (42rem ≈ 70 ch) |
| UI body | App text outside prose | 16 px, 1.55 |
| `text-caption` | Meta (duration, counts), figure captions, labels | 13 px, 1.4, +0.005em |

- Two weights do the work: 600/700 for headings, 400 body, 650 for `strong` in prose. No light weights.
- `text-fg` for content, `text-fg-muted` for secondary, `text-fg-subtle` only for decorative meta (markers, separators); never put essential information in `fg-subtle`.
- Numbers that line up (tables, step values, scores) use `tabular-nums`.

## 3. Colour

| Token (`-soft` = tinted background) | Means | Used by |
|---|---|---|
| `accent` | Interactive, current, primary action | Links, primary button, active step, focus ring, progress |
| `success` | Done, correct | Completed lesson, correct answer |
| `danger` | Wrong, destructive | Wrong answer, "reset progress" |
| `warn` | Caution, a mistake to avoid | `Callout kind="warn"`, `slide-erratum` |
| `note` | Definitions and side notes | `Callout kind="def"`/`note` |
| `bg` / `bg-elevated` / `bg-sunken` | Page / cards and popovers / wells (code, inline values) | |
| `separator` / `separator-strong` | Hairlines / slider tracks, quote rules | |

A state never relies on colour alone: pair it with an icon or word (check mark + "Corect").

## 4. Space, shape, depth

- **Spacing:** Tailwind's 4 px scale. Inside a card: `p-4` (mobile) / `p-5`. Between prose blocks: the prose rhythm (1.1em), don't add margins to MDX components. Between page sections: `mt-10`–`mt-16`.
- **Page gutters:** 16 px at 390 px, 24 px from `sm`, content centered.
- **Radius:** `--radius-sm` 8 px (chips, inputs, small buttons), `--radius-md` 14 px (cards, callouts, code, menus), `--radius-lg` 20 px (large panels, scene stage). Nested radius = outer − padding.
- **Depth:** `shadow-sm` for resting cards, `shadow-md` for hovered/raised, `shadow-lg` only for floating layers (menus, sheets). Prefer a hairline border over a shadow on flat content.
- **Materials:** `material` for sticky chrome (header, lesson bar) that content scrolls under; `material-strong` for floating controls over body text. Never on content cards.
- **Targets:** interactive elements are at least 44×44 px on touch (pad the hit area if the glyph is smaller).

## 5. Motion

Motion explains where something came from; it never decorates.

- **Default curve:** `--ease-spring` (critically damped, no overshoot) with `--dur-spring` (450 ms) for things that move or appear: menus, sheets, scene envelopes. `--ease-out` for colour/opacity changes (150–280 ms).
- **Press:** add `pressable` to every button and tappable card: instant scale 0.97 on pointer-down. Feedback happens on press, never only on release.
- **Interruptible:** any manual input stops autoplay and takes over from the current state (Stepper, Scene do this). Animate with CSS transitions or springs that start from the on-screen value; never block input while animating.
- **Spatial consistency:** a popover grows from its trigger (`origin-*`) and leaves the way it came.
- **Page transitions:** the new page's `<main>` fades in and rises 6 px (`page-in`, 320 ms, `--ease-out`); the header and the lesson sidebar don't move. Nothing animates out, so navigation never waits on motion.
- **No idle motion:** nothing pulses, bounces or loops unless it shows a real ongoing process (e.g. "Eva is listening" ring in a Scene).
- **Reduced motion:** `globals.css` collapses animations globally. Additionally, components replace movement with a cross-fade or a static form (`motion-reduce:transition-opacity`, Scene shows static frames). Nothing autoplays on load: a `Scene` waits in its start state until the reader presses Play, a step, a dot or an arrow key (jumping ahead replays skipped beats fast, then plays the target at normal speed).

## 6. Page patterns (Odin structure)

**Home (`/`)** — The landing page; it has no course grid. A short split hero: `text-display` title ("Cursuri clare, de la studenți pentru studenți"), one paragraph saying what Clar does and that every course carries its professor's name, one primary button ("Vezi cursurile" → the catalog, `/ro/`) and one quiet text button ("Cum lucrăm" → Despre). On the right from `lg` (below the actions, smaller, on phones): `LensOverPage`, a dense lecture page that reads as a clear lesson under a lens. Then three short points in a row over a hairline (one column below `md`, hairlines between): Întâi exemplul, Profesorul, creditat, Fără cont; the same facts Despre explains at length. Last, one teaser card linking the catalog: the course count and the real courses' titles, "Toate cursurile →". No stats, testimonials or claims we can't check.

**Catalog (`/ro/`)** — Its own page, page title "Cursuri". Header: `text-title` "Cursuri" with a one-line lead and the course count on the right, over a hairline; then the grid of course cards (1 col at 390, 2 at `sm`, 3 at `lg`), upcoming courses last. A card is: the course **cover** (2:1, `bg-bg-sunken`, hairline below), then a row of pill badges (`text-caption`, `rounded-full`): context badges read from `course.yaml`: the university (from the Moodle host, e.g. USM; `bg-success-soft text-success`), "Moodle" for ported courses (`bg-accent-soft text-accent`), and the study year (`bg-bg-sunken text-fg-muted`) ("Anul 2"; not on the sample course); then title (`text-headline`), description (`text-fg`), attribution (`text-caption text-fg-muted`, so it reads as secondary to the description), module and lesson counts, progress bar. Whole card is the link; hover raises the shadow only, nothing scales. **Upcoming courses** (`content/upcoming.yaml`) sit after the real courses and before the sample: same card shape but not a link and not pressable, no shadow, its own cover (`cover:` in `upcoming.yaml`, same rules as a course cover, lens included) at 60% opacity, an "În pregătire" pill with the clock icon, the title in `fg-muted`, one line saying the course is being ported from Moodle (or written, for `attribution: original`), and the card's only link: "Contribuie pe GitHub ↗" after "Vrei să ajuți? Proiectul e deschis." (`text-accent`, ≥ 44 px tall), opening the repository; no badges, professor or progress. The header count adds "· N în pregătire". The header's "Cursuri" link, the hero button, Despre's "Vezi cursurile" and the 404 page all point here. (Filter row by faculty/program/year arrives when there are enough courses to need it.)

**Course cover** — `CourseCover`: the course's own `assets/cover.svg` inlined (so tokens apply), or a slug-seeded cell pattern. Covers are drawn from the subject, muted grey (`currentColor` = `fg-muted`) with the accent reserved for the one idea; the **lens** (an accent ring over the part that becomes clear) is Clar's signature, shared with the logo and the home drawing. Shown on catalog cards and, from `lg`, above the progress card on the course page. Never a photo, slide image, emoji, gradient or glow.

**Link previews** (the card a chat app shows for a pasted link; ARCHITECTURE.md §10) — 1200×630 PNGs drawn at build time by `src/og/image.tsx`, always on the **light** tokens (`bg` background) so they read in both light and dark chat themes; colours are read from the first `:root` block of `globals.css`, never copied as hex. Type is Inter 600 for titles and 400 for the byline, bundled in `src/og/fonts` (OFL) because the system font can't ship in an image; check ș ț ă â î render. 80–88 px margins, nothing important in the outer 60 px (some apps crop to a square or a thinner strip).
- **Site image** (`/og/clar.png`): the Clar mark and name top left, `homeTitle` large bottom left (600, −0.03em), on the right a faint page whose rows turn crisp under the accent lens, one row in the accent.
- **Course image** (`/og/<locale>/<course>.png`): mark and name top left; the course title (steps down in size for long titles) and its attribution line (`attributionText`, same words as the course page) on the left; the course **cover** on a sunken 2:1 panel with a hairline on the right, tokens resolved to light values (generated cell pattern when there is no cover). Lessons, quizzes, exam and glossary reuse their course's image.
- No screenshots, photos, gradients or emoji; titles and descriptions come from the content, never written for the preview.

**Despre (`/about/`)** — `text-display` title and a one-paragraph lead; a sunken panel with `MaterialsToLessons` (course materials → guided lessons → progress in the browser, with HTML captions under each stage); then short sections as rows (title left at `md`, text right, hairlines between): De ce, Cine le scrie, Profesorii, Progresul tău; last, a "Contribuie" card linking the GitHub repository. No licence statement and no claim about professors' endorsement until those are decided.

**Course page** — Title (`text-title`), professor credit and attribution (`Attribution`, always visible, not in a footer), "Continue" primary button (next unfinished item) plus overall progress. Then modules as an ordered list ("Tema N"), each expandable to its items with kind icon (lesson, quiz, problems, lab), duration and done state. Practice exam and glossary as the last rows.

**Lesson page** (Odin's three columns, any item: lesson, quiz, problems, lab):
- **Header** is not sticky here: it scrolls away with the page (`SiteHeader sticky={false}`).
- **Left: course sidebar** (`LessonShell` + `CourseSidebar`, 18rem). It is sticky and full height. Its top block is static: "Înapoi la curs", course title, progress bar with a percentage caption ("9% finalizat"). Below it, only the module list scrolls, in its own container filling the remaining height (`sidebar-scroll`: no visible scrollbar, still scrolls by wheel, touch and keyboard focus; a 2.5rem mask fade at the bottom hints there is more, dropped under `prefers-reduced-transparency`; the list's bottom padding means the fade never covers the last item once you reach it). The list holds every module as a disclosure (current module open) listing its items with a kind icon, title and done state, the current item highlighted. A panel-icon toggle above the content collapses it (remembered per browser). Below `lg` it becomes a drawer from the left over a scrim; it closes on Escape, on the scrim or when you navigate.
- **Centre:** a row of pill badges above the title (kind in `bg-accent-soft text-accent`, then duration with the clock icon and, for drafts, "în pregătire", both `bg-bg-sunken text-fg-muted`; `text-caption`, `rounded-full`), then `text-title`, description, then "Ce vei învăța" (from `overview`), then the prose at `--content-width`. The breadcrumb shows only below `lg`, where the sidebar is hidden.
- **Right: "Pe această pagină" TOC**, sticky, from `xl`. Below `xl` it's a collapsible box above the body.
- **End of the lesson: `LessonNav`**: two cards after the body, "Lecția anterioară" on the left and "Lecția următoare" on the right, each a compact card (`px-4 py-3`, ≥ 44 px tall) with a small round arrow (`size-9`). On the last item the next card says "Înapoi la curs". There is no floating bar and no "Mark complete" button: **clicking the next card marks the current page complete**. Quizzes are the exception: they complete by passing. Drafts never count.

**Quiz** — One question per card, all on one page; answer options are full-width rows (≥ 44 px), selected = accent ring, after checking = success/danger with icon and the explanation below. Score summary at the end with "Reia" and a link back to the lessons for wrong answers.

**Practice exam** — Start screen (number of items, time limit, pass mark, past attempts), then the runner: timer in a sticky material bar under the header, questions as numbered cards on one page ("Întrebarea 2 din 4"), submit button at the end with the answered count. Results list every item with the right answer and, where possible, a link to the lesson that teaches it. (How the exam behaves is Chief Academic's; how it looks is this doc's.)

**Lab / individual work** — Lesson layout plus a checklist (`Checklist`) whose state is saved in progress.

## 7. Lesson component vocabulary

Use the simplest component that does the job. Order of preference: prose → `Figure` → `Example` → `Stepper` → `Scene` → course instrument.

| Need | Component | Notes |
|---|---|---|
| A definition, a key fact, a trap, a slide mistake | `Callout kind="def" \| "key" \| "note" \| "warn" \| "slide-erratum"` | At most ~1 per screen. `slide-erratum` must state the slide's value, the correct value, and come from tested code. |
| A worked example with numbers | `Example title="…"` | Auto-numbered "Exemplu N". Put the solution steps inside, not after. |
| Answer the reader should try first | `Solution` (collapsed) | Inside `Example` or after a `## Sarcină` task. |
| A picture | `Figure caption="…" description="…"` | Original SVG only, tokens for colour, `description` is the alt text. Auto-numbered "Figura N". |
| An algorithm with several states | `Stepper` with `<Step title values>` or `steps={fn()}` | Values computed by tested `lib/` code. Always renders the full table too. Prefer over a GIF or a long list of equations. |
| Who sends what to whom (protocols, attacks) | `Scene beats=[…]` | Fixed cast Alice / Bob / Eva; relabel with `names={{ bob: "Serverul" }}`, never draw new characters. 3–8 beats, captions carry the meaning (shown as "Pasul N din M"). `send.seenBy` pauses the envelope at the watcher and shows what they read. |
| Ciphertext, bits, hex, keys | `Ct value="…" group={4} highlight="0-3"` | `block` for long values. Never put bit strings in plain text or `code`. |
| Rows of bits or hex bytes combined by an operator (XOR, OTP, LFSR, DES/AES blocks, padding, avalanche) | `BitGrid rows=[{label, value, op?, result?, highlight?, tone?}] format wrap diff spans` | Display only: values from tested `lib/`. Labels stay sticky while a long row scrolls. Spec: issue #33. |
| A table of letters (Playfair, Polybius, transposition, tabula recta, AES state) | `LetterGrid cells cols colHeaders rowHeaders marks notes` | Display only. Marks: `cells`, `rect`, `row`, `col` with a `tone`; 0-based `[row, col]`. Spec: issue #34. |
| A number in a base | `Num base={2}` | |
| A display equation that is referenced | `Eq` | Auto-numbered (1), (2). Inline math stays `$…$`. |
| A wide table | `Table` (or a Markdown table) | Scrolls horizontally on phones. |
| Knowledge check | `Check q="quiz-id#question-id"` | 1–3 in `## Verifică-te`. |
| Code the reader should run and change | `PhpSandbox` | One idea each, up to ~25 lines except for a full project. Mark the lines that matter. The run button is the one filled button; result tabs are a segmented control. |
| Code the reader should write | `PhpExercise` | Task above, code, checks with expected and received values, solution collapsed below. |
| Something only this course needs (DES round, AES state) | Course instrument in `content/courses/<id>/components` | Must use tokens, `pressable`, keyboard access, reduced-motion fallback, and logic in tested `lib/`. If two courses need it, file a `design` issue to promote it. |

Live examples of every shared component: `/dev/components/`.

## 8. Checklist before merging UI or a lesson

- [ ] 1280 and 390 px, light and dark: nothing overflows, nothing clipped, no horizontal page scroll.
- [ ] Tokens only; no raw colours; SVG follows dark mode.
- [ ] Keyboard: every control reachable, visible focus ring, sensible order.
- [ ] Reduced motion: no movement, autoplay off, content still complete.
- [ ] Touch targets ≥ 44 px; buttons have `pressable`.
- [ ] Static fallback readable without JavaScript and in print.

## 9. Decisions log

Design decisions that someone could re-argue get a record in `docs/decisions/` and a line here.

- 2026-12-10: lesson pages use Odin's three columns (sidebar · lesson · TOC); the header scrolls away there (owner, PR #48).
- 2026-12-10: no "Mark complete" button; the Next card marks a page done, quizzes complete by passing (owner, PR #49).
- 2026-12-10: Scenes never autoplay; they wait for the reader (owner, PR #53).
- 2026-12-10: manual theme choice via `data-theme`; dark rules key on both the media query and the attribute (PR #56).
- 2026-12-10: home gets a short hero above the catalog; courses get original token-drawn covers (`cover` in `course.yaml`, generated fallback); Despre is rebuilt around an illustration; the lens is the visual signature (owner request via CEO).
- 2026-12-10: link previews: a light site image with the lens, one image per course built from its title, attribution and cover; lessons reuse the course image (owner request via CEO).
- 2026-12-10: home (`/`) and catalog (`/ro/`) are separate pages: home is the landing page with a teaser card, the catalog has its own title, heading and link preview; no URL changed (owner request via CEO).
- 2026-12-10: SF Pro (system font) on Apple platforms, self-hosted Inter elsewhere; the lesson sidebar's top block is static and only its module list scrolls, with no visible scrollbar (owner).
- 2026-12-22: runnable code looks like one object: file tabs, code, actions, result. The static highlighted code is replaced in place by the editor, so nothing jumps ([0001](decisions/0001-php-in-the-browser.md)).

## 10. State and open work

For the next Chief Design session. Open `design` issues: #19 table scroll hint (p2), #35 FlowDiagram and #36 ProtocolDiagram shared components (p2, requested by Cryptography), #21 mobile TOC disclosure, #22 exam input placeholder and targets, #23 catalog card before start + footer (p3). For #23, the footer copy (licence, GitHub, Despre) stays a placeholder until the CEO sends it.

How this chief worked: settle a component's API in an issue comment first, then one worker per issue; workers never touch `globals.css` in parallel; merge only after CI passes (a loop that merged on a failing check once turned `main` red).
