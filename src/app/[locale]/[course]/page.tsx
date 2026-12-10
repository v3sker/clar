import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Attribution } from "@/components/ui/Attribution";
import { CourseCover } from "@/components/ui/CourseCover";
import { type CourseExtra, CourseExtras } from "@/components/ui/CourseExtras";
import { IconClock } from "@/components/ui/icons";
import { CourseProgressCard, ItemStatus } from "@/components/ui/progress";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { countedItems, flatItems, getCourse, itemHref, localize } from "@/content/loader";
import { courseParams } from "@/content/params";
import type { Locale } from "@/content/schema";
import { strings } from "@/i18n";
import { courseOgImage, pageMetadata } from "@/og/metadata";

export const dynamicParams = false;
export const generateStaticParams = courseParams;

type Params = { params: Promise<{ locale: string; course: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  if (!course) return {};
  return pageMetadata({
    title: localize(course.meta.title, locale),
    description: localize(course.meta.description, locale),
    path: `/${locale}/${slug}/`,
    locale,
    image: courseOgImage(course, locale),
  });
}

export default async function CoursePage({ params }: Params) {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  if (!course || !course.meta.locales.includes(locale as never)) notFound();
  const s = strings(locale);
  const counted = countedItems(course);
  const lessons = flatItems(course);
  const glossaryTerms = (course.glossary[locale as Locale] ?? course.glossary.ro)?.terms.length ?? 0;
  const extras: CourseExtra[] = [];
  if (course.exam) {
    extras.push({
      kind: "exam",
      href: `/${locale}/${course.slug}/exam/`,
      caption: s.examQuestions(course.exam.pools.reduce((t, p) => t + p.count, 0)),
      minutes: course.exam.timeLimit,
    });
  }
  if (glossaryTerms > 0) extras.push({ kind: "glossary", href: `/${locale}/${course.slug}/glossary/`, caption: s.glossaryTerms(glossaryTerms) });

  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          <header className="min-w-0">
            {course.meta.sample && (
              <span className="text-caption mb-4 inline-block rounded-full bg-note-soft px-2.5 py-0.5 font-medium text-note">{s.sampleBadge}</span>
            )}
            <h1 className="text-display">{localize(course.meta.title, locale)}</h1>
            <p className="mt-4 max-w-[38rem] text-[1.125rem] leading-relaxed text-fg-muted">{localize(course.meta.description, locale)}</p>
            <Attribution meta={course.meta} locale={locale} className="mt-5" />
          </header>
          <div className="lg:pt-2">
            <CourseCover course={course} className="mb-4 hidden rounded-[var(--radius-lg)] border border-separator lg:block" />
            <CourseProgressCard
              course={course.slug}
              locale={locale}
              items={counted.map((i) => ({ id: i.id, href: itemHref(locale, i), title: i.title }))}
              length={{ modules: course.modules.length, lessons: counted.length, minutes: counted.reduce((t, i) => t + (i.duration ?? 0), 0) }}
            />
          </div>
        </div>

        <ol className="mt-14 space-y-6 lg:max-w-[calc(100%-22rem)]">
          {course.modules.map((m) => (
            <li key={m.slug} id={m.slug} className="scroll-mt-20 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
              <div className="px-5 pt-5 pb-3 sm:px-6">
                <p className="text-caption font-medium text-fg-muted">{s.moduleLabel(m.number)}</p>
                <h2 className="text-headline mt-0.5">{localize(m.meta.title, locale)}</h2>
                {m.meta.description && <p className="mt-1.5 text-[0.9375rem] text-fg-muted">{localize(m.meta.description, locale)}</p>}
              </div>
              <ul className="px-2 pb-2 sm:px-3">
                {m.items.map((i) => (
                  <li key={i.slug}>
                    <Link
                      href={itemHref(locale, i)}
                      data-item={i.id}
                      className={`pressable flex items-center gap-3.5 rounded-[var(--radius-md)] px-3 py-3 hover:bg-bg-sunken ${i.draft ? "text-fg-muted" : ""}`}
                    >
                      <ItemStatus course={course.slug} id={i.id} draft={i.draft} />
                      <span className="min-w-0 flex-1">
                        <span className="text-caption block text-fg-subtle">
                          {s.kind[i.kind]}
                          {i.draft && ` · ${s.inPreparation}`}
                        </span>
                        <span className="block leading-snug font-medium">{i.title}</span>
                      </span>
                      {i.duration && (
                        <span className="text-caption hidden shrink-0 items-center gap-1 text-fg-subtle tabular-nums sm:inline-flex">
                          <IconClock className="size-3.5" />
                          {s.minutes(i.duration)}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <div className="mt-6 lg:max-w-[calc(100%-22rem)]">
          <CourseExtras locale={locale} rows={extras} />
        </div>
        {lessons.length === 0 && <p className="mt-10 text-fg-muted">—</p>}
      </main>
    </div>
  );
}
