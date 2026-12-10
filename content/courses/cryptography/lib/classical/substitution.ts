/**
 * Monoalphabetic substitution (Tema 2, slides 30–46): Caesar, Atbash, the
 * keyword-mixed alphabet and the affine cipher, plus the small analyses the
 * problem set asks for (problems 1–7, 9–10).
 */
import { LATIN, codes, letter, letters, mixedAlphabet } from "./alphabet";
import { gcd, mod, modInverse, units } from "./modular";

// ── Caesar (slides 35–36; problems 1–4, 6) ──────────────────────────────────

export const caesarEncrypt = (text: string, k: number): string => letters(codes(text).map((m) => m + k));
export const caesarDecrypt = (text: string, k: number): string => letters(codes(text).map((c) => c - k));

/** The positive shift that decrypts: 26 − k (mod 26). */
export const caesarInverseShift = (k: number): number => mod(-k, 26);

/** The key a known pair m ↦ c forces: k = (c − m) mod 26 (problem 2). */
export const caesarKeyFromPair = (m: string, c: string): number => mod(codes(c)[0] - codes(m)[0], 26);

/** Two Caesar encryptions in a row are one Caesar encryption with key k₁ + k₂ (problem 3). */
export const caesarCompose = (...keys: number[]): number => mod(keys.reduce((s, k) => s + k, 0), 26);

/** Number of ordered key tuples that give the same transformation: 26^(t − 1) (problem 3). */
export const tuplesPerTransformation = (t: number): number => 26 ** (t - 1);

/** Exhaustive search over N equally likely keys, without repetition: worst N, average (N + 1)/2 (problem 4). */
export const bruteForceEffort = (n: number): { worst: number; average: number } => ({ worst: n, average: (n + 1) / 2 });

// ── Atbash (slide 34) ───────────────────────────────────────────────────────

export const atbash = (text: string): string => letters(codes(text).map((m) => 25 - m));

// ── Keyword-mixed alphabet (slides 33, 37–38) ───────────────────────────────

/** Encrypt with a substitution alphabet: the i-th letter of A…Z becomes cipherAlphabet[i]. */
export function substitute(text: string, cipherAlphabet: string): string {
  return [...text].map((ch) => cipherAlphabet[LATIN.indexOf(ch)] ?? ch).join("");
}

export function unsubstitute(text: string, cipherAlphabet: string): string {
  return [...text].map((ch) => (cipherAlphabet.includes(ch) ? LATIN[cipherAlphabet.indexOf(ch)] : ch)).join("");
}

export const keywordAlphabet = (keyword: string): string => mixedAlphabet(keyword);

// ── Affine cipher (slides 39–46; problems 9–10) ─────────────────────────────

export const affineValid = (a: number, r = 26): boolean => gcd(a, r) === 1;

export function affineEncryptNum(x: number, a: number, b: number, r = 26): number {
  return mod(a * x + b, r);
}

export function affineDecryptNum(y: number, a: number, b: number, r = 26): number {
  const inv = modInverse(a, r);
  if (inv === null) throw new RangeError(`a = ${a} has no inverse modulo ${r}`);
  return mod(inv * (y - b), r);
}

export const affineEncrypt = (text: string, a: number, b: number): string => letters(codes(text).map((x) => affineEncryptNum(x, a, b)));
export const affineDecrypt = (text: string, a: number, b: number): string => letters(codes(text).map((y) => affineDecryptNum(y, a, b)));

/** The cipher alphabet of key (a, b): E(0), E(1), …, E(25) as letters (slide 44). */
export const affineAlphabet = (a: number, b: number): string => letters(Array.from({ length: 26 }, (_, x) => affineEncryptNum(x, a, b)));

/** Number of valid keys: φ(26)·26 = 312 (slide 46). */
export const affineKeyCount = (r = 26): number => units(r).length * r;

/** Letters of A…Z that collide under a non-invertible a: groups of plaintext letters with the same image. */
export function affineCollisions(a: number, b: number): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (let x = 0; x < 26; x++) {
    const y = letter(affineEncryptNum(x, a, b));
    out.set(y, [...(out.get(y) ?? []), letter(x)]);
  }
  return new Map([...out].filter(([, v]) => v.length > 1));
}

/** Every valid key (a, b) that maps each plaintext letter to its ciphertext letter (problem 10). */
export function affineKeysFromPairs(pairs: readonly [string, string][]): [number, number][] {
  const out: [number, number][] = [];
  for (const a of units(26))
    for (let b = 0; b < 26; b++)
      if (pairs.every(([m, c]) => affineEncryptNum(codes(m)[0], a, b) === codes(c)[0])) out.push([a, b]);
  return out;
}

/** All a in 0…25 (valid or not) solving the congruence a·Δm ≡ Δc (mod 26), for problem 10 (a). */
export function affineMultiplierCandidates(m1: string, c1: string, m2: string, c2: string): number[] {
  const dm = codes(m2)[0] - codes(m1)[0];
  const dc = codes(c2)[0] - codes(c1)[0];
  const out: number[] = [];
  for (let a = 0; a < 26; a++) if (mod(a * dm - dc, 26) === 0) out.push(a);
  return out;
}

// ── Equality pattern and frequencies (problem 7) ────────────────────────────

/** Each letter replaced by the order of its first appearance: QXQQY → [1, 2, 1, 1, 3]. */
export function equalityPattern(text: string): number[] {
  const first = new Map<string, number>();
  return [...text].map((ch) => {
    if (!first.has(ch)) first.set(ch, first.size + 1);
    return first.get(ch)!;
  });
}

export const samePattern = (a: string, b: string): boolean => a.length === b.length && equalityPattern(a).join() === equalityPattern(b).join();

/** The letter correspondences a compatible candidate forces, in order of first appearance. */
export function correspondences(plain: string, cipher: string): [string, string][] {
  const seen = new Map<string, string>();
  [...plain].forEach((p, i) => seen.has(p) || seen.set(p, cipher[i]));
  return [...seen];
}

// ── Injectivity of a table (problem 5) ──────────────────────────────────────

/** A transformation of {0, …, n − 1} given by its values; it allows unique decryption iff it is a bijection. */
export const isBijection = (values: readonly number[]): boolean => new Set(values).size === values.length && values.every((v) => v >= 0 && v < values.length);

export function inverseTable(values: readonly number[]): number[] {
  if (!isBijection(values)) throw new RangeError("not a bijection");
  const inv = Array<number>(values.length);
  values.forEach((v, m) => (inv[v] = m));
  return inv;
}

/** First pair of inputs with the same output, or null. */
export function firstCollision(values: readonly number[]): [number, number] | null {
  for (let i = 0; i < values.length; i++) for (let j = i + 1; j < values.length; j++) if (values[i] === values[j]) return [i, j];
  return null;
}
