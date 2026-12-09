import type { Question } from "@/content/schema";

/**
 * Minimal knowledge-check card (workstream A). It shows the question and a
 * collapsible answer; workstream B replaces the body with the interactive
 * engine and records answers in progress (`quiz[quizId].answered`).
 * The question is resolved at build time from the course's quiz files.
 */
export function CheckCard({ question, label }: { question: Question; label: string }) {
  return (
    <div data-check={question.id} className="not-prose my-5 rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)]">
      <p className="font-medium">{question.q}</p>
      {"options" in question && (
        <ol className="mt-3 list-none space-y-1.5 pl-0 text-[0.975rem] text-fg-muted">
          {question.options.map((o, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="font-mono text-fg-subtle">{String.fromCharCode(65 + i)}.</span>
              <span>{o}</span>
            </li>
          ))}
        </ol>
      )}
      <details className="group mt-4">
        <summary className="cursor-pointer text-[0.9375rem] font-medium text-accent select-none">{label}</summary>
        <div className="mt-2 text-[0.975rem]">
          <p>
            <strong>{formatAnswer(question)}</strong>
          </p>
          {question.explain && <p className="mt-1.5 text-fg-muted">{question.explain}</p>}
        </div>
      </details>
    </div>
  );
}

export function formatAnswer(q: Question): string {
  const letter = (i: number) => String.fromCharCode(65 + i);
  switch (q.type) {
    case "single":
      return `${letter(q.answer)}. ${q.options[q.answer]}`;
    case "multiple":
      return q.answer.map((i) => `${letter(i)}. ${q.options[i]}`).join("; ");
    case "order":
      return q.answer.map((i) => q.options[i]).join(" → ");
    case "numeric":
      return String(q.answer);
    case "text":
      return Array.isArray(q.answer) ? q.answer[0] : q.answer;
  }
}
