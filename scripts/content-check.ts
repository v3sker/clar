/**
 * npm run content:check — ARCHITECTURE.md §6.
 * Validates content/ and runs the courses' lib/ tests. Exit code 1 on any error;
 * warnings (including the assessment lints in src/content/lint-assess.ts) are
 * printed but never change the exit code.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { courseComponents } from "@/content/course-components";
import { validateContent } from "@/content/validate";

const registered = Object.fromEntries(Object.entries(courseComponents).map(([k, v]) => [k, Object.keys(v)]));
const { index, issues } = await validateContent({ courseComponents: registered });

const errors = issues.filter((i) => i.level === "error");
const warnings = issues.filter((i) => i.level === "warning");
for (const w of warnings) console.warn(`warn   ${w.file}: ${w.message}`);
for (const e of errors) console.error(`error  ${e.file}: ${e.message}`);

const items = index.courses.reduce((n, c) => n + c.modules.reduce((m, mod) => m + mod.items.length, 0), 0);
console.log(`\n${index.courses.length} course(s), ${items} item(s): ${errors.length} error(s), ${warnings.length} warning(s)`);
if (errors.length) process.exit(1);

// Course lib/ tests: the professor's worked examples and official test vectors.
const libDirs = index.courses.map((c) => path.join(c.dir, "lib")).filter((d) => fs.existsSync(d));
if (libDirs.length && !process.argv.includes("--skip-lib-tests")) {
  console.log(`\nRunning course lib tests (${libDirs.length} course(s))…`);
  const r = spawnSync("npx", ["vitest", "run", ...libDirs.map((d) => path.relative(process.cwd(), d))], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
