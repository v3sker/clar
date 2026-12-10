import Link from "next/link";
import { localize } from "@/content/loader";
import { strings } from "@/i18n";
import { catalogCourses } from "./Catalog";
import { IconArrowRight } from "./icons";
import { LensOverPage } from "./illustrations";

/** Home (`/`): what Clar is, how a course reads, and the way to the catalog (DESIGN.md §6). */
export function Home({ locale }: { locale: string }) {
  const s = strings(locale);
  const catalog = `/${locale}/`;
  const courses = catalogCourses(locale);
  const real = courses.filter((c) => !c.meta.sample);
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 pb-24 sm:px-6">
      <section className="grid items-center gap-8 pt-12 pb-4 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12 lg:pt-14 lg:pb-0">
        <div className="max-w-[36rem]">
          <h1 className="text-display text-balance">{s.homeTitle}</h1>
          <p className="mt-5 text-[1.125rem] leading-relaxed text-fg-muted">{s.homeLead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={catalog}
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-fg transition-opacity duration-150 hover:opacity-90"
            >
              {s.browseCourses}
              <IconArrowRight className="size-4" />
            </Link>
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

      <section aria-labelledby="home-points" className="pt-14 sm:pt-20">
        <h2 id="home-points" className="sr-only">
          {s.homePointsTitle}
        </h2>
        <ul className="grid border-t border-separator md:grid-cols-3 md:divide-x md:divide-separator">
          {s.homePoints.map((p) => (
            <li key={p.title} className="border-b border-separator py-6 md:border-b-0 md:px-6 md:first:pl-0 md:last:pr-0">
              <h3 className="text-headline">{p.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Link
        href={catalog}
        className="pressable group mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] transition-shadow duration-200 hover:shadow-[var(--shadow-md)] sm:p-6"
      >
        <div className="min-w-0 flex-1">
          <p className="text-headline">{s.courseCount(courses.length)}</p>
          {real.length > 0 && <p className="mt-1 text-[0.9375rem] text-fg-muted">{real.map((c) => localize(c.meta.title, locale)).join(" · ")}</p>}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-accent">
          {s.allCourses}
          <IconArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </Link>
    </main>
  );
}
