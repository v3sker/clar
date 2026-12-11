/**
 * Knapsack problem and the Merkle–Hellman cryptosystem (module 5, lessons
 * knapsack and merkle-hellman). Vectors are bigint arrays, blocks are bit
 * strings ("10010"), permutations are 1-based as on the slides: b_i = t·a_π(i) mod m.
 */
import { gcd, mod, modInverse } from "./arith";

export const sum = (v: readonly bigint[]): bigint => v.reduce((s, x) => s + x, 0n);

/* ---------- 5-bit text coding: space = 0, A = 1, …, Z = 26 ---------- */

const ALPHABET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function charBits(ch: string): string {
  const v = ch.length === 1 ? ALPHABET.indexOf(ch) : -1;
  if (v < 0) throw new RangeError(`"${ch}" is not A–Z or space`);
  return v.toString(2).padStart(5, "0");
}

/** Text → blocks of n bits; the last block is padded with zeros on the right. */
export function textToBlocks(text: string, n: number): string[] {
  const bits = [...text].map(charBits).join("");
  const out: string[] = [];
  for (let i = 0; i < bits.length; i += n) out.push(bits.slice(i, i + n).padEnd(n, "0"));
  return out;
}

/** Blocks → text. Bits left over after the last whole character are dropped. */
export function blocksToText(blocks: readonly string[]): string {
  const bits = blocks.join("");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    const ch = ALPHABET[parseInt(bits.slice(i, i + 5), 2)];
    if (ch === undefined) throw new RangeError("not a 5-bit character code");
    out += ch;
  }
  return out;
}

/* ---------- The knapsack ---------- */

function checkBlock(v: readonly bigint[], x: string) {
  if (x.length !== v.length || /[^01]/.test(x)) throw new RangeError(`block "${x}" does not fit a vector of ${v.length}`);
}

/** Σ vᵢxᵢ: the knapsack function, and also Merkle–Hellman encryption of one block. */
export function weightedSum(v: readonly bigint[], x: string): bigint {
  checkBlock(v, x);
  return sum(v.filter((_, i) => x[i] === "1"));
}

/** Every block with Σ vᵢxᵢ = k, by trying all 2ⁿ of them (small n only). */
export function solveAll(v: readonly bigint[], k: bigint): string[] {
  if (v.length > 16) throw new RangeError("solveAll is for n ≤ 16");
  const out: string[] = [];
  for (let i = 0; i < 2 ** v.length; i++) {
    const x = i.toString(2).padStart(v.length, "0");
    if (weightedSum(v, x) === k) out.push(x);
  }
  return out;
}

export function isSuperIncreasing(v: readonly bigint[]): boolean {
  let s = 0n;
  for (const a of v) {
    if (a <= s) return false;
    s += a;
  }
  return true;
}

export type GreedyRow = { /** 1-based index. */ i: number; a: bigint; before: bigint; take: boolean; after: bigint };
export type GreedyTrace = { rows: GreedyRow[]; /** x₁…xₙ, in the order of the vector. */ x: string; rest: bigint; solved: boolean };

/** Right-to-left greedy, one row per element (slides 23–24). */
export function greedy(v: readonly bigint[], k: bigint): GreedyTrace {
  if (k < 0n) throw new RangeError("greedy needs k ≥ 0");
  const rows: GreedyRow[] = [];
  let rest = k;
  for (let i = v.length; i >= 1; i--) {
    const a = v[i - 1];
    const take = a <= rest;
    const after = take ? rest - a : rest;
    rows.push({ i, a, before: rest, take, after });
    rest = after;
  }
  return { rows, x: [...rows].reverse().map((r) => (r.take ? "1" : "0")).join(""), rest, solved: rest === 0n };
}

/* ---------- Merkle–Hellman ---------- */

export type PrivateKey = { A: readonly bigint[]; m: bigint; t: bigint; /** 1-based; default: identity. */ pi?: readonly number[] };

export const identity = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/** The conditions of slides 25–26, one by one. */
export function checkKey({ A, m, t, pi = identity(A.length) }: PrivateKey) {
  const superIncreasing = isSuperIncreasing(A);
  const modulusOk = m > sum(A);
  const coprime = t >= 1n && t < m && gcd(t, m) === 1n;
  const permutation = [...pi].sort((a, b) => a - b).join() === identity(A.length).join();
  return { superIncreasing, modulusOk, coprime, permutation, valid: superIncreasing && modulusOk && coprime && permutation };
}

/** bᵢ = t·a_π(i) mod m. Does not validate, so lessons can show a bad key too. */
export function publicKey({ A, m, t, pi = identity(A.length) }: PrivateKey): bigint[] {
  return pi.map((p) => mod(t * A[p - 1], m));
}

export function inverseOfT({ m, t }: PrivateKey): bigint {
  const s = modInverse(t, m);
  if (s === null) throw new RangeError(`gcd(${t}, ${m}) ≠ 1`);
  return s;
}

export const encrypt = (B: readonly bigint[], blocks: readonly string[]): bigint[] => blocks.map((x) => weightedSum(B, x));

/** One block: k = s·c mod m, greedy on A gives z, then xᵢ = z_π(i). */
export function decryptTrace(key: PrivateKey, c: bigint) {
  const { A, m, pi = identity(A.length) } = key;
  const s = inverseOfT(key);
  const k = mod(s * c, m);
  const g = greedy(A, k);
  return { s, k, greedy: g, z: g.x, x: pi.map((p) => g.x[p - 1]).join("") };
}

/* ---------- The attack idea, on toy keys ---------- */

export type Trapdoor = { m: bigint; s: bigint; /** s·bᵢ mod m, in the order of B. */ A: bigint[] };

/**
 * Smallest (m, s) that turns B into a super-increasing vector (after sorting)
 * with sum < m. Any such pair decrypts, not only the owner's. Brute force:
 * shows Shamir's starting point, not his algorithm.
 */
export function findTrapdoor(B: readonly bigint[], maxM = 200n): Trapdoor | null {
  for (let m = 2n; m <= maxM; m++) {
    for (let s = 1n; s < m; s++) {
      const A = B.map((b) => mod(s * b, m));
      const sorted = [...A].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      if (sum(A) < m && isSuperIncreasing(sorted)) return { m, s, A };
    }
  }
  return null;
}

/** Decrypts c with a pair found by findTrapdoor: no t, π or original A needed. */
export function decryptWithTrapdoor({ m, s, A }: Trapdoor, c: bigint): string {
  const order = A.map((a, i) => ({ a, i })).sort((p, q) => (p.a < q.a ? -1 : 1));
  const z = greedy(order.map((o) => o.a), mod(s * c, m)).x;
  const x = Array<string>(A.length).fill("0");
  order.forEach((o, j) => (x[o.i] = z[j]));
  return x.join("");
}
