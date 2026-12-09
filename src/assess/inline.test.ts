import { describe, expect, it } from "vitest";
import { renderInline } from "./inline";

describe("renderInline", () => {
  it("escapes HTML", () => {
    expect(renderInline("a < b & <script>")).toBe("a &lt; b &amp; &lt;script&gt;");
  });
  it("renders math, code and bold", () => {
    expect(renderInline("$x^2$")).toContain('class="katex"');
    expect(renderInline("`a<b`")).toBe("<code>a&lt;b</code>");
    expect(renderInline("**da**")).toBe("<strong>da</strong>");
  });
  it("leaves a lone dollar alone", () => {
    expect(renderInline("costă 5 lei")).toBe("costă 5 lei");
  });
});
