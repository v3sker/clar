/**
 * The Caesar cipher over Z₂₆ (Tema 1 - 2026 CrSI, slides 71–78):
 * A ↔ 0, …, Z ↔ 25, E_k(m) = (m + k) mod 26, D_k(c) = (c − k) mod 26.
 * Characters that are not A–Z (spaces) are kept as they are.
 */

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

function shiftLetter(ch: string, k: number): string {
  const i = ALPHABET.indexOf(ch);
  return i < 0 ? ch : ALPHABET[mod(i + k, 26)];
}

export function caesarEncrypt(text: string, k: number): string {
  return [...text.toUpperCase()].map((ch) => shiftLetter(ch, k)).join("");
}

export function caesarDecrypt(text: string, k: number): string {
  return [...text.toUpperCase()].map((ch) => shiftLetter(ch, -k)).join("");
}

/** The key that undoes k as an encryption shift: 26 − k (mod 26) (slide 76). */
export function inverseKey(k: number): number {
  return mod(26 - k, 26);
}

/** The cipher alphabet for key k: the letter each of A…Z becomes (slide 73). */
export function shiftedAlphabet(k: number): string {
  return caesarEncrypt(ALPHABET, k);
}

/** Letters only, upper case: "maine din nou" → "MAINEDINNOU". */
export function lettersOnly(text: string): string {
  return text.toUpperCase().replace(/[^A-Z]/g, "");
}

/** Positions (0-based) where two equal-length strings differ. */
export function diffPositions(a: string, b: string): number[] {
  const out: number[] = [];
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) out.push(i);
  return out;
}
