/**
 * Module 3 steppers for A5/1 and RC4: the steps come from ../lib/stream
 * (tested); these components only turn them into <Stepper> data, with
 * <BitGrid> (registers) and <LetterGrid> (the S array) visuals.
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { LetterGrid, type GridMark } from "@/components/mdx/LetterGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { A51_CLOCK, A51_LENGTHS, SLIDE_EXAMPLE, a51Trace, registerToString, stateFromOnes, stateFromStrings, type A51State, type A51Step } from "../lib/stream/a51";
import { extendKey, ksaTrace, prgaTrace } from "../lib/stream/rc4";

const WIDTH = 23;
/** Column of register bit p when a register is written most significant bit first. */
const colOf = (m: number, p: number) => A51_LENGTHS[m] - 1 - p;
const names = (moved: boolean[]) => moved.map((mv, m) => (mv ? `R${m + 1}` : "")).filter(Boolean).join(", ");

/**
 * The three registers written as on the slides (most significant bit first),
 * so the three output bits share the first column. Shorter registers are
 * padded on the right with "·" so the columns line up.
 */
function Registers({ state, step, title }: { state: A51State; step?: A51Step; title?: string }) {
  const rows = state.map((r, m) => {
    const bits = registerToString(r, 0).padEnd(WIDTH, "·");
    const clockCol = colOf(m, A51_CLOCK[m]);
    return {
      label: `R${m + 1}`,
      value: bits,
      op: step?.moved[m] ? "shl" : undefined,
      highlight: step ? `0, ${clockCol}` : undefined,
      tone: step ? (step.moved[m] ? ("success" as const) : ("warn" as const)) : undefined,
    };
  });
  return (
    <BitGrid
      title={title}
      rows={rows}
      spans={[{ range: "10-12", label: "biți de tact" }]}
    />
  );
}

/**
 * A5/1 clock by clock: the state before each clock, the output bit, the
 * clocking bits and the majority. Start from the slide example (default),
 * from three register strings, or from the positions of the ones.
 */
export function A51Steps({
  r1,
  r2,
  r3,
  ones,
  clocks = 5,
  title,
}: {
  r1?: string;
  r2?: string;
  r3?: string;
  ones?: [number[], number[], number[]];
  clocks?: number;
  title?: string;
}) {
  const start = ones ? stateFromOnes(ones) : r1 && r2 && r3 ? stateFromStrings(r1, r2, r3) : SLIDE_EXAMPLE;
  const trace = a51Trace(start, clocks);
  const zs = trace.map((s) => s.z).join("");
  const steps: StepData[] = trace.map((s, k) => {
    const z = zs.slice(0, k + 1);
    const stay = s.moved.map((mv, m) => (mv ? "" : `R${m + 1}`)).filter(Boolean);
    const fbText = s.fb
      .map((b, m) => (b === null ? null : `R${m + 1}₀ ← ${b}`))
      .filter(Boolean)
      .join(", ");
    return {
      title: `Tactul ${s.t}: z${sub(s.t)} = ${s.z}`,
      values: { z: s.z, "u₁u₂u₃": s.u.join(""), F: s.F, deplasate: names(s.moved), "cheie fluidă": z },
      detail: (
        <>
          Prima coloană dă z{sub(s.t)} = {s.before[0][18]} ⊕ {s.before[1][21]} ⊕ {s.before[2][22]} = {s.z}. Biții de tact sunt ({s.u.join(", ")}), deci F = {s.F}.
          {" "}Se deplasează {names(s.moved)}{stay.length ? `; ${stay.join(", ")} rămâne pe loc` : ""}. Biții noi de feedback: {fbText}.
        </>
      ),
      visual: <Registers state={s.before} step={s} />,
    };
  });
  const last = trace[trace.length - 1];
  steps.push({
    title: `După ${clocks} tacte`,
    values: { z: "—", "u₁u₂u₃": "—", F: "—", deplasate: "—", "cheie fluidă": zs },
    detail: (
      <>
        Starea finală: R1 = {registerToString(last.after[0])}, R2 = {registerToString(last.after[1])}, R3 = {registerToString(last.after[2])}. Primii {clocks} biți ai cheii fluide: {zs}.
      </>
    ),
    visual: <Registers state={last.after} />,
  });
  return <Stepper title={title ?? `A5/1: ${clocks} tacte`} steps={steps} columns={["z", "u₁u₂u₃", "F", "deplasate", "cheie fluidă"]} />;
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");

const idx = (n: number) => Array.from({ length: n }, (_, i) => String(i));
const cellsOf = (...rows: number[][]) => rows.map((r) => r.map(String));

/** RC4 KSA on a small array (N = 8 in the solved problems): j, the swap, and S after each step. */
export function Rc4KsaSteps({ keyBytes, n = 8, rounds, title }: { keyBytes: number[]; n?: number; rounds?: number; title?: string }) {
  const T = extendKey(keyBytes, n);
  const trace = ksaTrace(keyBytes, n, rounds ?? n);
  const steps: StepData[] = [
    {
      title: "Start",
      values: { i: "—", j: 0, S: idx(n).join(" ") },
      detail: <>S este permutarea identică, T repetă cheia ({keyBytes.join(", ")}) până la {n} elemente, j = 0.</>,
      visual: <LetterGrid cells={cellsOf(idx(n).map(Number), T)} rowHeaders={["S", "T"]} colHeaders={idx(n)} />,
    },
  ];
  for (const s of trace) {
    const marks: GridMark[] = [
      { col: s.i, tone: "note" },
      { cells: [[0, s.i], [0, s.j]], tone: "accent" },
    ];
    steps.push({
      title: `i = ${s.i}: j = ${s.j}`,
      values: { i: s.i, j: s.j, S: s.S.join(" ") },
      detail: (
        <>
          j = ({s.jBefore} + S{sub(s.i)} + T{sub(s.i)}) mod {n} = ({s.jBefore} + {s.Si} + {s.Ti}) mod {n} = {s.j}.{" "}
          {s.i === s.j ? <>i = j, deci interschimbarea nu schimbă nimic.</> : <>Se interschimbă S{sub(s.i)} și S{sub(s.j)}.</>}
        </>
      ),
      visual: <LetterGrid cells={cellsOf(s.S, T)} rowHeaders={["S", "T"]} colHeaders={idx(n)} marks={marks} />,
    });
  }
  return <Stepper title={title ?? `KSA, N = ${n}, cheia (${keyBytes.join(", ")})`} steps={steps} columns={["i", "j", "S"]} />;
}

/** RC4 PRGA from a given state: i, j, the swap, t and the output z = S_t. */
export function Rc4PrgaSteps({ S, i = 0, j = 0, count = 3, title }: { S: number[]; i?: number; j?: number; count?: number; title?: string }) {
  const n = S.length;
  const { steps: trace } = prgaTrace({ S, i, j }, count, n);
  const steps: StepData[] = trace.map((s, k) => {
    const Sbefore = k === 0 ? S : trace[k - 1].S;
    const jBefore = k === 0 ? j : trace[k - 1].j;
    const Z = trace.slice(0, k + 1).map((x) => x.z);
    const marks: GridMark[] = [
      { cells: [[0, s.i], [0, s.j]], tone: "accent" },
      { cells: [[0, s.t]], tone: "success" },
    ];
    return {
      title: `Pasul ${s.r}: z = ${s.z}`,
      values: { i: s.i, j: s.j, S: s.S.join(" "), t: s.t, z: s.z },
      detail: (
        <>
          i = {s.i}; j = ({jBefore} + S{sub(s.i)}) mod {n} = ({jBefore} + {Sbefore[s.i]}) mod {n} = {s.j}.{" "}
          {s.i === s.j ? "i = j: interschimbarea nu schimbă nimic." : `Se interschimbă S${sub(s.i)} și S${sub(s.j)}.`} Apoi t = (S{sub(s.i)} + S{sub(s.j)}) mod {n} = ({s.Si} + {s.Sj}) mod {n} = {s.t}, iar z = S{sub(s.t)} = {s.z}. Cheia fluidă: ({Z.join(", ")}).
        </>
      ),
      visual: <LetterGrid cells={cellsOf(s.S)} rowHeaders={["S"]} colHeaders={idx(n)} marks={marks} />,
    };
  });
  return <Stepper title={title ?? `PRGA, N = ${n}`} steps={steps} columns={["i", "j", "S", "t", "z"]} />;
}
