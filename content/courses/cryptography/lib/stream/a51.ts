/**
 * A5/1 (Tema 3 - 2026, slides 17–36; Materialul teoretic - Tema N3, A5/1).
 *
 * A register is an array of bits indexed as on the slides: index 0 is the
 * least significant bit, where the feedback bit enters; the register shifts
 * "to the left", towards higher indexes, and the highest bit drops out.
 * The slides print a register most significant bit first (R1₁₈ … R1₀).
 *
 * Bit helpers are local on purpose (lib/stream/bits.ts belongs to M3a).
 */

export type Bit = 0 | 1;
/** R1, R2, R3, each indexed 0 = least significant bit. */
export type A51State = [Bit[], Bit[], Bit[]];

export const A51_LENGTHS = [19, 22, 23] as const;
/** Clocking bits u1, u2, u3 (slide 23). */
export const A51_CLOCK = [8, 10, 10] as const;
/** Feedback taps (slide 22). */
export const A51_TAPS = [
  [13, 16, 17, 18],
  [20, 21],
  [7, 20, 21, 22],
] as const;
/** Output bits R1₁₈, R2₂₁, R3₂₂ (slide 25). */
export const A51_OUT = [18, 21, 22] as const;

const bitsOf = (s: string): Bit[] => [...s.replace(/\s+/g, "")].map((c) => {
  if (c !== "0" && c !== "1") throw new RangeError(`not a bit: ${c}`);
  return c === "1" ? 1 : 0;
});

/** A register written as on the slides (most significant bit first, spaces ignored). */
export function registerFromString(s: string, length: number): Bit[] {
  const b = bitsOf(s);
  if (b.length !== length) throw new RangeError(`expected ${length} bits, got ${b.length}`);
  return b.reverse();
}

/** A register as the slides write it: most significant bit first, in groups of 4. */
export function registerToString(r: readonly Bit[], group = 4): string {
  const s = [...r].reverse().join("");
  if (!group) return s;
  const parts: string[] = [];
  for (let i = 0; i < s.length; i += group) parts.push(s.slice(i, i + group));
  return parts.join(" ");
}

/** A state from the three registers written as on slide 30. */
export function stateFromStrings(r1: string, r2: string, r3: string): A51State {
  return [registerFromString(r1, 19), registerFromString(r2, 22), registerFromString(r3, 23)];
}

/** A state from the positions that hold 1 (solved problem 3 gives states this way). */
export function stateFromOnes(ones: [number[], number[], number[]]): A51State {
  return A51_LENGTHS.map((len, m) => {
    const r: Bit[] = Array(len).fill(0);
    for (const p of ones[m]) {
      if (p < 0 || p >= len) throw new RangeError(`R${m + 1} has no position ${p}`);
      r[p] = 1;
    }
    return r;
  }) as A51State;
}

/** Positions that hold 1, in increasing order. */
export function onesOf(r: readonly Bit[]): number[] {
  return r.flatMap((b, i) => (b ? [i] : []));
}

export const cloneState = (s: A51State): A51State => [[...s[0]], [...s[1]], [...s[2]]];

/** Majority F of three bits (slides 23–24). */
export const majority = (a: Bit, b: Bit, c: Bit): Bit => ((a & b) | (a & c) | (b & c)) as Bit;

/** Feedback bit of register m (0, 1, 2), computed from its current contents (slide 22). */
export function feedback(r: readonly Bit[], m: 0 | 1 | 2): Bit {
  return A51_TAPS[m].reduce<number>((acc, p) => acc ^ r[p], 0) as Bit;
}

/** Shift one register: the feedback enters at position 0, the top bit drops out. */
export function shiftRegister(r: readonly Bit[], m: 0 | 1 | 2): Bit[] {
  return [feedback(r, m), ...r.slice(0, -1)];
}

/** Keystream bit z = R1₁₈ ⊕ R2₂₁ ⊕ R3₂₂ (slide 25). */
export const outputBit = (s: A51State): Bit => (s[0][18] ^ s[1][21] ^ s[2][22]) as Bit;

export const clockBits = (s: A51State): [Bit, Bit, Bit] => [s[0][8], s[1][10], s[2][10]];

export type A51Step = {
  /** Clock number, from 1. */
  t: number;
  /** State before this clock. */
  before: A51State;
  /** Bit emitted before shifting (slide 25, step 1). */
  z: Bit;
  u: [Bit, Bit, Bit];
  F: Bit;
  /** Which registers shift: moved[m] is true when u_m = F. */
  moved: [boolean, boolean, boolean];
  /** Feedback bit of each register that shifts, null for the others. */
  fb: [Bit | null, Bit | null, Bit | null];
  /** State after this clock. */
  after: A51State;
};

/** One clock with majority control, as slides 25 and 28–29: emit z, compute F, shift the registers with u_m = F. */
export function a51Clock(s: A51State, t = 1): A51Step {
  const z = outputBit(s);
  const u = clockBits(s);
  const F = majority(...u);
  const moved = u.map((x) => x === F) as [boolean, boolean, boolean];
  const fb = moved.map((mv, m) => (mv ? feedback(s[m], m as 0 | 1 | 2) : null)) as A51Step["fb"];
  const after = s.map((r, m) => (moved[m] ? shiftRegister(r, m as 0 | 1 | 2) : [...r])) as A51State;
  return { t, before: cloneState(s), z, u, F, moved, fb, after };
}

/** n clocks from a given state: the trace for steppers and the slide example. */
export function a51Trace(s: A51State, n: number): A51Step[] {
  const steps: A51Step[] = [];
  let cur = cloneState(s);
  for (let t = 1; t <= n; t++) {
    const step = a51Clock(cur, t);
    steps.push(step);
    cur = step.after;
  }
  return steps;
}

/** The keystream bits of a trace, as a string ("01100" for slide 32). */
export const keystreamOf = (steps: readonly A51Step[]): string => steps.map((s) => s.z).join("");

/** The worked example of slides 30–32 (Exemplul 2.2.2 in the theoretical material). */
export const SLIDE_EXAMPLE: A51State = stateFromStrings(
  "0110 1011 1010 1001 011",
  "1010 1100 0010 1101 1001 11",
  "1100 0101 1011 0010 1010 010",
);

const zeroState = (): A51State => [Array(19).fill(0), Array(22).fill(0), Array(23).fill(0)] as A51State;

const shiftAll = (s: A51State): A51State => s.map((r, m) => shiftRegister(r, m as 0 | 1 | 2)) as A51State;

const xorBit0 = (s: A51State, b: Bit): A51State => s.map((r) => [(r[0] ^ b) as Bit, ...r.slice(1)]) as A51State;

/**
 * Initialization as on slides 33–35: registers zero; for each key bit K_i
 * (i = 0…63) XOR it into position 0 of every register, then shift every
 * register; the same for Count (22 bits); then 100 majority clocks whose
 * output is ignored.
 */
export function a51InitSlides(key: readonly Bit[], count: readonly Bit[]): A51State {
  let s = a51LoadSlides(key, count);
  for (let i = 0; i < 100; i++) s = a51Clock(s).after;
  return s;
}

/** n keystream bits after the slide initialization, emitted as on slide 25 (emit, then clock). */
export function a51KeystreamSlides(key: readonly Bit[], count: readonly Bit[], n = 114): Bit[] {
  return a51Trace(a51InitSlides(key, count), n).map((s) => s.z);
}

/**
 * Key bits as the reference implementation numbers them: K_i is bit (i mod 8)
 * of byte ⌊i/8⌋, least significant bit first. Count_i is bit i of the frame number.
 */
export function keyBitsFromBytes(key: readonly number[]): Bit[] {
  if (key.length !== 8) throw new RangeError("the key has 8 bytes");
  return Array.from({ length: 64 }, (_, i) => ((key[i >> 3] >> (i & 7)) & 1) as Bit);
}

export const frameBits = (frame: number): Bit[] => Array.from({ length: 22 }, (_, i) => ((frame >> i) & 1) as Bit);

/**
 * The reference implementation of Briceno, Goldberg and Wagner (1999,
 * "A pedagogical implementation of A5/1"), used only to test the primitives
 * above against its published vector. It orders the steps slightly
 * differently from the slides: during loading it shifts first and then XORs
 * the bit in; during generation it clocks first and then reads the output
 * bit. Returns the A→B and B→A blocks of 114 bits each.
 */
export function a51Reference(key: readonly number[], frame: number): { atob: Bit[]; btoa: Bit[] } {
  let s = a51LoadReference(keyBitsFromBytes(key), frameBits(frame));
  for (let i = 0; i < 100; i++) s = a51Clock(s).after;
  const block = (): Bit[] =>
    Array.from({ length: 114 }, () => {
      s = a51Clock(s).after;
      return outputBit(s);
    });
  const atob = block();
  const btoa = block();
  return { atob, btoa };
}

/** 114 bits packed into 15 bytes, most significant bit first, as the reference prints them. */
export function packBits(bits: readonly Bit[]): number[] {
  const out = Array(Math.ceil(bits.length / 8)).fill(0);
  bits.forEach((b, i) => (out[i >> 3] |= b << (7 - (i & 7))));
  return out;
}

/** Loading of K and Count as on slides 34–35: XOR into position 0, then shift all three. */
export function a51LoadSlides(key: readonly Bit[], count: readonly Bit[]): A51State {
  if (key.length !== 64) throw new RangeError("K has 64 bits");
  if (count.length !== 22) throw new RangeError("Count has 22 bits");
  let s = zeroState();
  for (const b of [...key, ...count]) s = shiftAll(xorBit0(s, b));
  return s;
}

/** Loading as in the reference implementation: shift all three, then XOR into position 0. */
export function a51LoadReference(key: readonly Bit[], count: readonly Bit[]): A51State {
  let s = zeroState();
  for (const b of [...key, ...count]) s = xorBit0(shiftAll(s), b);
  return s;
}

export { shiftAll as a51ShiftAll };
