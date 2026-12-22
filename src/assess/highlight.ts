/** Synchronous highlighter for quiz code (server only, build time), same themes as the lessons. */
import { createHighlighterCoreSync, createJavaScriptRegexEngine, type HighlighterCore } from "shiki";
import html from "shiki/langs/html.mjs";
import php from "shiki/langs/php.mjs";
import dark from "shiki/themes/github-dark.mjs";
import light from "shiki/themes/github-light.mjs";

let shared: HighlighterCore | undefined;

export function highlight(code: string, lang: string): string {
  shared ??= createHighlighterCoreSync({ themes: [light, dark], langs: [php, html], engine: createJavaScriptRegexEngine({ forgiving: true }) });
  return shared.codeToHtml(code.replace(/\n$/, ""), { lang, themes: { light: "github-light", dark: "github-dark" }, defaultColor: false });
}
