"use client";
import { Children, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ControlButton, IconBack, IconForward, IconPause, IconPlay, IconReplay } from "./PlayerControls";
import { clampIndex, columnsOf, playTick, stepBy } from "./logic/stepper";

export type StepData = {
  /** Short name of the step, shown in the table and above the detail. */
  title: string;
  /** Explanation of what happens in this step. */
  detail?: ReactNode;
  /** Optional picture for this step (original SVG). Shown above the detail. */
  visual?: ReactNode;
  /** Named values after this step; become chips and table columns. */
  values?: Record<string, ReactNode>;
};

/** Declarative step for MDX: `<Stepper><Step title="…" values={{ r: 42 }}>text</Step></Stepper>`. */
export function Step(props: StepData & { children?: ReactNode }): null {
  void props;
  return null; // read by <Stepper>, never rendered on its own
}

type StepperProps = {
  /** Steps as data, e.g. computed by a pure function in a course's `lib/`. Or use <Step> children. */
  steps?: StepData[];
  children?: ReactNode;
  /** Heading above the player and caption of the table. */
  title?: string;
  /** Table columns (keys of `values`); default: all keys. */
  columns?: string[];
  /** Milliseconds per step while playing. */
  interval?: number;
  /** Client-side only: custom stage for a step, instead of `visual`. */
  render?: (step: StepData, index: number) => ReactNode;
};

function stepsFromChildren(children: ReactNode): StepData[] {
  return Children.toArray(children)
    .filter(isValidElement)
    .map((el) => el.props as StepData & { children?: ReactNode })
    .filter((p) => typeof p.title === "string")
    .map((p) => ({ title: p.title, detail: p.detail ?? p.children, visual: p.visual, values: p.values }));
}

/**
 * Steps through an algorithm: play / previous / next / slider, keyboard
 * accessible, interruptible (any manual input stops playback and takes over
 * from the current step), plus the full step table below so every step is
 * readable without JavaScript and in print.
 */
export function Stepper({ steps: stepProp, children, title, columns, interval = 1600, render }: StepperProps) {
  const steps = useMemo(() => stepProp ?? stepsFromChildren(children), [stepProp, children]);
  const count = steps.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  const cols = useMemo(() => columnsOf(steps, columns), [steps, columns]);
  const i = clampIndex(index, count);
  const step = steps[i];

  // Playback: one timeout per tick, so a manual change cancels and reschedules cleanly.
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      const { index: next, done } = playTick(i, count);
      setIndex(next);
      if (done) setPlaying(false);
    }, interval);
    return () => clearTimeout(t);
  }, [playing, i, count, interval]);

  const go = useCallback((next: number) => {
    setPlaying(false);
    setIndex(next);
  }, []);

  const toggle = () => {
    if (playing) return setPlaying(false);
    if (i >= count - 1) setIndex(0);
    setPlaying(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT") return; // the slider handles its own arrows
    if (e.key === "ArrowRight") go(stepBy(i, count, 1));
    else if (e.key === "ArrowLeft") go(stepBy(i, count, -1));
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(count - 1);
    else if (e.key === " " && t.tagName !== "BUTTON") toggle();
    else return;
    e.preventDefault();
  };

  if (count === 0) return null;

  return (
    <figure data-stepper className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <div
        ref={root}
        role="group"
        aria-label={title ?? "Pași"}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="outline-offset-[-2px] focus-visible:rounded-[var(--radius-lg)]"
      >
        {title && <p className="text-headline px-5 pt-4 sm:px-6">{title}</p>}

        <div className="px-5 pt-3 pb-4 sm:px-6" data-stage>
          <p className="text-caption font-medium text-fg-muted tabular-nums">
            Pasul {i + 1} din {count}
          </p>
          <div key={i} className="stepper-pane mt-2">
            {render ? render(step, i) : step.visual && <div className="mb-3 flex justify-center overflow-x-auto">{step.visual}</div>}
            <p className="text-headline">{step.title}</p>
            {step.detail && <div className="mt-1.5 text-[1rem] leading-relaxed text-fg-muted [&>*+*]:mt-2">{step.detail}</div>}
            {step.values && Object.keys(step.values).length > 0 && (
              <dl className="mt-3 flex flex-wrap gap-2">
                {Object.entries(step.values).map(([k, v]) => (
                  <div key={k} className="rounded-[var(--radius-sm)] bg-accent-soft px-2.5 py-1.5">
                    <dt className="text-caption text-fg-muted">{k}</dt>
                    <dd className="font-mono text-[0.95rem] font-medium tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        <div data-controls className="flex items-center gap-3 border-t border-separator bg-bg-sunken/60 px-4 py-3 print:hidden sm:px-5">
          <ControlButton label="Pasul anterior" onClick={() => go(stepBy(i, count, -1))} disabled={i === 0}>
            <IconBack />
          </ControlButton>
          <ControlButton label={playing ? "Pauză" : i >= count - 1 ? "Reia" : "Redă"} onClick={toggle} primary>
            {playing ? <IconPause /> : i >= count - 1 ? <IconReplay /> : <IconPlay />}
          </ControlButton>
          <ControlButton label="Pasul următor" onClick={() => go(stepBy(i, count, 1))} disabled={i >= count - 1}>
            <IconForward />
          </ControlButton>
          <input
            type="range"
            min={0}
            max={count - 1}
            step={1}
            value={i}
            onChange={(e) => go(clampIndex(Number(e.target.value), count))}
            aria-label="Pasul curent"
            aria-valuetext={`Pasul ${i + 1} din ${count}: ${step.title}`}
            className="stepper-slider min-w-0 flex-1"
          />
        </div>
      </div>

      <div className="overflow-x-auto border-t border-separator">
        <table className="w-full border-collapse text-[0.9rem]" aria-labelledby={`${id}-cap`}>
          <caption id={`${id}-cap`} className="text-caption px-5 pt-3 pb-1 text-left font-medium text-fg-muted sm:px-6">
            Toți pașii
          </caption>
          <thead>
            <tr className="text-left text-fg-muted">
              <th className="px-3 py-2 font-medium first:pl-5 sm:first:pl-6">#</th>
              <th className="px-3 py-2 font-medium">Pas</th>
              {cols.map((c) => (
                <th key={c} className="px-3 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {steps.map((s, n) => (
              <tr
                key={n}
                data-active={n === i || undefined}
                aria-current={n === i ? "step" : undefined}
                onClick={() => go(n)}
                className="stepper-row cursor-pointer border-t border-separator print:cursor-auto"
              >
                <td className="px-3 py-2 tabular-nums text-fg-muted first:pl-5 sm:first:pl-6">{n + 1}</td>
                <td className="px-3 py-2">{s.title}</td>
                {cols.map((c) => (
                  <td key={c} className="px-3 py-2 font-mono tabular-nums">
                    {s.values?.[c] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** Alias: `<Steps>` and `<Stepper>` are the same component. */
export const Steps = Stepper;
