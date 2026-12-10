/**
 * Letters, codes and keyword helpers shared by the classical ciphers.
 * Convention of Tema 2 (slide 42): A = 0, B = 1, …, Z = 25.
 */
import { mod } from "./modular";

export const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** The 25-letter alphabet of Playfair, Polybius 5×5 and ADFGX: I and J share a cell. */
export const LATIN_NO_J = "ABCDEFGHIKLMNOPQRSTUVWXYZ";

/** Upper case, letters A–Z only: "Nu pot veni azi" → "NUPOTVENIAZI". */
export function lettersOnly(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

export function code(letter: string): number {
  const i = LATIN.indexOf(letter);
  if (i < 0) throw new RangeError(`not a letter A–Z: ${letter}`);
  return i;
}

export function letter(n: number): string {
  return LATIN[mod(n, 26)];
}

export const codes = (text: string): number[] => [...text].map(code);
export const letters = (nums: readonly number[]): string => nums.map(letter).join("");

/** Distinct characters in order of first appearance: "MARTOR" → "MARTO". */
export function uniqueChars(text: string): string {
  return [...new Set(text)].join("");
}

/**
 * Keyword-mixed alphabet (slides 33, 38): the distinct letters of the keyword,
 * then the rest of `alphabet` in order. Characters of the key that are not in
 * `alphabet` are dropped; with `merge` (e.g. J → I) they are mapped first.
 */
export function mixedAlphabet(keyword: string, alphabet = LATIN, merge: Record<string, string> = {}): string {
  const key = [...keyword.toUpperCase()].map((c) => merge[c] ?? c).filter((c) => alphabet.includes(c));
  return uniqueChars(key.join("") + alphabet);
}

/**
 * Column ranks of a transposition key (slide 16): rank 1 for the
 * alphabetically first letter; equal letters are ranked left to right.
 * ZEBRAS → [6, 3, 2, 4, 1, 5].
 */
export function keyRanks(key: string): number[] {
  const chars = [...key.toUpperCase()];
  const order = chars.map((c, i) => ({ c, i })).sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : a.i - b.i));
  const ranks = Array<number>(chars.length);
  order.forEach(({ i }, r) => (ranks[i] = r + 1));
  return ranks;
}

/**
 * Myszkowski ranks (slide 19): equal letters share a rank, ranks are dense.
 * TOMATO → [4, 3, 2, 1, 4, 3].
 */
export function denseRanks(key: string): number[] {
  const chars = [...key.toUpperCase()];
  const sorted = [...new Set(chars)].sort();
  return chars.map((c) => sorted.indexOf(c) + 1);
}

/** Split into groups of n characters for display: "ABCDEFG", 5 → "ABCDE FG". */
export function groups(text: string, n = 5): string {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += n) out.push(text.slice(i, i + n));
  return out.join(" ");
}
