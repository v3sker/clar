/**
 * Fibonacci linear feedback shift register (slide 16, Materialul teoretic
 * p. 34). Cells are written as on slide 16, from the input end to the output
 * end: state "b_{n−1} … b_1 b_0". Each clock
 *   1. outputs b_0,
 *   2. computes the feedback f = XOR of the tapped cells,
 *   3. shifts every cell one place towards the output and puts f into b_{n−1}.
 * With taps T the output sequence satisfies s_{t+n} = ⊕_{j∈T} s_{t+j}.
 */

export type LfsrStep = {
  /** Clock number, from 1. */
  t: number;
  /** State before the clock, "b_{n−1} … b_0" (leftmost = input cell). */
  before: string;
  /** Output bit b_0. */
  out: 0 | 1;
  /** Tapped bits, in the order of `taps`. */
  tapped: (0 | 1)[];
  /** Feedback bit, XOR of `tapped`. */
  feedback: 0 | 1;
  /** State after the clock. */
  after: string;
};

function check(state: string, taps: number[]) {
  if (!/^[01]+$/.test(state)) throw new Error(`not bits: ${state}`);
  const n = state.length;
  if (!taps.length || taps.some((j) => !Number.isInteger(j) || j < 0 || j >= n)) throw new Error(`bad taps for ${n} cells: ${taps}`);
}

/** Cell b_j of a state written "b_{n−1} … b_0". */
export function cell(state: string, j: number): 0 | 1 {
  return state[state.length - 1 - j] === "1" ? 1 : 0;
}

/** One clock: see the module comment. */
export function lfsrClock(state: string, taps: number[]): Omit<LfsrStep, "t"> {
  check(state, taps);
  const tapped = taps.map((j) => cell(state, j));
  const feedback = tapped.reduce<number>((a, b) => a ^ b, 0) as 0 | 1;
  const after = String(feedback) + state.slice(0, -1);
  return { before: state, out: cell(state, 0), tapped, feedback, after };
}

/** `count` clocks from `state`. */
export function lfsrRun(state: string, taps: number[], count: number): LfsrStep[] {
  const steps: LfsrStep[] = [];
  let s = state;
  for (let t = 1; t <= count; t++) {
    const step = { t, ...lfsrClock(s, taps) };
    steps.push(step);
    s = step.after;
  }
  return steps;
}

/** The first `count` keystream bits, as a string. */
export function lfsrKeystream(state: string, taps: number[], count: number): string {
  return lfsrRun(state, taps, count).map((s) => s.out).join("");
}

/** Clocks until the state first returns to `state` (the period of the state sequence). */
export function lfsrPeriod(state: string, taps: number[]): number {
  check(state, taps);
  const limit = 2 ** state.length;
  let s = state;
  for (let t = 1; t <= limit; t++) {
    s = lfsrClock(s, taps).after;
    if (s === state) return t;
  }
  // Not reached for an LFSR whose tap set contains b_0 (the update is then a bijection).
  throw new Error("state never returns");
}

/** Distinct periods over every nonzero start state, with how many states fall in each cycle length. */
export function lfsrPeriods(n: number, taps: number[]): Map<number, number> {
  const out = new Map<number, number>();
  for (let v = 1; v < 2 ** n; v++) {
    const p = lfsrPeriod(v.toString(2).padStart(n, "0"), taps);
    out.set(p, (out.get(p) ?? 0) + 1);
  }
  return out;
}

/** The smallest p ≥ 1 with bits[i] = bits[i+p] for every i in range (the period visible in a finite output). */
export function visiblePeriod(bits: string): number {
  for (let p = 1; p < bits.length; p++) {
    let ok = true;
    for (let i = 0; i + p < bits.length && ok; i++) ok = bits[i] === bits[i + p];
    if (ok) return p;
  }
  return bits.length;
}
