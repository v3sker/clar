# Course: Dezvoltare Web Avansată (PHP) (`web-development-php`)

Module plan, sources (names only), errata and open questions. The course lives in `content/courses/web-development-php/`.

- **Professor:** not named in the materials we have. `course.yaml` uses a placeholder; replace it with the real name.
- **Moodle:** https://elearning.usm.md/course/view.php?id=8365, "Dezvoltarea WEB Avansată cu PHP (FR)"
- **Curriculum, year, semester, programme, exam format:** unknown, so left out. The practice exam is ours: 5 questions per Tema, untimed, pass at 50 %.

## Modules and sources

| # | Module | Moodle | Items |
|---|---|---|---|
| 1 | `php-basics` | Tema 1 | 9 lessons, quiz |
| 2 | `arrays-and-functions` | Tema 2, Lucrarea de laborator 1 | 8 lessons, quiz, lab |
| 3 | `http-and-forms` | Tema 3 (and T4 slide 29 for the redirect) | 8 lessons, quiz |
| 4 | `state-and-sessions` | Tema 4 | 9 lessons, quiz |

Each lesson's `sources` lists its slides. Tema 5 onward (databases and later topics) was not provided.

## Slide errata

| Slide | Says | Correct |
|---|---|---|
| Tema 2, 18 | `oras[...]`, without `$` | `$oras[...]`; without it PHP stops with "Undefined constant" (tested) |
| Tema 3, 42 | `<html lang="ru">` on a Romanian page | `lang="ro"` |
| Tema 4, 9 and 28 | `<html lang="ru">` on Romanian pages | `lang="ro"`; our examples do not repeat it |

## How it is tested

`lib/course.test.ts` runs every sandbox, starter, solution, snippet and `output` question on real PHP, and walks through the login app's scenarios. `e2e/php.spec.ts` does the same for a sample of them in a browser.

The passwords in the login lessons belong to invented accounts and are printed in the lesson on purpose.
