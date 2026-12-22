import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { RUNTIME_DIR } from "../../scripts/php-runtime.mjs";
import { parseFence, parseMarks } from "./fences";
import { PHP_RUNTIME_URL } from "./runtime";

describe("PHP runtime", () => {
  it("is loaded from the folder the build copies it to, named after the installed version", () => {
    expect(PHP_RUNTIME_URL.startsWith(`/${RUNTIME_DIR}/`)).toBe(true);
    expect(RUNTIME_DIR.endsWith(JSON.parse(fs.readFileSync("node_modules/php-wasm/package.json", "utf8")).version)).toBe(true);
  });
});

describe("code fences", () => {
  it("reads the role of each file", () => {
    expect(parseFence("php", "index.php {2}", "x")).toMatchObject({ role: "file", name: "index.php" });
    expect(parseFence("text", "output", "x")).toMatchObject({ role: "output" });
    expect(parseFence("php", "solution:app/f.php", "x")).toMatchObject({ role: "solution", name: "app/f.php" });
    expect(parseFence("yaml", "tests", "x")).toMatchObject({ role: "tests" });
  });
  it("expands marked lines", () => {
    expect([...parseMarks("index.php {1,3-5}")]).toEqual([1, 3, 4, 5]);
    expect(parseMarks("index.php").size).toBe(0);
  });
});
