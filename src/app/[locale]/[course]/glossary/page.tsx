import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getCourse, localize } from "@/content/loader";
import { courseParams } from "@/content/params";
import type { Locale } from "@/content/schema";
import { strings } from "@/i18n";
import { courseOgImage, pageMetadata } from "@/og/metadata";

export const dynamicParams = false;
export const generateStaticParams = courseParams;

type Params = { params: Promise<{ locale: string; course: string }> };

export async function generateMetadata({ params }: { params: Promise<{ locale: string; course: string }> }): Promise<Metadata> {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  return pageMetadata({
    title: "Glosar",
    description: course && `${localize(course.meta.title, locale)}: ${localize(course.meta.description, locale)}`,
    path: `/${locale}/${slug}/glossary/`,
    locale,
    image: course && courseOgImage(course, locale),
  });
}

/** Placeholder glossary: a plain list. Search, cross-links and hover cards come later. */
export default async function GlossaryPage({ params }: Params) {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();
  const s = strings(locale);
  const terms = [...(course.glossary[locale as Locale] ?? course.glossary.ro)?.terms ?? []].sort((a, b) => a.term.localeCompare(b.term, locale));
  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
        <Link href={`/${locale}/${course.slug}/`} className="text-caption text-fg-muted hover:text-fg">
          {localize(course.meta.title, locale)}
        </Link>
        <h1 className="text-title mt-2">{s.glossary}</h1>
        {terms.length === 0 ? (
          <p className="mt-6 text-fg-muted">{s.glossaryEmpty}</p>
        ) : (
          <dl className="mt-8 max-w-[var(--content-width)] divide-y divide-separator">
            {terms.map((t) => (
              <div key={t.id} id={t.id} className="scroll-mt-20 py-4">
                <dt className="font-semibold">{t.term}</dt>
                <dd className="mt-1 text-fg-muted">{t.definition}</dd>
              </div>
            ))}
          </dl>
        )}
      </main>
    </div>
  );
}
