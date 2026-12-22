"use client";
import { Step, Stepper } from "@/components/mdx/Stepper";
import { TRACES, type TraceName, type TraceStep } from "../lib/trace";

const TITLES: Record<TraceName, string> = { while: "Ciclul while, instrucțiune cu instrucțiune", accumulator: "Cum crește o sumă", foreach: "Ciclul foreach pe chei și valori" };

/** The program with the running line marked, the variables and the output so far. */
export function CodeTrace({ of }: { of: TraceName }) {
  const { code, steps } = TRACES[of];
  return (
    <Stepper title={TITLES[of]} interval={1500}>
      {steps.map((s, i) => (
        <Step key={i} title={`Linia ${s.line}`} visual={<Frame code={code} step={s} previous={steps[i - 1]} />} values={{ ...s.vars }}>
          {s.note}
        </Step>
      ))}
    </Stepper>
  );
}

function Frame({ code, step, previous }: { code: string; step: TraceStep; previous?: TraceStep }) {
  return (
    <div className="grid w-full gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="overflow-x-auto rounded-[var(--radius-md)] border border-separator bg-bg-elevated py-2.5 font-mono text-[0.8125rem] leading-7">
        {code.split("\n").map((l, i) => (
          <div key={i} className={`flex min-w-max pr-4 whitespace-pre transition-colors ${i + 1 === step.line ? "bg-accent-soft shadow-[inset_3px_0_0_var(--accent)]" : ""}`}>
            <span className="w-9 shrink-0 pr-3 text-right text-fg-subtle">{i + 1}</span>
            {l}
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="min-h-24 rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-3">
          <p className="text-caption font-medium text-fg-muted">Variabile</p>
          <ul className="mt-1.5 flex list-none [&>li]:!mt-0 flex-col gap-1.5 !p-0">
            {Object.entries(step.vars).map(([k, v]) => (
              <li key={k} className={`!mt-0 flex justify-between gap-3 rounded-[var(--radius-sm)] px-2 py-1 font-mono text-[0.8125rem] ${previous && previous.vars[k] !== v ? "bg-accent-soft font-semibold" : "bg-bg-sunken"}`}>
                <span>{k}</span>
                <span className="min-w-0 wrap-anywhere">{v}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-h-16 rounded-[var(--radius-md)] border border-separator bg-bg-sunken p-3">
          <p className="text-caption font-medium text-fg-muted">Pe ecran</p>
          <p className="mt-1 font-mono text-[0.8125rem] wrap-anywhere">{step.output || " "}</p>
        </div>
      </div>
    </div>
  );
}
