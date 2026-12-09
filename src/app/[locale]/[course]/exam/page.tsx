import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getCourse, localize } from "@/content/loader";
import { courseParams } from "@/content/params";
import { strings } from "@/i18n";

export const dynamicParams = false;
export const generateStaticParams = courseParams;

export const metadata: Metadata = { title: "Examen de probă" };

/** Placeholder; the practice exam is workstream C. */
export default async function ExamPage({ params }: { params: Promise<{ locale: string; course: string }> }) {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();
  const s = strings(locale);
  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
        <Link href={`/${locale}/${course.slug}/`} className="text-caption text-fg-muted hover:text-fg">
          {localize(course.meta.title, locale)}
        </Link>
        <h1 className="text-title mt-2">{s.exam}</h1>
        <p className="mt-6 text-fg-muted">{s.examSoon}</p>
      </main>
    </div>
  );
}
