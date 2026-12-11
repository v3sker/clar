import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderInline } from "@/assess/inline";
import { renderMdx } from "./mdx";

/** Every class in KaTeX's HTML half, in document order. */
const classes = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);

describe("math", () => {
  // The page loads the stylesheet of the top-level `katex`, which quizzes also render with, while
  // MDX renders with the one `rehype-katex` resolves. If the two versions drift apart, class names
  // stop matching the stylesheet and subscripts, superscripts and \ne are misplaced.
  // Long timeout: the MDX pipeline loads Shiki on first use.
  it("renders the same KaTeX markup in lessons and in quizzes", { timeout: 30_000 }, async () => {
    const tex = "$E_{K^1} \\ne x_1^2 \\bmod 26$";
    const { content } = await renderMdx(tex, {});
    const lesson = classes(renderToStaticMarkup(content));
    expect(lesson).toContain("katex");
    expect(lesson).toEqual(classes(renderInline(tex)));
  });
});
