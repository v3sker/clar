/**
 * Automatic checks for PHP exercises: authored as YAML (in a lesson's
 * `PhpExercise` or a quiz question of type `code`), run by the same code in the
 * reader's browser and in the test suite.
 */
import { z } from "zod";
import { headerValue, PhpBrowser, type Visit } from "./browser";
import { PhpTimeoutError, type FileMap, type RunPhp } from "./types";

const scalar = z.union([z.string(), z.number()]).transform(String);
const list = z.union([z.string(), z.array(z.string())]).transform((v) => (Array.isArray(v) ? v : [v]));

const step = z.object({ url: z.string().default("/index.php"), post: z.record(z.string(), z.union([scalar, z.array(scalar)])).optional() }).strict();

export const checkSchema = z
  .object({
    /** What is being checked, in the student's words. */
    name: z.string().min(1),
    /** Files that replace the student's for this check (other input data). */
    files: z.record(z.string(), z.string()).default({}),

    /** Evaluate a PHP expression after the script ran, in its scope… */
    call: z.string().optional(),
    /** …and compare it (===, floats with a small tolerance) with this PHP expression. */
    equals: z.string().optional(),
    /** File included before `call`; default: the sandbox's first file. */
    include: z.string().optional(),

    /** Or send requests (cookies and sessions carry over) and look at the last response. */
    url: z.string().optional(),
    post: step.shape.post,
    steps: z.array(step).optional(),
    contains: list.default([]),
    lacks: list.default([]),
    /** Whole output, with whitespace collapsed. */
    output: z.string().optional(),
    status: z.number().int().optional(),
    /** Location of the first response (redirects are not followed when set). */
    location: z.string().optional(),
    /** A cookie that must exist afterwards; `name` or `name=value`. */
    cookie: z.string().optional(),
  })
  .strict()
  .refine((c) => (c.call === undefined) === (c.equals === undefined), "`call` and `equals` go together")
  .refine((c) => c.call !== undefined || c.contains.length || c.lacks.length || c.output !== undefined || c.status !== undefined || c.location !== undefined || c.cookie !== undefined, "the check expects nothing");
export type Check = z.infer<typeof checkSchema>;
export const checksSchema = z.array(checkSchema).min(1);

export type CheckResult = {
  name: string;
  passed: boolean;
  /** What was wrong, as label → value pairs, shown in monospace. */
  expected?: string;
  actual?: string;
};

export type ChecksRun = { passed: boolean; results: CheckResult[] };

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** Visible text of a page, roughly: tags out, basic entities decoded. */
export const visibleText = (html: string) =>
  squash(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

const TEST_FILE = "__clar_check.php";
const MARK = "\u001e";

export async function runChecks(run: RunPhp, files: FileMap, checks: Check[], opts: { root?: string; entry: string }): Promise<ChecksRun> {
  const results: CheckResult[] = [];
  for (const check of checks) {
    try {
      results.push(check.call !== undefined ? await runCall(run, files, check, opts) : await runHttp(run, files, check, opts));
    } catch (e) {
      if (!(e instanceof PhpTimeoutError)) throw e;
      results.push({ name: check.name, passed: false, actual: `Scriptul nu s-a oprit în ${e.seconds} secunde. Ai o buclă infinită?` });
      break; // every further check would wait as long
    }
  }
  for (const c of checks.slice(results.length)) results.push({ name: c.name, passed: false });
  return { passed: results.every((r) => r.passed), results };
}

async function runCall(run: RunPhp, files: FileMap, check: Check, opts: { root?: string; entry: string }): Promise<CheckResult> {
  const include = check.include ?? opts.entry;
  // The marker separates whatever the script printed from the verdict.
  const program =
    `<?php ob_start(); require __DIR__ . '/${include}'; ob_end_clean(); ` +
    `$__a = (${check.call}); $__e = (${check.equals}); ` +
    `$__ok = is_float($__a) && is_float($__e) ? abs($__a - $__e) < 1e-9 : $__a === $__e; ` +
    `echo "\\x1e", json_encode(['ok' => $__ok, 'a' => var_export($__a, true), 'e' => var_export($__e, true)], JSON_INVALID_UTF8_SUBSTITUTE);`;
  const b = new PhpBrowser(run, { ...files, ...check.files, [TEST_FILE]: program });
  const { final } = await b.visit({ url: `/${TEST_FILE}` });
  const at = final.body.lastIndexOf(MARK);
  if (at < 0) return { name: check.name, passed: false, actual: squash(cleanTrace(final.body)) || "(nicio valoare)" };
  const v = JSON.parse(final.body.slice(at + 1)) as { ok: boolean; a: string; e: string };
  return { name: check.name, passed: v.ok, expected: v.e, actual: v.a };
}

/** The harness's own frames mean nothing to the student. */
const cleanTrace = (s: string) => s.replace(/\nStack trace:[\s\S]*?thrown/g, "").replaceAll("/app/", "").replaceAll(TEST_FILE, "verificare");

async function runHttp(run: RunPhp, files: FileMap, check: Check, opts: { root?: string; entry: string }): Promise<CheckResult> {
  const b = new PhpBrowser(run, { ...files, ...check.files }, opts.root);
  const root = opts.root ? `${opts.root}/` : "";
  const entry = `/${opts.entry.startsWith(root) ? opts.entry.slice(root.length) : opts.entry}`;
  const steps = check.steps ?? [{ url: check.url ?? entry, post: check.post }];
  let visit!: Visit;
  for (const s of steps) {
    const form = s.post && Object.entries(s.post).flatMap(([k, v]): [string, string][] => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]]));
    visit = await b.visit({ url: s.url, ...(form ? { method: "POST", form } : {}) });
  }
  const first = visit.exchanges[0];
  const { final } = visit;
  const text = visibleText(final.body);
  const fail = (expected: string, actual: string): CheckResult => ({ name: check.name, passed: false, expected, actual });

  if (check.location !== undefined) {
    const got = headerValue(first.headers, "Location");
    if (got !== check.location) return fail(`Location: ${check.location}`, got ? `Location: ${got}` : "fără antet Location");
  }
  const status = check.location !== undefined ? first.status : final.status;
  if (check.status !== undefined && status !== check.status) return fail(`stare ${check.status}`, `stare ${status}`);
  if (check.cookie !== undefined) {
    const [name, value] = check.cookie.split("=", 2);
    const got = b.cookies.get(name);
    if (!got || (value !== undefined && got.value !== value)) return fail(`cookie ${check.cookie}`, got ? `${name}=${got.value}` : `fără cookie ${name}`);
  }
  if (check.output !== undefined && squash(final.body) !== squash(check.output)) return fail(squash(check.output), squash(final.body) || "(nimic)");
  for (const c of check.contains) if (!squash(final.body).includes(squash(c)) && !text.includes(squash(c))) return fail(`conține „${c}”`, text || "(nimic)");
  for (const c of check.lacks) if (squash(final.body).includes(squash(c))) return fail(`nu conține „${c}”`, squash(final.body));
  return { name: check.name, passed: true };
}
