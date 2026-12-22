"use client";
/**
 * One question: inputs for every type, and the feedback after checking.
 * Controlled by its parent (Check card, quiz, exam), which owns the answer and
 * grading, so the same view serves all three.
 *
 * Accessibility: native radio/checkbox/text inputs (keyboard and screen readers
 * for free), a fieldset + legend per question, order questions use real
 * up/down buttons instead of drag only, and correct/incorrect is stated in
 * words and icons, never by colour alone.
 */
import { useId } from "react";
import { IconArrowDown, IconArrowUp, IconCheck, IconX } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { Workbench } from "@/components/php/Workbench";
import { formatAnswer, type Answer, type CodeAnswer } from "./grade";
import type { PreparedQuestion } from "./inline";

const Html = ({ html, className }: { html: string; className?: string }) => <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export type QuestionViewProps = {
  prepared: PreparedQuestion;
  value: Answer;
  onChange: (a: Answer) => void;
  /** Once checked the inputs lock and feedback shows. */
  checked: boolean;
  correct?: boolean;
  locale: string;
  /** Heading shown above the question text, e.g. "Întrebarea 2 din 5". */
  label?: string;
};

export function QuestionView({ prepared, value, onChange, checked, correct, locale, label }: QuestionViewProps) {
  const { question: q, html } = prepared;
  const s = strings(locale);
  const id = useId();
  const hint =
    q.type === "single" ? s.chooseOne : q.type === "multiple" ? s.chooseMany : q.type === "order" ? s.arrangeOrder : q.type === "numeric" ? s.typeNumber : q.type === "code" ? s.php.writeCode : s.typeText;

  return (
    <fieldset className="min-w-0" data-question={q.id} data-state={checked ? (correct ? "correct" : "incorrect") : "open"}>
      <legend className="mb-1 w-full p-0">
        {label && <span className="text-caption block font-medium text-accent tabular-nums">{label}</span>}
        <Html html={html.q} className="block text-[1.0625rem] leading-snug font-semibold" />
        <span className="text-caption mt-1 block font-normal text-fg-subtle">{hint}</span>
      </legend>

      {html.code && <Code html={html.code} />}

      <div className="mt-3">
        {q.type === "code" && (
          <Workbench
            key={checked ? "checked" : "open"}
            files={[
              checked && isCodeAnswer(value)
                ? { name: q.file, lang: "php", source: value.source, highlighted: <pre className="px-4"><code>{value.source}</code></pre> }
                : { name: q.file, lang: "php", source: q.starter, highlighted: <Html html={html.starter!} className="block" /> },
            ]}
            checks={q.tests}
            checkLabel={s.php.runTests}
            readOnly={checked}
            onChecked={(r) => onChange(r && { passed: r.passed, source: r.sources[q.file] })}
            locale={locale}
          />
        )}

        {(q.type === "single" || q.type === "multiple") && (
          <ul className="flex list-none flex-col gap-2 p-0 [&>li]:!mt-0">
            {q.options.map((_, i) => {
              const isCorrectOption = q.type === "single" ? q.answer === i : q.answer.includes(i);
              const selected = q.type === "single" ? value === i : Array.isArray(value) && value.includes(i);
              const state = checked ? (isCorrectOption ? "right" : selected ? "wrong" : "idle") : selected ? "selected" : "idle";
              return (
                <li key={i}>
                  <label
                    data-option-state={state}
                    className={`pressable flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                      checked ? "cursor-default" : "cursor-pointer hover:bg-bg-sunken"
                    } ${OPTION[state]}`}
                  >
                    <input
                      type={q.type === "single" ? "radio" : "checkbox"}
                      name={`${id}-${q.id}`}
                      className="sr-only"
                      checked={selected}
                      disabled={checked}
                      onChange={() => {
                        if (q.type === "single") onChange(i);
                        else {
                          const cur = Array.isArray(value) ? value : [];
                          onChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b));
                        }
                      }}
                    />
                    <span
                      aria-hidden
                      className={`mt-[0.2rem] grid size-[1.15rem] shrink-0 place-items-center border-[1.5px] ${q.type === "single" ? "rounded-full" : "rounded-[0.35rem]"} ${MARK[state]}`}
                    >
                      {state === "right" || state === "selected" ? <IconCheck className="size-3" strokeWidth={2.4} /> : state === "wrong" ? <IconX className="size-3" strokeWidth={2.4} /> : null}
                    </span>
                    <Html html={html.options![i]} className="min-w-0 flex-1 leading-snug" />
                    {checked && isCorrectOption && <span className="sr-only"> ({s.correct})</span>}
                    {checked && !isCorrectOption && selected && <span className="sr-only"> ({s.incorrect})</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        {(q.type === "numeric" || q.type === "text") && (
          <input
            type="text"
            aria-label={s.yourAnswer}
            inputMode={q.type === "numeric" ? "decimal" : "text"}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={checked}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              q.type === "text" && q.format === "hex" ? s.placeholderHex : q.type === "text" && q.format === "bits" ? s.placeholderBits : s.yourAnswer
            }
            className={`w-full max-w-sm rounded-[var(--radius-md)] border bg-bg-elevated px-4 py-2.5 text-[1.0625rem] outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default ${
              checked ? (correct ? "border-success bg-success-soft" : "border-danger bg-danger-soft") : "border-separator-strong"
            } ${q.type === "numeric" ? "font-mono tabular-nums" : ""}`}
          />
        )}

        {q.type === "order" && Array.isArray(value) && (
          <ol className="flex list-none flex-col gap-2 p-0 [&>li]:!mt-0">
            {value.map((optIndex, pos) => {
              const rightHere = q.answer[pos] === optIndex;
              const state = checked ? (rightHere ? "right" : "wrong") : "idle";
              const move = (to: number) => {
                const next = [...value];
                [next[pos], next[to]] = [next[to], next[pos]];
                onChange(next);
              };
              return (
                <li
                  key={optIndex}
                  data-option-state={state}
                  className={`flex items-center gap-3 rounded-[var(--radius-md)] border py-2 pr-2 pl-4 ${OPTION[state]}`}
                >
                  <span className="w-5 shrink-0 font-mono text-[0.9rem] text-fg-subtle tabular-nums">{pos + 1}.</span>
                  <Html html={html.options![optIndex]} className="min-w-0 flex-1 leading-snug" />
                  {checked ? (
                    <span className="grid size-8 shrink-0 place-items-center">
                      {rightHere ? <IconCheck className="size-4 text-success" strokeWidth={2.2} /> : <IconX className="size-4 text-danger" strokeWidth={2.2} />}
                      <span className="sr-only">{rightHere ? s.correct : s.incorrect}</span>
                    </span>
                  ) : (
                    <span className="flex shrink-0">
                      <MoveButton label={s.moveUp(q.options[optIndex])} disabled={pos === 0} onClick={() => move(pos - 1)}>
                        <IconArrowUp className="size-4" />
                      </MoveButton>
                      <MoveButton label={s.moveDown(q.options[optIndex])} disabled={pos === value.length - 1} onClick={() => move(pos + 1)}>
                        <IconArrowDown className="size-4" />
                      </MoveButton>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {checked && <Feedback prepared={prepared} value={value} correct={!!correct} locale={locale} />}
    </fieldset>
  );
}

function Code({ html }: { html: string }) {
  return <div className="question-code php-code mt-3 overflow-hidden rounded-[var(--radius-md)] border border-separator bg-bg-elevated" dangerouslySetInnerHTML={{ __html: html }} />;
}

const isCodeAnswer = (a: Answer): a is CodeAnswer => a !== null && typeof a === "object" && !Array.isArray(a);

const OPTION = {
  idle: "border-separator bg-bg-elevated",
  selected: "border-accent bg-accent-soft",
  right: "border-success bg-success-soft",
  wrong: "border-danger bg-danger-soft",
} as const;
const MARK = {
  idle: "border-separator-strong",
  selected: "border-accent bg-accent text-accent-fg",
  right: "border-success bg-success text-bg",
  wrong: "border-danger bg-danger text-bg",
} as const;

function MoveButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="pressable grid size-9 place-items-center rounded-full text-fg-muted hover:bg-bg-sunken hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function Feedback({ prepared, value, correct, locale }: { prepared: PreparedQuestion; value: Answer; correct: boolean; locale: string }) {
  const { question: q, html } = prepared;
  const s = strings(locale);
  const unanswered = value === null || value === "" || (Array.isArray(value) && value.length === 0 && q.type !== "order");
  const showCorrect = !correct && (q.type === "numeric" || q.type === "text" || q.type === "order" || unanswered);
  return (
    <div
      role="status"
      data-feedback={correct ? "correct" : "incorrect"}
      className={`mt-4 rounded-[var(--radius-md)] px-4 py-3 text-[0.975rem] leading-relaxed ${correct ? "bg-success-soft" : "bg-danger-soft"}`}
    >
      <p className={`flex items-center gap-2 font-semibold ${correct ? "text-success" : "text-danger"}`}>
        {correct ? <IconCheck className="size-4" strokeWidth={2.2} /> : <IconX className="size-4" strokeWidth={2.2} />}
        {correct ? s.correct : unanswered ? s.notAnswered : s.incorrect}
      </p>
      {showCorrect && (
        <p className="mt-1.5">
          <span className="text-fg-muted">{s.correctAnswerIs}:</span> <strong className="font-semibold">{formatAnswer(q)}</strong>
        </p>
      )}
      {html.solution && !correct && (
        <div className="mt-2">
          <p className="text-fg-muted">{s.correctAnswerIs}:</p>
          <Code html={html.solution} />
        </div>
      )}
      {html.explain && (
        <p className="mt-1.5">
          <span className="text-fg-muted">{s.explanation}:</span> <Html html={html.explain} />
        </p>
      )}
    </div>
  );
}
