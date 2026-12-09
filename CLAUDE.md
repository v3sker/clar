# Clar

An open platform of clear, structured courses, by students for students. It starts with USM (Universitatea de Stat din Moldova) Moodle courses rebuilt from their PDFs, and also hosts courses written from scratch. Courses are organized like The Odin Project, with practical examples, visuals and interactive tools replacing needlessly abstract text.

**Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before any work.** It is the contract for structure, content format, routes and progress. If a change needs to break it, raise it with the owner first and update the doc in the same change.

**Read [docs/ORG.md](docs/ORG.md) too:** it says which role you are, what you own, who decides what, and how work moves (GitHub Issues, one worker per PR, escalation to the CEO).

## Rules that apply to every session

- **Stack:** Next.js (App Router, TypeScript), fully static export. Courses are MDX + YAML files under `content/`; no database. Progress lives in `localStorage` behind `ProgressStore`.
- **Slugs and URLs are English** (`/ro/cryptography/block-ciphers/des-round-function`); content is Romanian first, Russian later.
- **UI work:** load the `apple-design` skill first. Odin sets the structure; `apple-design` sets the look and motion.
- **Never commit Moodle source materials** (PDFs, extracted text, slide images). Work from them in a scratch folder; commit only the ported course.
- **Credit the professor** in every course (`course.yaml`: `professor`, `moodle`, `attribution`, `contributors`).
- **Never invent course facts or numbers.** Take them from the professor's materials or compute them in tested code (`content/courses/<id>/lib/*.test.ts`). When a slide has an error, compute the correct value, show it in a `slide-erratum` callout, and test it.
- **Practical first:** picture, story or worked example, then the rule. Keep abstract theory only where it is the point.
- **Original visuals only:** draw SVG yourself; don't copy slide illustrations or copyrighted images. No emoji icons.
- **Slugs are permanent** once published (progress is keyed by them); renames go through `content/redirects.yaml`.
- Run `npm run content:check` and the tests before finishing.
