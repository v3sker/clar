import Link from "next/link";
import { countedItems, getContentIndex, localize } from "@/content/loader";
import { strings } from "@/i18n";
import { attributionText } from "./Attribution";
import { CourseCover } from "./CourseCover";
import { IconArrowRight } from "./icons";
import { LensOverPage } from "./illustrations";
import { ProgressBar } from "./progress";

/** Home (`/` and `/<locale>/`): what Clar is, then the catalog (DESIGN.md §6). */
export function Catalog({ locale }: { locale: string }) {
  const s = strings(locale);
  // Real courses first; the sample course closes the list.
  const courses = getContentIndex()
    .courses.filter((c) => c.meta.locales.includes(locale as never))
    .sort((a, b) => Number(a.meta.sample) - Number(b.meta.sample));
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 pb-24 sm:px-6">
      <section className="grid items-center gap-8 pt-12 pb-4 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12 lg:pt-14 lg:pb-0">
        <div className="max-w-[36rem]">
          <h1 className="text-display text-balance">{s.homeTitle}</h1>
          <p className="mt-5 text-[1.125rem] leading-relaxed text-fg-muted">{s.homeLead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#cursuri"
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-fg transition-opacity duration-150 hover:opacity-90"
            >
              {s.browseCourses}
              <IconArrowRight className="size-4" />
            </a>
            <Link
              href="/about/"
              className="pressable inline-flex min-h-11 items-center rounded-full px-4 font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
            >
              {s.howItWorks}
            </Link>
          </div>
        </div>
        <LensOverPage className="mx-auto w-full max-w-[16rem] sm:max-w-[24rem] lg:max-w-none" />
      </section>

      <section id="cursuri" aria-labelledby="cursuri-title" className="scroll-mt-20 pt-12 sm:pt-16">
        <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-separator pb-3">
          <h2 id="cursuri-title" className="text-[1.5rem] leading-tight font-semibold tracking-[-0.015em]">
            {s.catalog}
          </h2>
          <p className="text-caption text-fg-muted tabular-nums">{s.courseCount(courses.length)}</p>
        </div>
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
                    <h3 className="text-headline">{localize(c.meta.title, locale)}</h3>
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
      </section>
    </main>
  );
}
