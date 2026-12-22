# 0001: PHP runs in the reader's browser

2026-12-22. Context: the PHP course (`web-development-php`), where the owner asked for practical demonstrations, code sandboxes and tests that include code.

**Decision.** Run PHP 8.3 compiled to WebAssembly (`php-wasm` 0.2.0, dual-licensed; we use it under Apache-2.0 and ship its LICENSE and NOTICE) in a Web Worker, served from our own `/php/` folder. Edit with CodeMirror 6. Both load only when a reader runs or edits something.

**Why not the alternatives**

- *A server that runs code:* breaks the static, free hosting and means executing strangers' code.
- *An embedded third-party sandbox:* sends readers to another company, breaks when it changes, and cannot be tested in CI.
- *A PHP interpreter written in JavaScript, or fake output:* would teach differences from real PHP.

**Consequences**

- First run downloads about 3 MB (compressed). Later runs are immediate. The page itself is readable without it.
- The same engine runs in Vitest, so every example, solution and "what does this print" answer in the course is checked in CI.
- No database or network inside the sandbox. A future MySQL module needs another decision (SQLite is a candidate).
- `mb_*` functions are missing from this build; `src/php/prelude.ts` supplies the ones the course uses.
- The version is part of the URL (`/php/8.3-0.2.0/`), so browsers never mix versions. Upgrading: change the package, `scripts/php-runtime.mjs` and `src/php/runtime.ts`; a test compares them.
- The host must serve `.wasm` as `application/wasm`.
