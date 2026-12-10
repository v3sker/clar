/**
 * RC4 (Tema 3 - 2026, slides 37–53; Materialul teoretic - Tema N3, RC4).
 *
 * Generic in the array size N so the same code runs the real cipher (N = 256)
 * and the small didactic model of the solved problems (N = 8): every index
 * addition is taken mod N.
 */

export type KsaStep = {
  i: number;
  /** j before this step. */
  jBefore: number;
  /** S_i and T_i read in this step (from the already updated array). */
  Si: number;
  Ti: number;
  /** j = (jBefore + S_i + T_i) mod N. */
  j: number;
  /** S after swapping S_i and S_j. */
  S: number[];
};

/** The extended key T: the key repeated cyclically to length N (slide 40). */
export function extendKey(key: readonly number[], n = 256): number[] {
  if (key.length < 1 || key.length > n) throw new RangeError(`the key has 1…${n} elements`);
  return Array.from({ length: n }, (_, i) => key[i % key.length]);
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

function swap(S: number[], a: number, b: number) {
  const t = S[a];
  S[a] = S[b];
  S[b] = t;
}

/** KSA step by step (slides 43–44); `rounds` stops early (problem 4 asks for i = 0…3). */
export function ksaTrace(key: readonly number[], n = 256, rounds = n): KsaStep[] {
  const T = extendKey(key, n);
  const S = identity(n);
  const steps: KsaStep[] = [];
  let j = 0;
  for (let i = 0; i < rounds; i++) {
    const jBefore = j;
    const Si = S[i];
    j = (j + Si + T[i]) % n;
    swap(S, i, j);
    steps.push({ i, jBefore, Si, Ti: T[i], j, S: [...S] });
  }
  return steps;
}

/** The permutation S after the full KSA. */
export function ksa(key: readonly number[], n = 256): number[] {
  const steps = ksaTrace(key, n);
  return steps[steps.length - 1].S;
}

export type PrgaStep = {
  /** Step number r, from 1. */
  r: number;
  i: number;
  /** S_i read after updating i, before the swap: j = (j + S_i) mod N. */
  j: number;
  /** S after swapping S_i and S_j. */
  S: number[];
  /** S_i and S_j after the swap. */
  Si: number;
  Sj: number;
  t: number;
  /** Keystream element z = S_t. */
  z: number;
};

export type PrgaState = { S: number[]; i: number; j: number };

/** `count` PRGA steps from a given state (slides 45–47); the state is not reset between steps. */
export function prgaTrace(start: PrgaState, count: number, n = start.S.length): { steps: PrgaStep[]; end: PrgaState } {
  const S = [...start.S];
  let { i, j } = start;
  const steps: PrgaStep[] = [];
  for (let r = 1; r <= count; r++) {
    i = (i + 1) % n;
    j = (j + S[i]) % n;
    swap(S, i, j);
    const t = (S[i] + S[j]) % n;
    steps.push({ r, i, j, S: [...S], Si: S[i], Sj: S[j], t, z: S[t] });
  }
  return { steps, end: { S, i, j } };
}

/** `count` keystream bytes of RC4 for a key (N = 256). */
export function rc4Keystream(key: readonly number[], count: number): number[] {
  return prgaTrace({ S: ksa(key), i: 0, j: 0 }, count).steps.map((s) => s.z);
}

/** c_r = m_r ⊕ z_r; the same call decrypts. */
export function rc4Crypt(key: readonly number[], data: readonly number[]): number[] {
  const z = rc4Keystream(key, data.length);
  return data.map((m, r) => m ^ z[r]);
}

/** XOR element by element with a keystream (problems 5–6 with 3-bit elements). */
export function xorWith(data: readonly number[], z: readonly number[]): number[] {
  if (z.length < data.length) throw new RangeError("keystream shorter than the data");
  return data.map((m, r) => m ^ z[r]);
}

/**
 * A message cut into fragments: either the keystream continues across
 * fragments (correct) or the generator restarts for each fragment, so every
 * fragment reuses the start of the keystream (problem 6).
 */
export function encryptFragments(data: readonly number[], z: readonly number[], size: number, restart: boolean): number[] {
  const out: number[] = [];
  for (let k = 0; k < data.length; k += size) {
    const frag = data.slice(k, k + size);
    const offset = restart ? 0 : k;
    out.push(...frag.map((m, r) => m ^ z[offset + r]));
  }
  return out;
}

export const toHex = (bytes: readonly number[]): string => bytes.map((b) => b.toString(16).padStart(2, "0")).join(" ");
export const bytesOf = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
