/**
 * Inline text for quiz questions, options and explanations: `$math$` (KaTeX),
 * `code` and **bold**. Rendered to HTML on the server at build time, so the
 * client bundle never ships KaTeX. Everything else is HTML-escaped.
 */
import katex from "katex";
import type { Question } from "@/content/schema";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function math(tex: string, display: boolean): string {
  return katex.renderToString(tex, { throwOnError: false, strict: "ignore", output: "htmlAndMathml", displayMode: display });
}

export function renderInline(text: string): string {
  // Tokens: $$…$$, $…$, `code`, **bold**. Math is matched first so its contents are never touched.
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|`([^`\n]+)`|\*\*([^*\n]+)\*\*/g;
  let out = "";
  let last = 0;
  for (const m of text.matchAll(re)) {
    out += escapeHtml(text.slice(last, m.index));
    if (m[1] !== undefined) out += math(m[1], true);
    else if (m[2] !== undefined) out += math(m[2], false);
    else if (m[3] !== undefined) out += `<code>${escapeHtml(m[3])}</code>`;
    else out += `<strong>${escapeHtml(m[4])}</strong>`;
    last = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

/** A question plus its pre-rendered HTML, what client components receive. */
export type PreparedQuestion = {
  question: Question;
  html: { q: string; options?: string[]; explain?: string };
};

export function prepareQuestion(question: Question): PreparedQuestion {
  return {
    question,
    html: {
      q: renderInline(question.q),
      ...("options" in question ? { options: question.options.map(renderInline) } : {}),
      ...(question.explain ? { explain: renderInline(question.explain) } : {}),
    },
  };
}
