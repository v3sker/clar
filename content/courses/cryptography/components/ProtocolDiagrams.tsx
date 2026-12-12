/**
 * Module 7: sequence diagrams for authentication protocols.
 *
 * <SequenceDiagram> only draws. <AuthSequence> and <AuthSteps> take a scenario
 * from ../lib/auth/protocols (tested), replay it, and draw what the model says:
 * every formula, check and verdict comes from there. Two sessions are told
 * apart by their label and line style; C is the attacker. On phones the arrows
 * give way to a list of messages.
 */
import type { ReactNode } from "react";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { SCENARIOS, replay, type Acceptance, type Check, type Scenario, type ScenarioName } from "../lib/auth/protocols";
import { PROBLEM_SCENARIOS, type ProblemScenarioName } from "../lib/auth/problems";

type AnyScenario = ScenarioName | ProblemScenarioName;
const ALL: Record<AnyScenario, Scenario> = { ...SCENARIOS, ...PROBLEM_SCENARIOS };

export type SequenceRow = {
  /** Session label ("I", "II"); leave out when there is only one. */
  s?: string;
  /** Number of the message inside its session. */
  step: number;
  /** "A", "B", "C" or "C(A)": anything starting with C is drawn in the attacker's column. */
  from: string;
  to: string;
  /** The message; `_X` becomes a subscript. */
  text: string;
  /** What the receiver checks. */
  checks?: Check[];
  /** Who checks. */
  checker?: string;
};

type DiagramProps = {
  messages: SequenceRow[];
  /** Outcome, shown under the last message. */
  verdict?: ReactNode;
  /** Walk-through mode: messages after this index are not yet sent. */
  current?: number;
};

/** "ID_B" → ID with a subscript B; "r_B^(II)" adds the session as a superscript. */
function Subs({ text }: { text: string }) {
  return text.split(/(_[A-Za-z0-9]+|\^\([IV]+\))/).map((part, i) =>
    i % 2 === 0 ? part : part.startsWith("_") ? <sub key={i}>{part.slice(1)}</sub> : <sup key={i}>{part.slice(1)}</sup>,
  );
}

const columnOf = (who: string) => (who.startsWith("C") ? "C" : who);

function Mark({ ok }: { ok: boolean }) {
  return (
    <>
      <svg viewBox="0 0 12 12" aria-hidden className="mt-[0.2em] size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {ok ? <path d="m2 6.5 2.8 2.8L10 3.2" /> : <path d="m2.5 2.5 7 7m0-7-7 7" />}
      </svg>
      <span className="sr-only">{ok ? "trece:" : "respins:"}</span>
    </>
  );
}

export function SequenceDiagram({ messages, verdict, current }: DiagramProps) {
  const used = new Set(messages.flatMap((m) => [columnOf(m.from), columnOf(m.to)]));
  const parties = ["A", "C", "B"].filter((p) => used.has(p));
  const columns = { gridTemplateColumns: `repeat(${parties.length * 2}, minmax(0, 1fr))` };
  // The middle of party k sits on grid line 2k+2 of a grid with two tracks per party.
  const line = (who: string) => 2 * parties.indexOf(columnOf(who)) + 2;
  const walking = current !== undefined;

  return (
    <div data-sequence className="w-full">
      <div aria-hidden className="hidden sm:grid" style={columns}>
        {parties.map((p, i) => (
          <div key={p} className="flex justify-center" style={{ gridColumn: `${2 * i + 1} / span 2` }}>
            <span className={`rounded-full px-3 py-1 text-[0.85rem] font-semibold ${p === "C" ? "bg-danger-soft text-danger" : "bg-bg-sunken text-fg"}`}>
              {p === "C" ? "C (adversarul)" : p}
            </span>
          </div>
        ))}
      </div>
      <ol className="relative m-0 list-none p-0 sm:pt-2">
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
          {parties.map((p, i) => (
            <div key={p} className={`absolute inset-y-0 border-l ${p === "C" ? "border-danger/30" : "border-separator-strong"}`} style={{ left: `${((2 * i + 1) / (2 * parties.length)) * 100}%` }} />
          ))}
        </div>
        {messages.map((m, i) => {
          const a = line(m.from);
          const b = line(m.to);
          const right = b > a;
          const second = m.s === "II";
          const future = walking && i > current;
          const failed = m.checks?.some((c) => !c.ok);
          return (
            <li
              key={i}
              aria-hidden={future || undefined}
              className={`relative grid py-2 transition-opacity duration-200 max-sm:border-t max-sm:border-separator max-sm:first:border-t-0 ${future ? "invisible opacity-0" : ""} ${
                walking && i !== current ? "max-sm:hidden sm:opacity-55" : ""
              }`}
              style={columns}
            >
              <div className="col-span-full flex items-center gap-2 text-[0.75rem] font-semibold tabular-nums sm:sr-only">
                <span className={`rounded-full border px-1.5 ${second ? "border-dashed border-fg-muted text-fg" : "border-accent text-accent"}`}>{m.s ? `${m.s}.${m.step}` : m.step}</span>
                <span className={columnOf(m.from) === "C" || columnOf(m.to) === "C" ? "text-danger" : "text-fg-muted"}>
                  {m.from} → {m.to}
                </span>
              </div>
              <div className="col-span-full sm:hidden">
                <p className="m-0 mt-1 font-mono text-[0.85rem] break-words">
                  <Subs text={m.text} />
                </p>
              </div>
              <div
                className="relative hidden justify-center px-1 text-center sm:flex"
                style={{ gridColumn: `${Math.min(a, b) - 1} / ${Math.max(a, b) + 1}`, gridRow: 2 }}
              >
                <span className="rounded bg-bg-elevated px-1 font-mono text-[0.85rem] leading-snug">
                  <Subs text={m.text} />
                </span>
              </div>
              <div aria-hidden className={`relative mt-1 hidden h-4 sm:block ${second ? "text-fg-muted" : "text-accent"}`} style={{ gridColumn: `${Math.min(a, b)} / ${Math.max(a, b)}`, gridRow: 3 }}>
                <span className={`absolute inset-x-0 top-1/2 border-t-[1.5px] border-current ${second ? "border-dashed" : ""}`} />
                <svg viewBox="0 0 10 10" className={`absolute top-1/2 mt-[0.75px] size-2.5 -translate-y-1/2 ${right ? "right-0" : "left-0 rotate-180"}`}>
                  <path d="M0 0 10 5 0 10z" fill="currentColor" />
                </svg>
                <span className={`absolute top-1/2 -translate-y-1/2 rounded-full border bg-bg-elevated px-1.5 text-[0.7rem] leading-4 font-semibold tabular-nums ${second ? "border-dashed border-fg-muted text-fg" : "border-accent"} ${right ? "left-2" : "right-2"}`}>
                  {m.s ? `${m.s}.${m.step}` : m.step}
                </span>
              </div>
              {!!m.checks?.length && (
                <div className={`col-span-full flex sm:mt-0.5 ${right ? "sm:justify-end" : "sm:justify-start"}`} style={{ gridRow: 4 }}>
                  <p className={`m-0 mt-1 max-w-full rounded-[var(--radius-sm)] px-2 py-1 text-[0.75rem] leading-snug sm:max-w-[72%] ${failed ? "bg-danger-soft" : "bg-bg-sunken"}`}>
                    <span className="font-semibold">{m.checker} verifică: </span>
                    {m.checks.map((c, k) => (
                      <span key={k} className={`mr-2 inline-flex items-start gap-1 ${c.ok ? "text-fg-muted" : "font-semibold text-danger"}`}>
                        <Mark ok={c.ok} />
                        <span>
                          <Subs text={c.text} />
                        </span>
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {verdict && (
        <div className={`mt-1 border-t border-separator pt-2 text-[0.9rem] leading-snug ${walking && current < messages.length - 1 ? "invisible max-sm:hidden" : ""}`}>{verdict}</div>
      )}
    </div>
  );
}

/** What the replay concluded, in words. */
function Verdict({ accepted, sessions }: { accepted: Acceptance[]; sessions: number }) {
  if (!accepted.length) return <p className="m-0 font-semibold">Verificarea eșuează: nimeni nu este autentificat.</p>;
  return (
    <ul className="m-0 list-none p-0">
      {accepted.map((a) => (
        <li key={`${a.s}${a.role}`}>
          <strong>{a.name} acceptă</strong>
          {sessions > 1 ? ` (sesiunea ${a.s})` : ""}: crede că vorbește cu {a.peer}.
        </li>
      ))}
    </ul>
  );
}

function load(name: AnyScenario) {
  const scenario = ALL[name];
  const run = replay(scenario);
  const many = scenario.sessions.length > 1;
  const rows: SequenceRow[] = run.messages.map((m) => ({ ...m, s: many ? m.s : undefined }));
  return { scenario, run, rows, verdict: <Verdict accepted={run.accepted} sessions={scenario.sessions.length} /> };
}

/** One protocol run or attack as a numbered sequence diagram. */
export function AuthSequence({ scenario, title }: { scenario: AnyScenario; title?: string }) {
  const { scenario: s, rows, verdict } = load(scenario);
  return (
    <figure data-auth-sequence={scenario} className="not-prose my-7 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated px-4 py-4 shadow-[var(--shadow-sm)] sm:px-6">
      <figcaption className="text-headline pb-3">{title ?? s.title}</figcaption>
      <SequenceDiagram messages={rows} verdict={verdict} />
    </figure>
  );
}

/** The same scenario walked message by message. */
export function AuthSteps({ scenario, title }: { scenario: AnyScenario; title?: string }) {
  const { scenario: s, rows, verdict } = load(scenario);
  const steps: StepData[] = rows.map((m, i) => ({
    title: `${m.s ? `${m.s}.${m.step}` : `Mesajul ${m.step}`}: ${m.from} → ${m.to}`,
    detail: s.messages[i].note && <Subs text={s.messages[i].note} />,
    visual: <SequenceDiagram messages={rows} current={i} verdict={verdict} />,
  }));
  return <Stepper title={title ?? s.title} steps={steps} interval={3200} />;
}
