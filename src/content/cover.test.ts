import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkCoverSvg, prepareCoverSvg } from "./cover";
import { coverPattern } from "@/components/ui/cover-pattern";

const ok = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><rect width="10" height="10" fill="var(--accent)"/><path d="M0 0" stroke="currentColor"/></svg>';

describe("checkCoverSvg", () => {
  it("accepts a token-only drawing", () => expect(checkCoverSvg(ok)).toEqual([]));
  it("rejects scripts, handlers and links", () => {
    expect(checkCoverSvg(ok.replace("<rect", "<script>x</script><rect"))).not.toEqual([]);
    expect(checkCoverSvg(ok.replace("<rect", '<rect onclick="x()"'))).not.toEqual([]);
    expect(checkCoverSvg(ok.replace("<rect", '<use href="#a"/><rect'))).not.toEqual([]);
  });
  it("rejects hard-coded colours", () => {
    expect(checkCoverSvg(ok.replace("var(--accent)", "#0a66d8"))).not.toEqual([]);
    expect(checkCoverSvg(ok.replace("var(--accent)", "red"))).not.toEqual([]);
    expect(checkCoverSvg(ok.replace("var(--accent)", "rgb(0 0 0)"))).not.toEqual([]);
  });
  it("needs a 2:1 viewBox", () => {
    expect(checkCoverSvg(ok.replace("0 0 480 240", "0 0 100 100"))).not.toEqual([]);
    expect(checkCoverSvg(ok.replace(' viewBox="0 0 480 240"', ""))).not.toEqual([]);
  });
  it("marks the inlined cover decorative", () => expect(prepareCoverSvg(`<!-- c -->${ok}`)).toMatch(/^<svg aria-hidden="true"/));
});

describe("course covers in content/", () => {
  const root = path.join(process.cwd(), "content/courses");
  for (const course of fs.readdirSync(root)) {
    const file = path.join(root, course, "assets/cover.svg");
    if (!fs.existsSync(file)) continue;
    it(`${course}/assets/cover.svg passes`, () => expect(checkCoverSvg(fs.readFileSync(file, "utf8"))).toEqual([]));
  }
});

describe("coverPattern (fallback)", () => {
  it("is deterministic per slug and differs between slugs", () => {
    expect(coverPattern("a-course")).toEqual(coverPattern("a-course"));
    expect(coverPattern("a-course")).not.toEqual(coverPattern("another-course"));
  });
  it("marks a handful of cells", () => {
    const n = coverPattern("x").filter((c) => c.on).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(coverPattern("x").length / 2);
  });
});
