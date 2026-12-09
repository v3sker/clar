"use client";
/**
 * Practice exam: intro → running (optional timer) → result with a per-module
 * breakdown and links back to the lessons. An attempt lives in memory; only
 * the finished result is stored (`recordExam`).
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconCheck, IconClock, IconRotate } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { useCourseProgress } from "@/progress/hooks";
import { getProgressStore } from "@/progress/store";
import { primaryButton, secondaryButton } from "./CheckCard";
import { drawExam, examKey, scoreExam, type ExamQuestion, type ExamScore } from "./exam";
import { emptyAnswer, isAnswered, type Answer } from "./grade";
import type { PreparedQuestion } from "./inline";
import { QuestionView } from "./QuestionView";

export type ExamPoolData = {
  module: string;
  moduleTitle: string;
  moduleNumber: number;
  count: number;
  /** Every question the exam may draw from this module. */
  questions: { quizId: string; prepared: PreparedQuestion; review: { href: string; title: string } }[];
};

type Props = {
  course: string;
  locale: string;
  config: { title?: string; timeLimit?: number; passPercent: number };
  pools: ExamPoolData[];
};

type Attempt = { drawn: (ExamQuestion & { prepared: PreparedQuestion; review: { href: string; title: string } })[]; deadline: number | null };

export function ExamRunner({ course, locale, config, pools }: Props) {
  const s = strings(locale);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<{ score: ExamScore; timedOut: boolean } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const history = useCourseProgress(course)?.exams;
  const total = pools.reduce((n, p) => n + Math.min(p.count, p.questions.length), 0);

  function begin() {
    const seed = `${Date.now()}-${Math.random()}`;
    const flat = pools.flatMap((p) => p.questions.map((q) => ({ module: p.module, quizId: q.quizId, question: q.prepared.question, prepared: q.prepared, review: q.review })));
    const drawn = drawExam({ pools: pools.map((p) => ({ module: p.module, count: p.count })) }, flat, seed) as Attempt["drawn"];
    setAnswers(Object.fromEntries(drawn.map((d) => [examKey(d), emptyAnswer(d.question)])));
    setResult(null);
    setAttempt({ drawn, deadline: config.timeLimit ? Date.now() + config.timeLimit * 60_000 : null });
    setLeft(config.timeLimit ? config.timeLimit * 60 : null);
    scrollTop();
  }

  function scrollTop() {
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const finish = useCallback(
    (timedOut: boolean, a: Attempt, given: Record<string, Answer>) => {
      const score = scoreExam(a.drawn, given);
      getProgressStore().recordExam(course, { at: new Date().toISOString(), score: score.score, total: score.total, byModule: score.byModule });
      setResult({ score, timedOut });
      setLeft(null);
      scrollTop();
    },
    [course],
  );

  // Countdown from a fixed deadline (not by counting ticks, so a throttled tab stays right).
  const latest = useRef({ attempt, answers });
  latest.current = { attempt, answers };
  useEffect(() => {
    if (!attempt?.deadline || result) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((attempt.deadline! - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) finish(true, latest.current.attempt!, latest.current.answers);
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [attempt, result, finish]);

  /* ------------------------------------------------------------------ intro */
  if (!attempt) {
    const best = history?.length ? Math.max(...history.map((e) => (e.total ? Math.round((e.score / e.total) * 100) : 0))) : null;
    return (
      <div ref={top} className="max-w-[var(--content-width)]">
        <p className="text-[1.0625rem] leading-relaxed text-fg-muted">{s.examIntro(total, pools.length)}</p>
        <ul className="text-caption mt-4 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-fg-muted">
          <li className="inline-flex items-center gap-1.5">
            <IconClock className="size-3.5" />
            {config.timeLimit ? s.examTimeLimit(config.timeLimit) : s.examUntimed}
          </li>
          <li>{s.examPass(config.passPercent)}</li>
        </ul>
        <button type="button" data-exam-start onClick={begin} className={`${primaryButton} mt-6`}>
          {s.examStart}
        </button>

        <h2 className="text-headline mt-12">{s.examAttempts}</h2>
        {!history ? null : history.length === 0 ? (
          <p className="mt-2 text-fg-muted">{s.examNoAttempts}</p>
        ) : (
          <>
            {best !== null && <p className="text-caption mt-1 text-fg-muted tabular-nums">{s.quizBest(best, history.length)}</p>}
            <ul data-exam-history className="mt-3 flex list-none flex-col gap-1.5 p-0">
              {[...history].reverse().slice(0, 8).map((e) => (
                <li key={e.at} className="flex items-baseline justify-between rounded-[var(--radius-sm)] bg-bg-sunken px-4 py-2 text-[0.9375rem] tabular-nums">
                  <span className="text-fg-muted">{new Date(e.at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</span>
                  <span className="font-medium">
                    {e.score}/{e.total}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  /* ----------------------------------------------------------------- result */
  if (result) {
    const { score } = result;
    const passed = score.percent >= config.passPercent;
    const modules = pools.filter((p) => score.byModule[p.module]);
    return (
      <div ref={top} className="max-w-[var(--content-width)] scroll-mt-24">
        <div role="status" data-exam-result={passed ? "passed" : "failed"} className={`rounded-[var(--radius-lg)] px-6 py-5 ${passed ? "bg-success-soft" : "bg-warn-soft"}`}>
          {result.timedOut && <p className="text-caption mb-2 font-medium">{s.examTimeUp}</p>}
          <p className="text-title tabular-nums">
            {score.score}/{score.total} · {score.percent}%
          </p>
          <p className="mt-1 font-medium">{passed ? s.examPassed : s.examFailed}</p>
          <p className="text-caption mt-1 text-fg-muted">{s.examPass(config.passPercent)}</p>
        </div>

        <h2 className="text-headline mt-10">{s.examByModule}</h2>
        <ul className="mt-3 flex list-none flex-col gap-3 p-0">
          {modules.map((p) => {
            const [c, t] = score.byModule[p.module];
            const missed = attempt.drawn.filter((d) => d.module === p.module && !score.results[examKey(d)]);
            const links = [...new Map(missed.map((d) => [d.review.href, d.review])).values()];
            return (
              <li key={p.module} data-exam-module={p.module} className="rounded-[var(--radius-md)] border border-separator bg-bg-elevated px-5 py-4">
                <div className="flex items-baseline justify-between gap-4">
                  <Link href={`/${locale}/${course}/#${p.module}`} className="font-semibold hover:text-accent">
                    {s.moduleLabel(p.moduleNumber)}: {p.moduleTitle}
                  </Link>
                  <span className="shrink-0 font-medium tabular-nums">
                    {c}/{t}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg-sunken">
                  <div className={`h-full rounded-full ${c === t ? "bg-success" : "bg-warn"}`} style={{ width: `${t ? (c / t) * 100 : 0}%` }} />
                </div>
                {links.length > 0 && (
                  <p className="text-caption mt-3 text-fg-muted">
                    {s.examReview}:{" "}
                    {links.map((l, i) => (
                      <span key={l.href}>
                        {i > 0 && ", "}
                        <Link href={l.href} className="text-accent underline underline-offset-2">
                          {l.title}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        <ol className="mt-10 flex list-none flex-col gap-4 p-0 [&>li]:!mt-0">
          {attempt.drawn.map((d, i) => (
            <li key={examKey(d)} className="rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] sm:p-6">
              <QuestionView
                prepared={d.prepared}
                value={answers[examKey(d)]}
                onChange={() => {}}
                checked
                correct={score.results[examKey(d)]}
                locale={locale}
                label={s.examQuestionOf(i + 1, attempt.drawn.length)}
              />
              {!score.results[examKey(d)] && (
                <p className="text-caption mt-3">
                  <Link href={d.review.href} className="text-accent underline underline-offset-2">
                    {s.examReview}: {d.review.title}
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ol>

        <button type="button" data-exam-again onClick={() => setAttempt(null)} className={`${secondaryButton} mt-8`}>
          <IconRotate className="size-4" />
          {s.examNew}
        </button>
      </div>
    );
  }

  /* ---------------------------------------------------------------- running */
  const unanswered = attempt.drawn.filter((d) => !isAnswered(d.question, answers[examKey(d)])).length;
  const mm = left === null ? "" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <form
      data-exam-running
      onSubmit={(e) => {
        e.preventDefault();
        if (unanswered > 0 && !window.confirm(s.examSubmitConfirm(unanswered))) return;
        finish(false, attempt, answers);
      }}
      className="max-w-[var(--content-width)]"
    >
      <div ref={top} className="scroll-mt-24" />
      {left !== null && (
        <div className="material-strong sticky top-16 z-20 -mx-1 mb-5 flex items-center justify-between rounded-full border border-[var(--material-edge)] px-5 py-2 shadow-[var(--shadow-md)]">
          <span className="text-caption text-fg-muted">{s.examTimeLeft}</span>
          <span data-exam-timer className={`font-mono text-[1.0625rem] font-medium tabular-nums ${left <= 60 ? "text-danger" : ""}`}>
            {mm}
          </span>
        </div>
      )}
      <ol className="flex list-none flex-col gap-4 p-0 [&>li]:!mt-0">
        {attempt.drawn.map((d, i) => (
          <li key={examKey(d)} className="rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] sm:p-6">
            <QuestionView
              prepared={d.prepared}
              value={answers[examKey(d)]}
              onChange={(a) => setAnswers((cur) => ({ ...cur, [examKey(d)]: a }))}
              checked={false}
              locale={locale}
              label={s.examQuestionOf(i + 1, attempt.drawn.length)}
            />
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="submit" data-exam-submit className={primaryButton}>
          <IconCheck className="size-4" strokeWidth={2.2} />
          {s.examSubmit}
        </button>
        <span className="text-caption text-fg-muted tabular-nums">
          {attempt.drawn.length - unanswered} / {attempt.drawn.length}
        </span>
      </div>
    </form>
  );
}
