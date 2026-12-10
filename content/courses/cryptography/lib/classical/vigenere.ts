/**
 * Polyalphabetic substitution (Tema 2, slides 90–101): Vigenère with a
 * repeated key, Beaufort and Autokey; problems 11, 12 and 14.
 * c_i = (m_i + k_{i mod p}) mod 26, m_i = (c_i − k_{i mod p}) mod 26.
 */
import { LATIN, codes, letters } from "./alphabet";
import { mod } from "./modular";

/** The key repeated to the length of the text, starting at key position `offset`. */
export function extendKey(key: string, length: number, offset = 0): string {
  let out = "";
  for (let i = 0; i < length; i++) out += key[(i + offset) % key.length];
  return out;
}

export function vigenereEncrypt(text: string, key: string, offset = 0): string {
  const k = codes(extendKey(key, text.length, offset));
  return letters(codes(text).map((m, i) => m + k[i]));
}

export function vigenereDecrypt(cipher: string, key: string, offset = 0): string {
  const k = codes(extendKey(key, cipher.length, offset));
  return letters(codes(cipher).map((c, i) => c - k[i]));
}

/**
 * The alignment mistake of problem 11: each fragment encrypted with the key
 * restarted from its first letter.
 */
export const vigenereRestartPerFragment = (fragments: readonly string[], key: string): string => fragments.map((f) => vigenereEncrypt(f, key)).join("");

/** The key row of the tabula recta: the alphabet shifted by the key letter (slide 91). */
export const tabulaRow = (keyLetter: string): string => letters(codes(LATIN).map((x) => x + codes(keyLetter)[0]));

/** The full 26×26 tabula recta, row r = alphabet shifted by r. */
export const tabulaRecta = (): string[] => [...LATIN].map(tabulaRow);

/** Beaufort: c = k − m (mod 26), and the same rule decrypts (slide 99). */
export function beaufort(text: string, key: string): string {
  const k = codes(extendKey(key, text.length));
  return letters(codes(text).map((m, i) => k[i] - m));
}

/** Plaintext autokey: the initial key, then the plaintext itself (slide 100). */
export function autokeyStream(text: string, key: string): string {
  return (key + text).slice(0, text.length);
}

export function autokeyEncrypt(text: string, key: string): string {
  const k = codes(autokeyStream(text, key));
  return letters(codes(text).map((m, i) => m + k[i]));
}

export function autokeyDecrypt(cipher: string, key: string): string {
  let plain = "";
  const c = codes(cipher);
  const k = codes(key);
  for (let i = 0; i < c.length; i++) {
    const ki = i < k.length ? k[i] : codes(plain[i - k.length])[0];
    plain += letters([c[i] - ki]);
  }
  return plain;
}

/** The shifts a known pair (plaintext, ciphertext) reveals: (c_i − m_i) mod 26 (problem 12). */
export const shiftsFromPair = (plain: string, cipher: string): number[] => codes(cipher).map((c, i) => mod(c - codes(plain)[i], 26));

/** The smallest p such that the shift sequence is consistent with period p (problem 12). */
export function minimalPeriod(shifts: readonly number[]): number {
  for (let p = 1; p <= shifts.length; p++) if (shifts.every((s, i) => i < p || s === shifts[i - p])) return p;
  return shifts.length;
}
