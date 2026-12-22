import type { Metadata } from "next";
import { REPO_URL as REPO } from "@/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildMdxComponents } from "@/components/mdx";
import { Checklist } from "@/assess/Checklist";
import { prepareQuestion, renderInline } from "@/assess/inline";
import { QuizRunner } from "@/assess/QuizRunner";
import { Attribution } from "@/components/ui/Attribution";
import { CourseSidebar } from "@/components/ui/CourseSidebar";
import { IconChevronRight, IconClock, IconPencil } from "@/components/ui/icons";
import { LessonNav } from "@/components/ui/LessonNav";
import { LessonShell } from "@/components/ui/LessonShell";
import { RedirectPage } from "@/components/ui/RedirectPage";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { Toc } from "@/components/ui/Toc";
import { courseComponents } from "@/content/course-components";
import { countedItems, findItem, getContentIndex, getCourse, itemHref, localize, type CourseEntry, type ItemEntry } from "@/content/loader";
import { renderMdx, type TocEntry } from "@/content/mdx";
import { itemParams } from "@/content/params";
import type { Locale } from "@/content/schema";
import { strings } from "@/i18n";
import { courseOgImage, pageMetadata } from "@/og/metadata";

export const dynamicParams = false;
export const generateStaticParams = itemParams;

type Params = { params: Promise<{ locale: string; course: string; module: string; item: string }> };


export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, course: c, module: m, item: i } = await params;
  const course = getCourse(c);
  const found = course && findItem(course, m, i);
  if (!found) return {};
  return pageMetadata({
    title: found.item.title,
    // Quizzes and some items have no description; the course one keeps the preview informative.
    description: found.item.description || localize(course.meta.description, locale),
    path: itemHref(locale, found.item),
    locale,
    type: "article",
    image: courseOgImage(course, locale),
  });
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
  const { module: mod, item, prev, next } = found;
  const s = strings(locale);
  const source = item.sources[locale as Locale] ?? item.sources.ro!;
  const isFallback = !item.sources[locale as Locale];

  let body: React.ReactNode = null;
  let toc: TocEntry[] = [];
  if (item.kind === "quiz") {
    body = (
      <QuizRunner
        course={course.slug}
        itemId={item.id}
        quizId={item.quiz!.id}
        questions={item.quiz!.questions.map(prepareQuestion)}
        locale={locale}
      />
    );
  } else {
    const components = buildMdxComponents({
      resolveQuestion: (ref) => resolveQuestion(course, ref),
      course: course.slug,
      locale,
      courseComponents: courseComponents[course.slug],
    });
    ({ content: body, toc } = await renderMdx(source.body, components));
  }

  const fm = item.frontmatter;
  const courseHref = `/${locale}/${course.slug}/`;
  const editPath = `content/${source.file.split("/content/").pop()}`;

  const sidebar = (
    <CourseSidebar
      locale={locale}
      course={course.slug}
      title={localize(course.meta.title, locale)}
      courseHref={courseHref}
      countedIds={countedItems(course).map((i) => i.id)}
      currentId={item.id}
      modules={course.modules.map((m) => ({
        slug: m.slug,
        label: s.moduleLabel(m.number),
        title: localize(m.meta.title, locale),
        items: m.items.map((i) => ({ id: i.id, href: itemHref(locale, i), title: i.title, kind: i.kind, draft: i.draft })),
      }))}
    />
  );

  return (
    <div lang={locale}>
      <SiteHeader locale={locale} sticky={false} />
      <LessonShell sidebar={sidebar} labels={{ show: s.showSidebar, hide: s.hideSidebar }}>
        <div className="mx-auto grid max-w-[64rem] gap-12 px-4 pt-4 pb-20 sm:px-6 sm:pt-8 lg:px-8 xl:grid-cols-[minmax(0,1fr)_13rem]">
          <main id="main" className="min-w-0">
            <nav aria-label="Breadcrumb" className="text-caption flex flex-wrap items-center gap-1 text-fg-muted lg:hidden">
              <Link href={courseHref} className="hover:text-fg">
                {localize(course.meta.title, locale)}
              </Link>
              <IconChevronRight className="size-3 text-fg-subtle" />
              <Link href={`${courseHref}#${mod.slug}`} className="hover:text-fg">
                {s.moduleLabel(mod.number)}: {localize(mod.meta.title, locale)}
              </Link>
            </nav>

            <header className="mt-5 max-w-[var(--content-width)] lg:mt-0">
              <ul className="flex flex-wrap items-center gap-2" aria-label={s.aboutThisItem}>
                <Badge accent>{s.kind[item.kind]}</Badge>
                {item.duration && (
                  <Badge>
                    <IconClock className="size-3.5" />
                    <span className="tabular-nums">{s.minutes(item.duration)}</span>
                  </Badge>
                )}
                {item.draft && <Badge>{s.inPreparation}</Badge>}
              </ul>
              <h1 className="text-title mt-3">{item.title}</h1>
              <p className="mt-3 text-[1.125rem] leading-relaxed text-fg-muted">{item.description}</p>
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
                      <span dangerouslySetInnerHTML={{ __html: renderInline(o) }} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {toc.length > 0 && (
              <details className="mt-6 max-w-[var(--content-width)] rounded-[var(--radius-md)] border border-separator xl:hidden">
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

            <div className="max-w-[var(--content-width)]">
              <LessonNav
                locale={locale}
                course={course.slug}
                id={item.id}
                courseHref={courseHref}
                prev={prev ? { href: itemHref(locale, prev), title: prev.title } : undefined}
                next={next ? { href: itemHref(locale, next), title: next.title } : undefined}
                markOnNext={!item.draft && item.kind !== "quiz"}
              />
            </div>

            <footer className="mt-12 max-w-[var(--content-width)] pt-2 wrap-anywhere">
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

          <aside className="hidden xl:block">
            <div className="sticky top-10">
              <Toc entries={toc} title={s.onThisPage} />
            </div>
          </aside>
        </div>

      </LessonShell>
    </div>
  );
}

function resolveQuestion(course: CourseEntry, ref: string) {
  const [quizId, qid] = ref.split("#");
  return course.quizzes.get(quizId)?.questions.find((q) => q.id === qid);
}

function Badge({ children, accent = false }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <li
      className={`text-caption inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
        accent ? "bg-accent-soft text-accent" : "bg-bg-sunken text-fg-muted"
      }`}
    >
      {children}
    </li>
  );
}

function Banner({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[var(--radius-md)] bg-warn-soft px-4 py-3 text-[0.9375rem] text-fg">{children}</p>;
}

function LabDetails({ item, locale }: { item: ItemEntry; locale: string }) {
  const fm = item.frontmatter!;
  const s = strings(locale);
  return (
    <section className="mt-10 max-w-[var(--content-width)] space-y-6">
      {fm.deadlineHint && (
        <p className="text-[0.9375rem]">
          <span className="font-semibold">{s.deadline}:</span> {fm.deadlineHint}
        </p>
      )}
      {fm.grading.length > 0 && (
        <div>
          <h2 className="text-headline">{s.grading}</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            {fm.grading.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      )}
      {fm.checklist.length > 0 && (
        <div>
          <h2 className="text-headline mb-4">{s.checklist}</h2>
          <Checklist course={item.courseSlug} itemId={item.id} items={fm.checklist} locale={locale} />
        </div>
      )}
    </section>
  );
}
