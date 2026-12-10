/**
 * Course covers (`cover: assets/cover.svg` in course.yaml) are inlined into the
 * page so they can use the design tokens and follow light/dark. That makes them
 * part of the page, so they must be plain drawings: no scripts, no links, no
 * external images, and no hard-coded colours.
 */

/** Problems with a cover SVG; an empty list means it can be inlined. */
export function checkCoverSvg(svg: string): string[] {
  const problems: string[] = [];
  const src = svg.replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
  const root = /^<svg\b[^>]*>/.exec(src)?.[0];
  if (!root || !src.endsWith("</svg>")) problems.push("must be a single <svg> element");
  else if (!/\bviewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.test(root)) problems.push('root <svg> needs viewBox="0 0 W H"');
  else {
    const [, w, h] = /\bviewBox="0 0 (\S+) (\S+)"/.exec(root)!;
    if (Math.abs(Number(w) / Number(h) - 2) > 0.01) problems.push("viewBox must be 2:1 (e.g. 0 0 480 240), the card's shape");
  }
  if (/<(script|foreignObject|image|a|style|iframe)\b/i.test(src)) problems.push("no <script>, <style>, <a>, <image> or <foreignObject>");
  if (/\son[a-z]+\s*=/i.test(src)) problems.push("no event handler attributes (on…=)");
  if (/\b(xlink:)?href\s*=/i.test(src)) problems.push("no href: draw everything inline");
  if (/\bid\s*=/i.test(src)) problems.push("no id attributes: the cover can appear twice on a page");
  if (/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch)\(/i.test(src)) problems.push("no hard-coded colours: use currentColor or var(--token)");
  if (/\b(fill|stroke|color|stop-color)\s*=\s*"(?!none|currentColor|var\(--)[^"]*"/i.test(src)) {
    problems.push('colours must be "none", "currentColor" or "var(--token)"');
  }
  return problems;
}

/** The markup to inline: comments and the XML prolog stripped, decorative for screen readers. */
export function prepareCoverSvg(svg: string): string {
  return svg
    .replace(/<\?xml[^>]*\?>/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim()
    .replace(/^<svg\b/, '<svg aria-hidden="true" focusable="false"');
}
