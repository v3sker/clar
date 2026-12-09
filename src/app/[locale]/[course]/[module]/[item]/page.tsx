import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildMdxComponents } from "@/components/mdx";
import { CheckCard } from "@/components/mdx/Check";
import { Attribution } from "@/components/ui/Attribution";
import { IconChevronRight, IconClock, IconPencil } from "@/components/ui/icons";
import { LessonBar } from "@/components/ui/LessonBar";
import { RedirectPage } from "@/components/ui/RedirectPage";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { Toc } from "@/components/ui/Toc";
import { courseComponents } from "@/content/course-components";
import { findItem, getContentIndex, getCourse, itemHref, localize, type CourseEntry, type ItemEntry } from "@/content/loader";
import { renderMdx, type TocEntry } from "@/content/mdx";
import { itemParams } from "@/content/params";
import type { Locale } from "@/content/schema";
import { strings } from "@/i18n";

export const dynamicParams = false;
export const generateStaticParams = itemParams;

type Params = { params: Promise<{ locale: string; course: string; module: string; item: string }> };

const REPO = "https://github.com/v3sker/clar";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { course: c, module: m, item: i } = await params;
  const course = getCourse(c);
  const found = course && findItem(course, m, i);
  return found ? { title: found.item.title, description: found.item.description } : {};
}

export default async function ItemPage({ params }: Params) {
  const { locale, course: courseSlug, module: moduleSlug, item: itemSlug } = await params;

  const redirect = getContentIndex().redirects.find((r) => r.from === `${courseSlug}/${moduleSlug}/${itemSlug}`);
  if (redirect) {
    const [c, m, i] = redirect.to.split("/");
    return <RedirectPage href={itemHref(locale, { courseSlug: c, moduleSlug: m, slug: i })} />;
  }

  const course = getCourse(courseSlug);
  const found = course && findItem(course, moduleSlug, itemSlug);
  if (!course || !found || !course.meta.locales.includes(locale as Locale)) notFound();
  const { module: mod, item, next } = found;
  const s = strings(locale);
  const source = item.sources[locale as Locale] ?? item.sources.ro!;
  const isFallback = !item.sources[locale as Locale];

  let body: React.ReactNode = null;
  let toc: TocEntry[] = [];
  if (item.kind === "quiz") {
    body = <QuizPlaceholder item={item} locale={locale} />;
  } else {
    const components = buildMdxComponents({
      locale,
      resolveQuestion: (ref) => resolveQuestion(course, ref),
      answerLabel: s.showAnswer,
      courseComponents: courseComponents[course.slug],
    });
    ({ content: body, toc } = await renderMdx(source.body, components));
  }

  const fm = item.frontmatter;
  const courseHref = `/${locale}/${course.slug}/`;
  const editPath = `content/${source.file.split("/content/").pop()}`;

  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <div className="mx-auto max-w-[76rem] px-4 pt-8 pb-36 sm:px-6 sm:pt-12">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_14rem] xl:gap-20">
          <main id="main" className="min-w-0">
            <nav aria-label="Breadcrumb" className="text-caption flex flex-wrap items-center gap-1 text-fg-muted">
              <Link href={courseHref} className="hover:text-fg">
                {localize(course.meta.title, locale)}
              </Link>
              <IconChevronRight className="size-3 text-fg-subtle" />
              <Link href={`${courseHref}#${mod.slug}`} className="hover:text-fg">
                {s.moduleLabel(mod.number)}: {localize(mod.meta.title, locale)}
              </Link>
            </nav>

            <header className="mt-5 max-w-[var(--content-width)]">
              <p className="text-caption font-medium text-accent">
                {s.kind[item.kind]}
                {item.draft && ` · ${s.inPreparation}`}
              </p>
              <h1 className="text-title mt-1.5">{item.title}</h1>
              <p className="mt-3 text-[1.125rem] leading-relaxed text-fg-muted">{item.description}</p>
              {item.duration && (
                <p className="text-caption mt-3 inline-flex items-center gap-1.5 text-fg-subtle tabular-nums">
                  <IconClock className="size-3.5" />
                  {s.minutes(item.duration)}
                </p>
              )}
            </header>

            {(item.draft || item.gap || isFallback) && (
              <div className="mt-6 max-w-[var(--content-width)] space-y-2">
                {item.draft && <Banner>{s.draftBanner}</Banner>}
                {item.gap && <Banner>{s.gapBanner}</Banner>}
                {isFallback && <Banner>{s.fallbackBanner}</Banner>}
              </div>
            )}

            {fm && fm.overview.length > 0 && (
              <section aria-labelledby="overview" className="mt-8 max-w-[var(--content-width)] rounded-[var(--radius-lg)] bg-bg-sunken px-6 py-5">
                <h2 id="overview" className="text-[0.9375rem] font-semibold">
                  {s.lessonOverview}
                </h2>
                <ul className="mt-2.5 space-y-1.5 text-[1rem] leading-relaxed">
                  {fm.overview.map((o) => (
                    <li key={o} className="flex gap-2.5">
                      <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent" />
                      {o}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {toc.length > 0 && (
              <details className="mt-6 max-w-[var(--content-width)] rounded-[var(--radius-md)] border border-separator lg:hidden">
                <summary className="cursor-pointer px-4 py-3 text-[0.9375rem] font-medium">{s.onThisPage}</summary>
                <ul className="space-y-1 px-4 pb-3 text-[0.9375rem] text-fg-muted">
                  {toc.filter((e) => e.depth === 2).map((e) => (
                    <li key={e.id}>
                      <a href={`#${e.id}`} className="hover:text-fg">
                        {e.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <article className="prose mt-4">{body}</article>

            {fm && (fm.kind === "lab" || fm.kind === "individual") && <LabDetails item={item} locale={locale} />}

            <footer className="mt-16 max-w-[var(--content-width)] border-t border-separator pt-6">
              <Attribution meta={course.meta} locale={locale} />
              {fm && fm.sources.length > 0 && (
                <p className="text-caption mt-2 text-fg-muted">
                  {s.sources}: {fm.sources.join("; ")}
                </p>
              )}
              <a
                href={`${REPO}/edit/main/${editPath}`}
                target="_blank"
                rel="noreferrer"
                className="text-caption mt-4 inline-flex items-center gap-1.5 text-fg-muted hover:text-fg"
              >
                <IconPencil className="size-3.5" />
                {s.editOnGitHub}
              </a>
            </footer>
          </main>

          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <Toc entries={toc} title={s.onThisPage} />
            </div>
          </aside>
        </div>
      </div>

      <LessonBar
        locale={locale}
        course={course.slug}
        id={item.id}
        courseHref={courseHref}
        counted={!item.draft}
        next={next ? { href: itemHref(locale, next), title: next.title } : undefined}
      />
    </div>
  );
}

function resolveQuestion(course: CourseEntry, ref: string) {
  const [quizId, qid] = ref.split("#");
  return course.quizzes.get(quizId)?.questions.find((q) => q.id === qid);
}

function Banner({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[var(--radius-md)] bg-warn-soft px-4 py-3 text-[0.9375rem] text-fg">{children}</p>;
}

/** Workstream C replaces this with the quiz engine. */
function QuizPlaceholder({ item, locale }: { item: ItemEntry; locale: string }) {
  const s = strings(locale);
  return (
    <>
      <p className="text-fg-muted">{s.placeholderQuiz}</p>
      {item.quiz!.questions.map((q) => (
        <CheckCard key={q.id} question={q} label={s.showAnswer} />
      ))}
    </>
  );
}

/** Workstream C makes the checklist interactive (progress.checklists). */
function LabDetails({ item, locale }: { item: ItemEntry; locale: string }) {
  const fm = item.frontmatter!;
  const s = strings(locale);
  return (
    <section className="mt-10 max-w-[var(--content-width)] space-y-6">
      {fm.deadlineHint && (
        <p className="text-[0.9375rem]">
          <span className="font-semibold">Termen orientativ:</span> {fm.deadlineHint}
        </p>
      )}
      {fm.grading.length > 0 && (
        <div>
          <h2 className="text-headline">Criterii de evaluare</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            {fm.grading.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      )}
      {fm.checklist.length > 0 && (
        <div>
          <h2 className="text-headline">Listă de verificare</h2>
          <p className="text-caption mt-1 text-fg-muted">{s.placeholderLab}</p>
          <ul className="mt-3 space-y-2">
            {fm.checklist.map((c) => (
              <li key={c.id} data-checklist={c.id} className="flex items-start gap-3">
                <span aria-hidden className="mt-1 size-4 shrink-0 rounded-[0.3rem] border-[1.5px] border-separator-strong" />
                {c.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
