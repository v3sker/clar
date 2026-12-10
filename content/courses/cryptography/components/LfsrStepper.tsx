/**
 * Module 3: an LFSR clock by clock. Every value comes from ../lib/stream/lfsr
 * (tested); this component only draws the register and fills <Stepper>.
 */
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { cell, lfsrRun, type LfsrStep } from "../lib/stream/lfsr";

const CELL = 44;
const GAP = 8;

/** The register before a clock: cells b_{n−1} … b_0, tapped cells marked, feedback loop and output. */
function Register({ step, taps }: { step: LfsrStep; taps: number[] }) {
  const n = step.before.length;
  const x0 = 70;
  const width = x0 + n * (CELL + GAP) + 80;
  const cx = (j: number) => x0 + (n - 1 - j) * (CELL + GAP) + CELL / 2;
  const top = 34;
  const loopY = top + CELL + 46;
  const xorX = (cx(Math.max(...taps)) + cx(Math.min(...taps))) / 2;
  const desc = `Registrul ${step.before}; celulele ${taps.map((j) => `b${j}`).join(" și ")} sunt marcate, XOR-ul lor dă ${step.feedback}, care intră în stânga; b0 = ${step.out} iese în dreapta.`;
  return (
    <svg viewBox={`0 0 ${width} ${loopY + 26}`} width={width} role="img" aria-label={desc} fontFamily="var(--font-sans)" style={{ maxWidth: "100%", height: "auto" }}>
      <defs>
        <marker id="lfsr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      {Array.from({ length: n }, (_, k) => {
        const j = n - 1 - k;
        const tapped = taps.includes(j);
        const x = x0 + k * (CELL + GAP);
        return (
          <g key={j}>
            <text x={x + CELL / 2} y={top - 10} textAnchor="middle" fontSize="12" fill="var(--fg-muted)">{`b${j}`}</text>
            <rect x={x} y={top} width={CELL} height={CELL} rx="8" fill={tapped ? "var(--accent-soft)" : "var(--bg-sunken)"} stroke={tapped ? "var(--accent)" : "var(--separator-strong)"} strokeWidth="1.5" />
            <text x={x + CELL / 2} y={top + CELL / 2 + 6} textAnchor="middle" fontSize="18" fontWeight="600" fontFamily="var(--font-mono)" fill={tapped ? "var(--accent)" : "var(--fg)"}>{cell(step.before, j)}</text>
            {tapped && <line x1={x + CELL / 2} y1={top + CELL} x2={x + CELL / 2} y2={loopY - 14} stroke="var(--accent)" strokeWidth="1.5" />}
          </g>
        );
      })}
      {/* taps → XOR → back to the input cell */}
      <line x1={cx(Math.max(...taps))} y1={loopY - 14} x2={cx(Math.min(...taps))} y2={loopY - 14} stroke="var(--accent)" strokeWidth="1.5" />
      <line x1={xorX} y1={loopY - 14} x2={xorX} y2={loopY - 12} stroke="var(--accent)" strokeWidth="1.5" />
      <circle cx={xorX} cy={loopY} r="12" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1.5" />
      <path d={`M${xorX - 7} ${loopY}h14M${xorX} ${loopY - 7}v14`} stroke="var(--accent)" strokeWidth="1.5" />
      <path d={`M${xorX - 12} ${loopY} H${x0 - 24} V${top + CELL / 2} H${x0 - 3}`} fill="none" stroke="var(--fg-muted)" strokeWidth="1.5" markerEnd="url(#lfsr-arrow)" />
      <text x={x0 - 30} y={loopY + 4} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--accent)">{step.feedback}</text>
      {/* output */}
      <line x1={cx(0) + CELL / 2} y1={top + CELL / 2} x2={cx(0) + CELL / 2 + 40} y2={top + CELL / 2} stroke="var(--fg-muted)" strokeWidth="1.5" markerEnd="url(#lfsr-arrow)" />
      <text x={cx(0) + CELL / 2 + 52} y={top + CELL / 2 + 6} fontSize="18" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--success)">{step.out}</text>
    </svg>
  );
}

/** Clocks an LFSR `count` times from `state` (written b_{n−1} … b_0) with feedback from `taps`. */
export function LfsrStepper({ state, taps, count, title }: { state: string; taps: number[]; count: number; title?: string }) {
  const run = lfsrRun(state, taps, count);
  const steps: StepData[] = run.map((s, i) => {
    const keystream = run.slice(0, i + 1).map((r) => r.out).join("");
    const xor = s.tapped.join(" ⊕ ");
    return {
      title: `Tactul ${s.t}`,
      visual: <Register step={s} taps={taps} />,
      values: { stare: s.before, ieșire: s.out, feedback: s.feedback, după: s.after },
      detail: `Iese b0 = ${s.out}. Feedback: ${taps.map((j) => `b${j}`).join(" ⊕ ")} = ${xor} = ${s.feedback}. Toți biții se mută cu o celulă spre dreapta, iar ${s.feedback} intră în b${state.length - 1}: ${s.after}. Cheia fluidă până acum: ${keystream}.`,
    };
  });
  return <Stepper title={title ?? `LFSR cu ${state.length} celule, starea inițială ${state}`} steps={steps} columns={["stare", "ieșire", "feedback", "după"]} />;
}
