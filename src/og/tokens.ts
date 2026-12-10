/**
 * Light-theme token values for build-time images (link previews). Images can't
 * read CSS variables, so the values are read from the first `:root { … }` block
 * of globals.css: one source of truth, no hex copies to drift.
 */
import fs from "node:fs";
import path from "node:path";

export type OgTokens = Record<string, string>;

let cached: OgTokens | undefined;

export function lightTokens(): OgTokens {
  if (cached) return cached;
  const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  const tokens: OgTokens = {};
  for (const [, name, value] of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) tokens[name] = value.trim();
  for (const t of ["bg", "bg-elevated", "bg-sunken", "fg", "fg-muted", "accent", "accent-fg", "separator"]) {
    if (!tokens[t]) throw new Error(`og: token --${t} not found in globals.css :root`);
  }
  cached = tokens;
  return tokens;
}

/** Replaces `var(--token)` and `currentColor` in token-coloured SVG with literal light values. */
export function resolveSvgTokens(svg: string, tokens: OgTokens, currentColor: string): string {
  return svg
    .replace(/var\(--([a-z0-9-]+)\)/g, (m, name: string) => tokens[name] ?? m)
    .replace(/currentColor/g, currentColor);
}
