import Link from "next/link";
import { countedItems, getContentIndex, localize } from "@/content/loader";
import { strings } from "@/i18n";
import { attributionText } from "./Attribution";
import { CourseCover } from "./CourseCover";
import { ProgressBar } from "./progress";

/** Courses shown for a locale: real courses first, the sample course last. */
export function catalogCourses(locale: string) {
  return getContentIndex()
    .courses.filter((c) => c.meta.locales.includes(locale as never))
    .sort((a, b) => Number(a.meta.sample) - Number(b.meta.sample));
}

/** Catalog page (`/<locale>/`): every course with its cover and progress (DESIGN.md §6). */
export function Catalog({ locale }: { locale: string }) {
  const s = strings(locale);
  const courses = catalogCourses(locale);
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 pt-12 pb-24 sm:px-6 sm:pt-16">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-separator pb-5">
        <div className="max-w-[40rem]">
          <h1 className="text-title">{s.catalog}</h1>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-fg-muted">{s.catalogLead}</p>
        </div>
        <p className="text-caption text-fg-muted tabular-nums">{s.courseCount(courses.length)}</p>
      </header>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => {
          const ids = countedItems(c).map((i) => i.id);
          return (
            <li key={c.slug}>
              <Link
                href={`/${locale}/${c.slug}/`}
                className="pressable flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)] transition-shadow duration-200 hover:shadow-[var(--shadow-md)]"
              >
                <CourseCover course={c} className="border-b border-separator" />
                <div className="flex flex-1 flex-col p-5">
                  {c.meta.sample && (
                    <span className="text-caption mb-3 self-start rounded-full bg-note-soft px-2.5 py-0.5 font-medium text-note">{s.sampleBadge}</span>
                  )}
                  <h2 className="text-headline">{localize(c.meta.title, locale)}</h2>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{localize(c.meta.description, locale)}</p>
                  <p className="text-caption mt-3 text-fg-muted">{attributionText(c.meta, locale)}</p>
                  <div className="mt-auto pt-5">
                    <p className="text-caption mb-2 text-fg-muted tabular-nums">
                      {s.modules(c.modules.length)} · {s.items(ids.length)}
                    </p>
                    <ProgressBar course={c.slug} ids={ids} locale={locale} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
