/**
 * Link-preview metadata (Open Graph + Twitter card) for every page.
 * The images are PNGs written at build time by src/app/og/[...path]/route.tsx:
 * the site image for site pages, the course image for a course and everything
 * inside it (lessons, quizzes, exam, glossary).
 */
import type { Metadata } from "next";
import { localize, type CourseEntry } from "@/content/loader";
import { strings } from "@/i18n";
import { OG_CONTENT_TYPE, OG_SIZE } from "./size";

/**
 * Absolute origin of the deployed site. Previews need absolute image URLs, so
 * the deploy MUST set NEXT_PUBLIC_SITE_URL (ARCHITECTURE.md §10). The default is
 * a placeholder that resolves nowhere.
 */
export const SITE_URL_PLACEHOLDER = "https://clar.example";
export const SITE_URL = new URL(process.env.NEXT_PUBLIC_SITE_URL || SITE_URL_PLACEHOLDER);

export const SITE_NAME = "Clar";
export const SITE_IMAGE_FILE = "clar.png";

const OG_LOCALES: Record<string, string> = { ro: "ro_RO", ru: "ru_RU" };

export type OgImage = { url: string; alt: string };

export const siteOgImage = (): OgImage => ({ url: `/og/${SITE_IMAGE_FILE}`, alt: `${SITE_NAME}: ${strings("ro").homeTitle}` });

export const courseOgImage = (course: Pick<CourseEntry, "slug" | "meta">, locale: string): OgImage => ({
  url: `/og/${locale}/${course.slug}.png`,
  alt: `${localize(course.meta.title, locale)} · ${SITE_NAME}`,
});

export function pageMetadata({
  title,
  description,
  path,
  locale = "ro",
  type = "website",
  image = siteOgImage(),
}: {
  /** Page title without the " · Clar" suffix; omitted on the home page. */
  title?: string;
  description?: string;
  /** Site path with trailing slash, e.g. `/ro/cryptography/`. */
  path: string;
  locale?: string;
  type?: "website" | "article";
  image?: OgImage;
}): Metadata {
  const ogTitle = title ?? SITE_NAME;
  const images = [{ ...image, ...OG_SIZE, type: OG_CONTENT_TYPE }];
  return {
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: OG_LOCALES[locale] ?? OG_LOCALES.ro,
      url: path,
      title: ogTitle,
      ...(description !== undefined && { description }),
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      ...(description !== undefined && { description }),
      images,
    },
  };
}
