import { describe, expect, it } from "vitest";
import { findDiagnostics, headerValue, PhpBrowser, resolveUrl } from "./browser";
import { checksSchema, runChecks, visibleText } from "./checks";
import { extractPhpBlocks } from "./extract";
import { createNodeRunner } from "./node";

const run = createNodeRunner();
const page = (files: Record<string, string>, root?: string) => new PhpBrowser(run, files, root);

describe("one request", () => {
  it("runs PHP mixed with HTML and Romanian letters", async () => {
    const { final } = await page({ "index.php": '<p>Total: <?= 120 * 2 ?> lei, ț ș ă</p>' }).visit({ url: "/" });
    expect(final).toMatchObject({ status: 200, body: "<p>Total: 240 lei, ț ș ă</p>" });
  });

  it("fills $_GET, $_POST and $_SERVER like a web server, arrays included", async () => {
    const b = page({ "form.php": '<?php echo json_encode([$_GET, $_POST, $_SERVER["REQUEST_METHOD"], $_SERVER["REQUEST_URI"]]);' });
    const { final } = await b.visit({ method: "POST", url: "/form.php?a=1", form: [["nume", "Ana & Ion"], ["limbi[]", "ro"], ["limbi[]", "en"]] });
    expect(JSON.parse(final.body)).toEqual([{ a: "1" }, { nume: "Ana & Ion", limbi: ["ro", "en"] }, "POST", "/form.php?a=1"]);
  });

  it("reports the line of an error in the student's file", async () => {
    const parse = await page({ "index.php": "<?php\n$a = 1\necho $a;" }).visit({ url: "/" });
    expect(findDiagnostics(parse.final.body)).toMatchObject([{ level: "error", label: "Parse error", file: "index.php", line: 3 }]);
    const warn = await page({ "index.php": '<?php\necho "x";\necho $nope;' }).visit({ url: "/" });
    expect(findDiagnostics(warn.final.body)).toMatchObject([{ level: "warning", message: "Undefined variable $nope", line: 3 }]);
    const type = await page({ "index.php": '<?php\nfunction f(int $x) {}\nf("abc");' }).visit({ url: "/" });
    expect(findDiagnostics(type.final.body)).toMatchObject([{ level: "error", label: "Fatal error", file: "index.php" }]);
  });

  it("404 for a missing file, static files as they are, document root", async () => {
    const b = page({ "public/index.php": "<?php require __DIR__ . '/../app/f.php'; echo f();", "public/s.css": "p{}", "app/f.php": "<?php function f() { return 'ok'; }" }, "public");
    expect((await b.visit({ url: "/" })).final.body).toBe("ok");
    expect((await b.visit({ url: "/app/f.php" })).final.status).toBe(404);
    expect((await b.visit({ url: "/s.css" })).final.headers).toEqual(["Content-Type: text/css"]);
  });

  it("has the string functions the course uses", async () => {
    const { final } = await page({ "index.php": '<?php echo mb_strlen("Chișinău"), "|", strlen("Chișinău"), "|", mb_strtoupper("ș");' }).visit({ url: "/" });
    expect(final.body).toBe("8|10|Ș");
  });
});

describe("state between requests", () => {
  it("keeps a session through its cookie, also when the script ends with exit", async () => {
    const b = page({ "index.php": '<?php session_start(); $_SESSION["v"] = ($_SESSION["v"] ?? 0) + 1; echo $_SESSION["v"]; exit;' });
    const first = await b.visit({ url: "/" });
    expect(headerValue(first.final.headers, "Set-Cookie")).toMatch(/^PHPSESSID=/);
    const second = await b.visit({ url: "/" });
    expect([first.final.body, second.final.body]).toEqual(["1", "2"]);
    expect(Object.values(b.sessionData)).toEqual([{ v: 2 }]);
  });

  it("follows redirects and records each exchange", async () => {
    const b = page({ "a.php": '<?php setcookie("tema", "dark", ["path" => "/", "samesite" => "Lax"]); header("Location: b.php", true, 303); exit;', "b.php": '<?= $_SERVER["REQUEST_METHOD"], $_COOKIE["tema"] ?>' });
    const v = await b.visit({ method: "POST", url: "/a.php", form: [["x", "1"]] });
    expect(v.exchanges.map((e) => [e.method, e.status])).toEqual([["POST", 303], ["GET", 200]]);
    expect(v.final.body).toBe("GETdark");
  });

  it("deletes cookies and keeps files PHP wrote until the source changes", async () => {
    const b = page({ "index.php": '<?php setcookie("a", "1");', "del.php": '<?php setcookie("a", "", ["expires" => time() - 3600]); file_put_contents("n.json", "[1]");' });
    await b.visit({ url: "/" });
    expect(b.cookies.get("a")?.value).toBe("1");
    await b.visit({ url: "/del.php" });
    expect(b.cookies.size).toBe(0);
    expect(b.written()).toEqual({ "n.json": "[1]" });
    b.setSources({ "index.php": "x", "del.php": "y" });
    expect(b.files).toEqual({ "index.php": "x", "del.php": "y", "n.json": "[1]" });
  });

  it("sandboxes do not see each other", async () => {
    await page({ "index.php": '<?php file_put_contents("s.txt", "1"); const A = 1;' }).visit({ url: "/" });
    expect((await page({ "index.php": '<?php var_dump(file_exists("s.txt"), defined("A"));' }).visit({ url: "/" })).final.body).toBe("bool(false)\nbool(false)\n");
  });
});

describe("checks", () => {
  const files = { "index.php": "<?php function dublu(int $n): int { return $n * 2; } $x = 5; echo 'salut';" };
  const check = (c: object[]) => runChecks(run, files, checksSchema.parse(c), { entry: "index.php" });

  it("compares expressions in the script's scope", async () => {
    const r = await check([{ name: "a", call: "dublu(4)", equals: "8" }, { name: "b", call: "$x", equals: "'5'" }, { name: "c", call: "lipsa()", equals: "1" }]);
    expect(r.results.map((x) => x.passed)).toEqual([true, false, false]);
    expect(r.results[1]).toMatchObject({ expected: "'5'", actual: "5" });
    expect(r.results[2].actual).toContain("undefined function lipsa()");
  });
  it("looks at responses", async () => {
    const r = await check([{ name: "a", output: "salut" }, { name: "b", contains: "pa" }, { name: "c", lacks: "salut" }, { name: "d", status: 200 }]);
    expect(r.results.map((x) => x.passed)).toEqual([true, false, false, true]);
  });
  it("rejects a check that expects nothing", () => {
    expect(checksSchema.safeParse([{ name: "a" }]).success).toBe(false);
  });
});

it("visible text and URLs", () => {
  expect(visibleText("<p>a &lt;b&gt;</p>\n<p>c</p>")).toBe("a <b> c");
  expect(resolveUrl("/a/b.php?x=1", "c.php")).toBe("/a/c.php");
  expect(resolveUrl("/a/b.php?x=1", "?y=2")).toBe("/a/b.php?y=2");
});

it("extracts sandboxes from MDX", async () => {
  const { blocks, snippets } = await extractPhpBlocks('<PhpSandbox title="T" page>\n\n```php a.php\n<?php $a = 1; echo "$a $b";\n```\n\n```text output\n1\n```\n\n</PhpSandbox>\n\n```php\necho 1;\n```\n');
  expect(blocks).toMatchObject([{ component: "PhpSandbox", attributes: { title: "T", page: true }, entry: "a.php", output: "1" }]);
  expect(snippets).toEqual([{ line: 13, code: "echo 1;" }]);
});
