/**
 * Trivium (De Cannière & Preneel, eSTREAM hardware profile), in the notation
 * of Tema 3, slides 56–73: a 288-bit state s1…s288, numbered from 1, split
 * into three registers A = s1…s93, B = s94…s177, C = s178…s288.
 *
 * Bits are plain 0/1 numbers. Keys and IVs are given as K1…K80 / IV1…IV80
 * in slide order (a string of 80 "0"/"1", spaces ignored); no byte packing.
 */

export type Bit = 0 | 1;
/** s[0] is s1, …, s[287] is s288. */
export type TriviumState = Bit[];

export const STATE_BITS = 288;
export const KEY_BITS = 80;
export const IV_BITS = 80;
export const WARMUP_ROUNDS = 4 * STATE_BITS; // 1152, slide 70

/** The three registers as 1-based global position ranges (slide 58). */
export const REGISTERS = [
  { name: "A", from: 1, to: 93 },
  { name: "B", from: 94, to: 177 },
  { name: "C", from: 178, to: 288 },
] as const;

/** Positions read by t1, t2, t3 (slide 62). */
export const OUTPUT_TAPS = { t1: [66, 93], t2: [162, 177], t3: [243, 288] } as const;
/** AND pairs and the extra XOR tap of each feedback term (slide 63). */
export const FEEDBACK_TAPS = {
  t1: { and: [91, 92], xor: 171 },
  t2: { and: [175, 176], xor: 264 },
  t3: { and: [286, 287], xor: 69 },
} as const;

/** All 15 positions read in one iteration, sorted. */
export const ALL_TAPS: number[] = [
  ...Object.values(OUTPUT_TAPS).flat(),
  ...Object.values(FEEDBACK_TAPS).flatMap((f) => [...f.and, f.xor]),
].sort((a, b) => a - b);

export function parseBits(s: string, length?: number): Bit[] {
  const clean = s.replace(/\s+/g, "");
  if (!/^[01]*$/.test(clean)) throw new Error(`not a bit string: ${s}`);
  if (length !== undefined && clean.length !== length) throw new Error(`expected ${length} bits, got ${clean.length}`);
  return [...clean].map((c) => (c === "1" ? 1 : 0));
}

/** Read s_j with the slide numbering (1-based). */
export const at = (s: TriviumState, j: number): Bit => s[j - 1];

/** Initial state before warm-up (slides 69, 71): K ‖ 0^13, IV ‖ 0^4, 0^108 ‖ 111. */
export function triviumLoad(key: string | Bit[], iv: string | Bit[]): TriviumState {
  const k = typeof key === "string" ? parseBits(key, KEY_BITS) : key;
  const v = typeof iv === "string" ? parseBits(iv, IV_BITS) : iv;
  if (k.length !== KEY_BITS || v.length !== IV_BITS) throw new Error("Trivium needs an 80-bit key and an 80-bit IV");
  const s: TriviumState = new Array(STATE_BITS).fill(0);
  k.forEach((b, i) => (s[i] = b));
  v.forEach((b, i) => (s[93 + i] = b));
  s[285] = s[286] = s[287] = 1;
  return s;
}

/** Global positions holding a 1 (1-based). */
export const onePositions = (s: TriviumState): number[] => s.flatMap((b, i) => (b ? [i + 1] : []));

/** Padding zeros of registers A and B after loading key and IV: 93 − 80, 84 − 80. */
export const PADDING = { A: 93 - KEY_BITS, B: 84 - IV_BITS } as const;

export type TriviumTaps = {
  /** The 15 bits read, keyed by 1-based position. */
  read: Record<number, Bit>;
  t1: Bit;
  t2: Bit;
  t3: Bit;
  /** Output bit z = t1 ⊕ t2 ⊕ t3, computed before the feedback (slide 62). */
  z: Bit;
  and1: Bit;
  and2: Bit;
  and3: Bit;
  /** Feedback bits (slide 63): u1 enters B (s94), u2 enters C (s178), u3 enters A (s1). */
  u1: Bit;
  u2: Bit;
  u3: Bit;
  /** u1 ⊕ u2 ⊕ u3: what you get by computing the output after the feedback (problem 7c). */
  zWrongOrder: Bit;
};

/** One iteration's arithmetic from the 15 tap bits only (the shape of problem 7). */
export function triviumTapsFrom(read: Record<number, Bit>): TriviumTaps {
  const g = (j: number): Bit => {
    const b = read[j];
    if (b !== 0 && b !== 1) throw new Error(`missing bit s${j}`);
    return b;
  };
  const t1 = (g(66) ^ g(93)) as Bit;
  const t2 = (g(162) ^ g(177)) as Bit;
  const t3 = (g(243) ^ g(288)) as Bit;
  const z = (t1 ^ t2 ^ t3) as Bit;
  const and1 = (g(91) & g(92)) as Bit;
  const and2 = (g(175) & g(176)) as Bit;
  const and3 = (g(286) & g(287)) as Bit;
  const u1 = (t1 ^ and1 ^ g(171)) as Bit;
  const u2 = (t2 ^ and2 ^ g(264)) as Bit;
  const u3 = (t3 ^ and3 ^ g(69)) as Bit;
  const pick: Record<number, Bit> = {};
  for (const j of ALL_TAPS) pick[j] = g(j);
  return { read: pick, t1, t2, t3, z, and1, and2, and3, u1, u2, u3, zWrongOrder: (u1 ^ u2 ^ u3) as Bit };
}

export function triviumTaps(s: TriviumState): TriviumTaps {
  const read: Record<number, Bit> = {};
  for (const j of ALL_TAPS) read[j] = at(s, j);
  return triviumTapsFrom(read);
}

/** Shift the three registers right by one; u3 enters s1, u1 enters s94, u2 enters s178 (slide 64). */
export function triviumShift(s: TriviumState, u1: Bit, u2: Bit, u3: Bit): TriviumState {
  return [u3, ...s.slice(0, 92), u1, ...s.slice(93, 176), u2, ...s.slice(177, 287)];
}

export type TriviumStep = TriviumTaps & { before: TriviumState; after: TriviumState };

/** One iteration (slides 66–67): taps, output bit, feedback, shift. */
export function triviumStep(s: TriviumState): TriviumStep {
  const taps = triviumTaps(s);
  return { ...taps, before: s, after: triviumShift(s, taps.u1, taps.u2, taps.u3) };
}

/** Warm-up (slide 70): `rounds` state updates whose output bits are discarded. */
export function triviumWarmup(s: TriviumState, rounds = WARMUP_ROUNDS): TriviumState {
  let x = s;
  for (let i = 0; i < rounds; i++) x = triviumStep(x).after;
  return x;
}

/** Full initialization (slide 71): load, then 1152 discarded iterations. */
export const triviumInit = (key: string | Bit[], iv: string | Bit[]): TriviumState => triviumWarmup(triviumLoad(key, iv));

/** n keystream bits z1…zn from an initialized state, and the state after them. */
export function triviumKeystream(s: TriviumState, n: number): { z: Bit[]; state: TriviumState } {
  const z: Bit[] = [];
  let x = s;
  for (let i = 0; i < n; i++) {
    const st = triviumStep(x);
    z.push(st.z);
    x = st.after;
  }
  return { z, state: x };
}

/** Bits of one register (1-based inclusive range) as a "0101…" string. */
export const registerBits = (s: TriviumState, from: number, to: number): string => s.slice(from - 1, to).join("");
