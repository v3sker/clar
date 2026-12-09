/**
 * Internal links in MDX are locale-free and course-root absolute:
 * `/<course>/<module>/<item>/`. The renderer prefixes the page's locale, so a
 * `*.ru.mdx` file links to Russian pages without changing its links.
 */
import { LOCALES } from "./schema";

/** Site-wide pages that have no locale prefix. */
export const GLOBAL_ROUTES = new Set(["/", "/about/"]);

function withSlash(path: string) {
  return path.endsWith("/") ? path : `${path}/`;
}

/** True when an internal link starts with a locale (`/ro/…`), which content must not do. */
export function hasLocalePrefix(href: string): boolean {
  const first = href.split(/[/?#]/)[1];
  return (LOCALES as readonly string[]).includes(first ?? "");
}

/** `/course/module/item/#x` → `/ro/course/module/item/#x`. Global routes, anchors and external links are unchanged. */
export function localizeHref(href: string, locale: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const path = href.split(/[?#]/)[0];
  if (GLOBAL_ROUTES.has(withSlash(path))) return href;
  return `/${locale}${href}`;
}
