"use client";
/**
 * The quiz page: every question of the quiz, one "check" for the whole set,
 * then per-question feedback and a score. The score (percent) goes into
 * progress; reaching QUIZ_PASS_PERCENT marks the quiz item complete.
 */
import { useRef, useState } from "react";
import { IconCheck, IconRotate } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { useCourseProgress } from "@/progress/hooks";
import { getProgressStore } from "@/progress/store";
import { primaryButton, secondaryButton } from "./CheckCard";
import { emptyAnswer, isAnswered, QUIZ_PASS_PERCENT, scoreQuestions, type Answer, type QuizScore } from "./grade";
import type { PreparedQuestion } from "./inline";
import { QuestionView } from "./QuestionView";

export function QuizRunner({ course, itemId, quizId, questions, locale }: { course: string; itemId: string; quizId: string; questions: PreparedQuestion[]; locale: string }) {
  const s = strings(locale);
  const start = () => Object.fromEntries(questions.map((p) => [p.question.id, emptyAnswer(p.question)])) as Record<string, Answer>;
  const [answers, setAnswers] = useState<Record<string, Answer>>(start);
  const [score, setScore] = useState<QuizScore | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const record = useCourseProgress(course)?.quiz[quizId];
  const answeredCount = questions.filter((p) => isAnswered(p.question, answers[p.question.id])).length;

  function submit() {
    const result = scoreQuestions(questions.map((p) => p.question), answers);
    setScore(result);
    const store = getProgressStore();
    store.recordQuiz(course, quizId, { score: result.percent, answered: result.results });
    if (result.passed) store.markDone(course, itemId, true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function retry() {
    setAnswers(start());
    setScore(null);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <form
      data-quiz={quizId}
      onSubmit={(e) => {
        e.preventDefault();
        if (!score) submit();
      }}
      className="not-prose max-w-[var(--content-width)]"
    >
      <div ref={top} className="scroll-mt-24" />
      {score ? (
        <div
          role="status"
          data-quiz-result={score.passed ? "passed" : "failed"}
          className={`rounded-[var(--radius-lg)] px-6 py-5 ${score.passed ? "bg-success-soft" : "bg-warn-soft"}`}
        >
          <p className="text-title tabular-nums">{score.percent}%</p>
          <p className="mt-1 font-medium">{s.quizScore(score.correct, score.total)}</p>
          <p className="mt-2 text-[0.9375rem] text-fg-muted">{score.passed ? s.quizPassed(QUIZ_PASS_PERCENT) : s.quizNotPassed(QUIZ_PASS_PERCENT)}</p>
          {record && record.attempts > 0 && (
            <p data-quiz-best className="text-caption mt-2 text-fg-muted tabular-nums">
              {s.quizBest(record.best, record.attempts)}
            </p>
          )}
        </div>
      ) : (
        <div>
          <p className="text-[0.9375rem] text-fg-muted">{s.quizIntro(questions.length, QUIZ_PASS_PERCENT)}</p>
          {record && record.attempts > 0 && (
            <p className="text-caption mt-1 inline-flex items-center gap-1.5 text-fg-muted tabular-nums">
              {record.best >= QUIZ_PASS_PERCENT && <IconCheck className="size-3.5 text-success" strokeWidth={2.2} />}
              {s.quizBest(record.best, record.attempts)}
            </p>
          )}
        </div>
      )}

      <ol className="mt-6 flex list-none flex-col gap-4 p-0 [&>li]:!mt-0">
        {questions.map((p, i) => (
          <li key={p.question.id} className="rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] sm:p-6">
            <QuestionView
              prepared={p}
              value={answers[p.question.id]}
              onChange={(a) => setAnswers((cur) => ({ ...cur, [p.question.id]: a }))}
              checked={!!score}
              correct={score?.results[p.question.id]}
              locale={locale}
              label={s.examQuestionOf(i + 1, questions.length)}
            />
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        {score ? (
          <button key="retry" type="button" onClick={retry} className={secondaryButton}>
            <IconRotate className="size-4" />
            {s.tryAgain}
          </button>
        ) : (
          <>
            <button key="submit" type="submit" disabled={answeredCount === 0} className={primaryButton}>
              {s.checkAnswers}
            </button>
            <span className="text-caption text-fg-muted tabular-nums">
              {answeredCount} / {questions.length}
            </span>
          </>
        )}
      </div>
    </form>
  );
}
