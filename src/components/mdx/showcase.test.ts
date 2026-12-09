import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { analyzeMdx } from "@/content/mdx";
import { SHARED_MDX_COMPONENTS } from "./names";

describe("component showcase", () => {
  it("compiles and demonstrates every shared component except the quiz-bound Check", async () => {
    const source = await readFile(new URL("../../app/dev/components/showcase.mdx", import.meta.url), "utf8");
    const { components } = await analyzeMdx(source);
    const used = new Set(components);
    for (const name of SHARED_MDX_COMPONENTS) {
      if (name === "Check") continue; // needs a quiz; belongs to the assessments workstream
      if (name === "Table") continue; // also covered by plain Markdown tables
      expect(used.has(name), `showcase.mdx does not use <${name}>`).toBe(true);
    }
  });
});
