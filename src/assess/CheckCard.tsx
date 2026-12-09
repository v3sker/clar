"use client";
/**
 * `<Check q="quiz-id#question-id" />`: one question inside a lesson. Answer,
 * check, feedback, retry. The result goes into the quiz's `answered` map
 * (not its best/last/attempts: that is for the quiz page).
 */
import { useState } from "react";
import { IconCheck, IconRotate } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { useCourseProgress } from "@/progress/hooks";
import { getProgressStore } from "@/progress/store";
import { emptyAnswer, gradeQuestion, isAnswered, type Answer } from "./grade";
import type { PreparedQuestion } from "./inline";
import { QuestionView } from "./QuestionView";

export const primaryButton =
  "pressable inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-accent-fg hover:opacity-90 disabled:opacity-40 disabled:hover:opacity-40";
export const secondaryButton =
  "pressable inline-flex h-10 items-center gap-2 rounded-full border border-separator-strong px-5 text-[0.9375rem] font-medium text-fg hover:bg-bg-sunken";

export function CheckCard({ course, quizId, prepared, locale }: { course: string; quizId: string; prepared: PreparedQuestion; locale: string }) {
  const q = prepared.question;
  const s = strings(locale);
  const [answer, setAnswer] = useState<Answer>(() => emptyAnswer(q));
  const [checked, setChecked] = useState(false);
  const solved = useCourseProgress(course)?.quiz[quizId]?.answered[q.id] === true;
  const correct = checked && gradeQuestion(q, answer);

  function check() {
    if (!isAnswered(q, answer)) return;
    setChecked(true);
    getProgressStore().recordAnswer(course, quizId, q.id, gradeQuestion(q, answer));
  }
  function retry() {
    setAnswer(emptyAnswer(q));
    setChecked(false);
  }

  return (
    <form
      data-check={q.id}
      onSubmit={(e) => {
        e.preventDefault();
        if (!checked) check();
      }}
      className="not-prose my-5 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] sm:p-6"
    >
      <QuestionView prepared={prepared} value={answer} onChange={setAnswer} checked={checked} correct={correct} locale={locale} />
      <div className="mt-5 flex items-center gap-3">
        {checked ? (
          <button key="retry" type="button" onClick={retry} className={secondaryButton}>
            <IconRotate className="size-4" />
            {s.tryAgain}
          </button>
        ) : (
          <button key="submit" type="submit" disabled={!isAnswered(q, answer)} className={primaryButton}>
            {s.checkAnswer}
          </button>
        )}
        {solved && !checked && (
          <span data-solved className="text-caption inline-flex items-center gap-1.5 text-success">
            <IconCheck className="size-3.5" strokeWidth={2.2} />
            {s.solvedBefore}
          </span>
        )}
      </div>
    </form>
  );
}
