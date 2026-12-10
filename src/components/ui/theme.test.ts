import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_KEY } from "./theme";

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");

/** Declarations of the token rule (the one setting --bg) with exactly this selector, normalised. */
function decls(selector: string): string[] {
  const bodies = css.split(`${selector} {`).slice(1).map((b) => b.slice(0, b.indexOf("}")));
  const body = bodies.find((b) => b.includes("--bg:"));
  expect(body, `token rule ${selector}`).toBeDefined();
  return body!
    .split(";")
    .map((d) => d.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

describe("theme", () => {
  it("system-dark and manual-dark token blocks stay identical", () => {
    const system = decls(':root:not([data-theme="light"])');
    const manual = decls(':root[data-theme="dark"]');
    expect(system.length).toBeGreaterThan(20);
    expect(manual.filter((d) => !d.startsWith("color-scheme"))).toEqual(system);
  });

  it("every prefers-color-scheme rule respects a manual Luminos choice", () => {
    const blocks = css.split("@media (prefers-color-scheme: dark)").slice(1);
    expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) expect(b.slice(0, b.indexOf("{", b.indexOf("{") + 1))).toContain(':not([data-theme="light"])');
  });

  it("init script sets only light or dark from storage", () => {
    const run = (stored: string | null, throws = false) => {
      const attrs: Record<string, string> = {};
      const localStorage = {
        getItem: (k: string) => {
          if (throws) throw new Error("blocked");
          return k === THEME_KEY ? stored : null;
        },
      };
      const document = { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
      new Function("localStorage", "document", THEME_INIT_SCRIPT)(localStorage, document);
      return attrs["data-theme"];
    };
    expect(run("dark")).toBe("dark");
    expect(run("light")).toBe("light");
    expect(run("system")).toBeUndefined();
    expect(run("<script>")).toBeUndefined();
    expect(run(null)).toBeUndefined();
    expect(run("dark", true)).toBeUndefined();
  });
});
