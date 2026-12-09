import { describe, expect, it } from "vitest";
import { courseComponents } from "./course-components";
import { validateContent } from "./validate";

/** The real content/ tree must always pass content:check. */
describe("repository content", () => {
  it("has no errors", async () => {
    const registered = Object.fromEntries(Object.entries(courseComponents).map(([k, v]) => [k, Object.keys(v)]));
    const { issues } = await validateContent({ courseComponents: registered });
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
  });
});
