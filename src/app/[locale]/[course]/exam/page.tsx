import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamRunner, type ExamPoolData } from "@/assess/ExamRunner";
import { prepareQuestion } from "@/assess/inline";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { examEligible, getCourse, itemHref, localize, type CourseEntry } from "@/content/loader";
import { courseParams } from "@/content/params";
import { strings } from "@/i18n";
import { courseOgImage, pageMetadata } from "@/og/metadata";

export const dynamicParams = false;
export const generateStaticParams = courseParams;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; course: string }> }): Promise<Metadata> {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  return pageMetadata({
    title: "Examen de probă",
    description: course && `${localize(course.meta.title, locale)}: ${localize(course.meta.description, locale)}`,
    path: `/${locale}/${slug}/exam/`,
    locale,
    image: course && courseOgImage(course, locale),
  });
}

/** Where to send a student who missed a question: the lessons that carry a Check for it, else the quiz. */
function reviewLink(course: CourseEntry, locale: string, moduleSlug: string, quizId: string, questionId: string) {
  const mod = course.modules.find((m) => m.slug === moduleSlug)!;
  const ref = `${quizId}#${questionId}`;
  const lesson = mod.items.find((i) => i.kind === "lesson" && !i.draft && (i.sources.ro?.body ?? "").includes(`q="${ref}"`));
  const target = lesson ?? mod.items.find((i) => i.quiz?.id === quizId) ?? mod.items[0];
  return { href: itemHref(locale, target), title: target.title };
}

export default async function ExamPage({ params }: { params: Promise<{ locale: string; course: string }> }) {
  const { locale, course: slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();
  const s = strings(locale);
  const exam = course.exam;

  const pools: ExamPoolData[] = (exam?.pools ?? []).map((pool) => {
    const mod = course.modules.find((m) => m.slug === pool.module)!;
    return {
      module: mod.slug,
      moduleTitle: localize(mod.meta.title, locale),
      moduleNumber: mod.number,
      count: pool.count,
      questions: examEligible(mod).map(({ quizId, question }) => ({
        quizId,
        prepared: prepareQuestion(question),
        review: reviewLink(course, locale, mod.slug, quizId, question.id),
      })),
    };
  });

  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
        <Link href={`/${locale}/${course.slug}/`} className="text-caption text-fg-muted hover:text-fg">
          {localize(course.meta.title, locale)}
        </Link>
        <h1 className="text-title mt-2 mb-6">{exam?.title ?? s.exam}</h1>
        {exam ? <ExamRunner course={course.slug} locale={locale} config={{ title: exam.title, timeLimit: exam.timeLimit, passPercent: exam.passPercent }} pools={pools} /> : <p className="text-fg-muted">{s.examSoon}</p>}
      </main>
    </div>
  );
}
