/**
 * Runs the whole course: every sandbox, exercise and code question goes
 * through the same PHP 8.3 build that the reader's browser uses.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import YAML from "yaml";
import { quizSchema } from "@/content/schema";
import { findDiagnostics, PhpBrowser } from "@/php/browser";
import { runChecks } from "@/php/checks";
import { extractPhpBlocks } from "@/php/extract";
import { createNodeRunner } from "@/php/node";
import { order, TRACES } from "./trace";

const run = createNodeRunner();
const modules = path.join(import.meta.dirname, "../modules");
const all = fs.readdirSync(modules, { recursive: true, encoding: "utf8" }).sort();
const lines = (s: string) => s.replace(/[ \t]+$/gm, "").trim();

/** `error` on a sandbox says it is meant to fail; it must then really fail. */
describe.each(all.filter((f) => f.endsWith(".mdx")))("%s", async (file) => {
  const { blocks, snippets } = await extractPhpBlocks(matter(fs.readFileSync(path.join(modules, file), "utf8")).content);
  if (!blocks.length && !snippets.length) it("has no PHP", () => {});

  it.each(blocks.map((b) => [b.line, b] as const))("sandbox at line %i", async (_, b) => {
    const root = typeof b.attributes.root === "string" ? b.attributes.root : "";
    const url = typeof b.attributes.url === "string" ? b.attributes.url : `/${root ? b.entry.slice(root.length + 1) : b.entry}`;
    const { final } = await new PhpBrowser(run, b.files, root).visit({ url });
    const problems = findDiagnostics(final.body);
    if (b.attributes.error) expect(problems, "meant to fail").not.toEqual([]);
    else if (!b.checks) expect(problems).toEqual([]);
    if (b.output !== undefined) expect(lines(final.body)).toBe(lines(b.output));
    if (b.checks) {
      expect(Object.keys(b.solution), "exercise without a solution").not.toEqual([]);
      const solved = await runChecks(run, { ...b.files, ...b.solution }, b.checks, { root, entry: b.entry });
      expect(solved.results.filter((r) => !r.passed)).toEqual([]);
      expect((await runChecks(run, b.files, b.checks, { root, entry: b.entry })).passed, "the starter already passes").toBe(false);
    }
  });

  it.each(snippets.map((s) => [s.line, s.code] as const))("snippet at line %i is valid PHP", async (_, code) => {
    const php = `<?php try { token_get_all(base64_decode('${Buffer.from(code.includes("<?") ? code : `<?php\n${code}`).toString("base64")}'), TOKEN_PARSE); echo 'ok'; } catch (ParseError $e) { echo $e->getMessage(); }`;
    expect((await new PhpBrowser(run, { "index.php": php }).visit({ url: "/" })).final.body).toBe("ok");
  });
});

describe.each(all.filter((f) => f.endsWith("quiz.ro.yaml")))("%s", (file) => {
  const quiz = quizSchema.parse(YAML.parse(fs.readFileSync(path.join(modules, file), "utf8")));
  it.each(quiz.questions.map((q) => [q.id, q] as const))("%s", async (_, q) => {
    if (q.type === "code") {
      const check = (source: string) => runChecks(run, { [q.file]: source }, q.tests, { entry: q.file });
      expect((await check(q.solution)).results.filter((r) => !r.passed)).toEqual([]);
      expect((await check(q.starter)).passed, "the starter already passes").toBe(false);
    }
    // `output`-tagged questions ask what the code prints: the accepted answer is PHP's.
    if (q.tags.includes("output")) {
      const { final } = await new PhpBrowser(run, { "index.php": q.code!.includes("<?") ? q.code! : `<?php\n${q.code}` }).visit({ url: "/" });
      const answer = q.type === "single" ? q.options[q.answer].replaceAll("`", "") : q.type === "numeric" ? String(q.answer) : q.type === "text" ? [q.answer].flat()[0] : undefined;
      expect(lines(final.body)).toBe(answer);
    }
  });
});

describe("numbers drawn by the course's components", () => {
  it.each(Object.entries(TRACES))("trace %s prints what PHP prints", async (_, t) => {
    const { final } = await new PhpBrowser(run, { "index.php": `<?php\n${t.code}` }).visit({ url: "/" });
    expect(t.steps.at(-1)!.output).toBe(final.body);
    const n = t.code.split("\n").length;
    for (const s of t.steps) expect(s.line).toBeLessThanOrEqual(n);
  });
  it("the shop order of slides 67–69", () => {
    expect(order(120, 3)).toEqual({ subtotal: 360, percent: 10, discount: 36, afterDiscount: 324, delivery: 50, total: 374 });
    expect(order(100, 3).percent).toBe(10); // exactly at the threshold
    expect(order(120, 5)).toMatchObject({ afterDiscount: 540, delivery: 0 });
  });
});

describe("slide errata", () => {
  it("Tema 2, slide 18: `oras[...]` without $ is an error", async () => {
    const { final } = await new PhpBrowser(run, { "index.php": '<?php $oras = ["nume" => "Bălți"]; ?><td><?= oras["nume"] ?></td>' }).visit({ url: "/" });
    expect(final.body).toContain('Undefined constant "oras"');
  });
});

describe("the finished login app does what the lesson's scenario table says", async () => {
  const { blocks } = await extractPhpBlocks(matter(fs.readFileSync(path.join(modules, "04-state-and-sessions/protected-pages.ro.mdx"), "utf8")).content);
  const files = blocks[0].files;
  const signIn = async (login: string, password: string) => {
    const b = new PhpBrowser(run, files, "public");
    const form = (await b.visit({ url: "/login.php" })).final.body;
    const csrf = /name="csrf" value="([^"]+)"/.exec(form)![1];
    const before = b.cookies.get("PHPSESSID")!.value;
    const v = await b.visit({ url: "/login.php", method: "POST", form: [["login", login], ["password", password], ["csrf", csrf]] });
    return { b, v, before };
  };
  it("guests go to the login page and storage is not served", async () => {
    const b = new PhpBrowser(run, files, "public");
    expect((await b.visit({ url: "/account.php" })).final.url).toBe("/login.php");
    expect((await b.visit({ url: "/storage/users.json" })).final.status).toBe(404);
  });
  it("a wrong password signs nobody in", async () => {
    const { v, b } = await signIn("anna", "gresit");
    expect(v.final.body).toContain("Nume de utilizator sau parolă incorectă.");
    expect((await b.visit({ url: "/account.php" })).final.url).toBe("/login.php");
  });
  it("anna gets in with a new session id, 403 on admin, and out again", async () => {
    const { b, v, before } = await signIn("anna", "caiet-albastru");
    expect(v.final.body).toContain("Salut, anna!");
    expect(b.cookies.get("PHPSESSID")!.value).not.toBe(before);
    expect((await b.visit({ url: "/admin.php" })).final.status).toBe(403);
    const csrf = /name="csrf" value="([^"]+)"/.exec(v.final.body)![1];
    expect((await b.visit({ url: "/logout.php" })).final.status).toBe(403);
    expect((await b.visit({ url: "/logout.php", method: "POST", form: [["csrf", csrf]] })).final.url).toBe("/login.php");
    expect((await b.visit({ url: "/account.php" })).final.url).toBe("/login.php");
  });
  it("admin sees the accounts", async () => {
    const { b } = await signIn("admin", "munte-verde");
    expect((await b.visit({ url: "/admin.php" })).final.body).toContain("anna: user");
  });
});
