/**
 * Module 4, lessons block-cipher-concept and sp-and-feistel: Hamming distance
 * (avalanche, slides 14–15, problem 2) and one didactic substitution–
 * permutation round C = π(S(P ⊕ K)) (slides 17–22, problem 3).
 *
 * Bit strings are written left to right, bit 1 first, as in the problems.
 * A permutation is given as the source positions (1-based) of the output
 * bits: π(b1…b6) = (b1, b4, b2, b5, b3, b6) is [1, 4, 2, 5, 3, 6].
 */

function checkBits(bits: string): string {
  if (!/^[01]+$/.test(bits)) throw new Error(`not bits: ${bits}`);
  return bits;
}

/** Bitwise XOR of two equal-length bit strings. */
export function xorBits(a: string, b: string): string {
  checkBits(a);
  checkBits(b);
  if (a.length !== b.length) throw new Error(`lengths differ: ${a.length} vs ${b.length}`);
  return [...a].map((x, i) => (x === b[i] ? "0" : "1")).join("");
}

/** Hamming distance: the number of 1s in a ⊕ b. */
export function hamming(a: string, b: string): number {
  return [...xorBits(a, b)].filter((x) => x === "1").length;
}

/** "A6" → "10100110" (each hex digit is 4 bits). */
export function hexToBits(hex: string): string {
  const h = hex.replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]+$/.test(h)) throw new Error(`not hex: ${hex}`);
  return [...h].map((d) => parseInt(d, 16).toString(2).padStart(4, "0")).join("");
}

/** "10011010" → "9A"; the length must be a multiple of 4. */
export function bitsToHex(bits: string): string {
  checkBits(bits);
  if (bits.length % 4) throw new Error(`${bits.length} bits is not whole hex digits`);
  return (bits.match(/..../g) ?? []).map((q) => parseInt(q, 2).toString(16).toUpperCase()).join("");
}

/** True when the table maps {0, …, len−1} onto itself without repeats. */
export function isBijective(table: number[]): boolean {
  const seen = new Set(table);
  return seen.size === table.length && table.every((y) => Number.isInteger(y) && y >= 0 && y < table.length);
}

/** Inverse of a bijective S-box table: inv[S[x]] = x. */
export function invertSbox(sbox: number[]): number[] {
  if (!isBijective(sbox)) throw new Error("S-box is not bijective, it has no inverse");
  const inv = new Array<number>(sbox.length);
  sbox.forEach((y, x) => (inv[y] = x));
  return inv;
}

/** Inputs of the table that share an output, e.g. [[6, 7]] for (6, 5, 0, 3, 7, 2, 1, 1). */
export function collisions(table: number[]): number[][] {
  const by = new Map<number, number[]>();
  table.forEach((y, x) => by.set(y, [...(by.get(y) ?? []), x]));
  return [...by.values()].filter((xs) => xs.length > 1);
}

/** Apply the S-box to each group of w bits. */
export function substitute(bits: string, sbox: number[], w: number): string {
  checkBits(bits);
  if (bits.length % w) throw new Error(`${bits.length} bits is not whole ${w}-bit groups`);
  if (sbox.length !== 2 ** w) throw new Error(`S-box needs ${2 ** w} entries`);
  return (bits.match(new RegExp(`.{${w}}`, "g")) ?? []).map((g) => sbox[parseInt(g, 2)].toString(2).padStart(w, "0")).join("");
}

/** Output bit i is input bit perm[i] (1-based source positions). */
export function permute(bits: string, perm: number[]): string {
  checkBits(bits);
  if (perm.length !== bits.length || !isBijective(perm.map((p) => p - 1))) throw new Error("not a permutation of the block");
  return perm.map((p) => bits[p - 1]).join("");
}

/** Inverse permutation in the same notation: if c_i = b_perm[i], then b_j = c_inv[j]. */
export function invertPerm(perm: number[]): number[] {
  const inv = new Array<number>(perm.length);
  perm.forEach((p, i) => (inv[p - 1] = i + 1));
  return inv;
}

export type SpRound = { sbox: number[]; w: number; perm: number[] };

/** The professor's round from problem 3: S on 3-bit groups, π = (b1, b4, b2, b5, b3, b6). */
export const PROBLEM3_ROUND: SpRound = { sbox: [6, 5, 0, 3, 7, 2, 1, 4], w: 3, perm: [1, 4, 2, 5, 3, 6] };

export type SpTrace = { p: string; k: string; x: string; s: string; c: string };

/** C = π(S(P ⊕ K)), with every intermediate value: x = P ⊕ K, s = S(x). */
export function spRound(p: string, k: string, r: SpRound = PROBLEM3_ROUND): SpTrace {
  const x = xorBits(p, k);
  const s = substitute(x, r.sbox, r.w);
  return { p, k, x, s, c: permute(s, r.perm) };
}

export type SpInverseTrace = { c: string; k: string; s: string; x: string; p: string };

/** P = S⁻¹(π⁻¹(C)) ⊕ K: the inverse operations in reverse order. */
export function spRoundInverse(c: string, k: string, r: SpRound = PROBLEM3_ROUND): SpInverseTrace {
  const s = permute(c, invertPerm(r.perm));
  const x = substitute(s, invertSbox(r.sbox), r.w);
  return { c, k, s, x, p: xorBits(x, k) };
}

/**
 * Our own demo, beyond the slides: the same round repeated with the same key,
 * to show how a one-bit difference spreads round after round (slide 22).
 * Returns the state after each round (index 0 is the input).
 */
export function spRounds(p: string, k: string, rounds: number, r: SpRound = PROBLEM3_ROUND): string[] {
  const out = [p];
  for (let i = 0; i < rounds; i++) out.push(spRound(out[i], k, r).c);
  return out;
}
