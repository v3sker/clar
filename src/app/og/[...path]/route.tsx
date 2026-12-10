import { attributionText } from "@/components/ui/Attribution";
import { getCourse, getContentIndex, localize } from "@/content/loader";
import { strings } from "@/i18n";
import { courseImage, siteImage } from "@/og/image";
import { SITE_IMAGE_FILE } from "@/og/metadata";

// Link-preview PNGs, written to out/og/ at build time (DESIGN.md §6, ARCHITECTURE.md §4):
// /og/clar.png for the site, /og/<locale>/<course>.png per course. A route handler
// rather than `opengraph-image` because the export then keeps the .png extension,
// so any static host serves them as image/png.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const courses = getContentIndex().courses.flatMap((c) => c.meta.locales.map((locale) => ({ path: [locale, `${c.slug}.png`] })));
  return [{ path: [SITE_IMAGE_FILE] }, ...courses];
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path.length === 1) return siteImage(strings("ro").homeTitle);
  const [locale, file] = path;
  const slug = file.replace(/\.png$/, "");
  const course = getCourse(slug)!;
  return courseImage({ slug, title: localize(course.meta.title, locale), byline: attributionText(course.meta, locale), cover: course.cover });
}
