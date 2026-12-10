# Clar organization: how sessions work together

Clar is built by Claude sessions organized like a small company. This file says who owns what, who decides what, and how work moves. Every session reads it at start, after `CLAUDE.md`.

## Why it looks like this

- **Context is the scarce resource.** Few long-lived managers, many short-lived workers. No layer re-reads what another layer already knows.
- **Sessions forget; the repo doesn't.** Every chief keeps its knowledge in a doc it owns. A chief whose context fills up is replaced by a fresh session that reads that doc.
- **One worker, one task, one PR.** Workers are archived after merge.

## Structure

```
CEO ─ vision, principles, priorities, cross-domain and outward-facing decisions
├── CTO ─ platform
├── Chief Design ─ app UX and visual system
└── Chief Academic ("Dean") ─ how courses teach
     └── Course Lead (one per course)
          └── module workers
```

Each chief and Course Lead starts its own workers, reviews their PRs (`/code-review`) and merges them.

## Roles

| Role | Owns (paths) | Owns (doc) | Decides | Model |
|---|---|---|---|---|
| **CEO** | — | `docs/ORG.md`, principles in `docs/ARCHITECTURE.md` §1 | Priorities, principles, anything crossing two domains, going public, licensing, professors, new courses | Opus |
| **CTO** | `src/content`, `src/progress`, `src/app` routing, `scripts/`, CI, deploy, `next.config.*`, dependencies | `docs/ARCHITECTURE.md` (§2 onward) | Stack, schemas, routes, progress format, build and validation | Opus |
| **Chief Design** | `src/components/ui`, `src/components/mdx`, `src/app/globals.css`, design tokens, the `/dev/components` showcase | `docs/DESIGN.md` | Look, motion, layout, app UX flows, the shared lesson component vocabulary. Always works with the `apple-design` skill | Opus |
| **Chief Academic** | `src/assess` (behavior and question types), lesson layout rules | `docs/AUTHORING.md`, `docs/PEDAGOGY.md` | Lesson standards (practical first, theory where it's the point), quiz and exam quality, course structure, accepting a course as done | Opus |
| **Course Lead** | `content/courses/<id>/` | `docs/courses/<id>.md`: module plan, sources list (names only), slide errata, status | Module plan and order, what becomes a visual or instrument, exam-accuracy calls within that course | Opus |
| **Worker** | Only the files its task names | — | Nothing beyond its task; raises questions to whoever started it | Sonnet for mechanical tasks, Opus for course content and instruments |

When paths overlap (for example a course instrument that needs a new shared component), the owner of the path decides; the requester files an issue.

## How work moves

1. **Queue: GitHub Issues** on `v3sker/clar`, labeled by domain: `platform`, `design`, `academic`, `course:<id>`. The CEO sets priority with `p1` / `p2` / `p3`.
2. **Direct requests across the tree are allowed.** A Course Lead that needs a component files a `design` issue itself; it doesn't route through Chief Academic.
3. **Workers:** a fresh session in its own worktree, with a brief that names the issue, the files, and what done looks like. It opens one PR that closes the issue.
4. **Merge: one reviewer.** The owning chief or Course Lead reviews and merges once CI passes (`main` is protected: nothing merges without green CI). Another chief reviews only when the PR changes that chief's owned doc or code paths; content-only PRs never need the CTO.
5. **Decisions:** anything that changes a contract or that someone could reasonably re-argue gets a short record in `docs/decisions/NNNN-title.md` (context, decision, consequences) and a line in the owning doc.

## Lean mode (default)

Tokens are the budget. These rules override anything above that would cost more.

- **Chiefs sleep by default.** The CTO, Chief Design and Chief Academic are archived when they have no running work. The CEO (or the owner) starts a fresh one from its owned doc when its labels have priority work. Only Course Leads in production stay awake.
- **No acknowledgement-only messages.** A session messages another only to hand over work, ask a question it can't answer itself, or report something done or blocked. "Noted", "thanks", "already done" are never sent.
- **Report on GitHub, not in chat.** Results go on the issue or PR. Up the tree: one line plus a link, only when done or blocked. The CEO isn't notified of routine merges.
- **Small workers.** A worker's task fits in a short session: at most 2–3 lessons, or one quiz/problems page, or one component. Big deliverables (a whole module) are split into several issues.
- **Read only what the task needs.** Workers read `CLAUDE.md` and the one-page brief for their kind of work (for course content: `docs/courses/WORKER_BRIEF.md`), not every doc. They open other docs only for the section they need.
- **Source digests.** A Course Lead extracts, once per module, the slide ranges, problems and numbers that matter into a digest in its scratch space (never committed, like the PDFs) and hands each worker only its part.
- **Verify cheaply.** Check pages with text/accessibility reads while working; take screenshots only for a final check, one per page and width.
- **Model per task.** Opus for course content and instruments (accuracy); Sonnet for fixes, refactors, components, tests and docs.

## Escalation to the CEO

Escalate, with options and a recommendation, when a decision:
- changes a principle in `docs/ARCHITECTURE.md` §1 or this file;
- needs two chiefs to agree and they don't;
- is outward-facing: making something public, licensing, contacting professors, adding a course;
- costs a lot to undo: renaming published slugs, changing the progress format, replacing a dependency the platform rests on.

Everything else is decided by the owner and reported.

## Reporting

- Up the tree: **one line plus a link** (PR, issue or decision record), only when done or blocked. The CEO doesn't read code.
- A chief's status lives in its doc and in its open issues, not in chat.

## Lifecycle

- **Chiefs** are started when their labels have priority work and archived when they have none (see Lean mode). Before archiving, a chief makes sure its owned doc is current, so a fresh session can take over from it.
- **Course Leads** live as long as their course is in production. Source PDFs are given to the Course Lead by the owner, kept in its scratch space, and never committed (`CLAUDE.md`).
- **Workers** are archived after their PR merges.

## Starting a chief

A chief session's brief is short: its role row from this file, its owned doc, the current `p1` issues in its labels, and the instruction to read `CLAUDE.md`, `docs/ORG.md` and `docs/ARCHITECTURE.md` first. A chief whose doc doesn't exist yet writes it as its first PR.
