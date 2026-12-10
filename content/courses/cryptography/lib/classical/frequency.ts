/**
 * Frequency analysis (Tema 2, slides 66, 79; problem 7): a monoalphabetic
 * cipher keeps the letter counts and only renames the letters, so the
 * histogram of the ciphertext is the histogram of the plaintext, shifted
 * (Caesar) or shuffled (any substitution).
 *
 * No language statistics are typed in here. The reference profile is
 * computed from REFERENCE_RO, an original Romanian paragraph written for
 * this course (diacritics folded to plain letters), so every number the
 * histogram shows comes from code.
 */
import { LATIN, codes, lettersOnly } from "./alphabet";
import { caesarDecrypt } from "./substitution";

export const REFERENCE_RO = `
Criptografia clasică s-a născut din nevoia oamenilor de a trimite mesaje pe care
nu le poate citi oricine. Un comandant scria ordinele pe o fâșie de piele, un
negustor își nota prețurile cu semne știute doar de el, iar un îndrăgostit
ascundea scrisorile în cărți. Toate aceste metode aveau un punct slab comun:
limba în care era scris mesajul rămânea aceeași. Literele frecvente rămâneau
frecvente, cuvintele scurte se repetau, iar perechile obișnuite de litere apăreau
din nou și din nou. Un cititor răbdător număra semnele, compara numerele cu ce
știa despre limbă și ghicea, pas cu pas, cheia. Astfel au fost sparte multe
cifruri considerate sigure, de la scrisorile regilor până la telegramele din
timpul războaielor. Lecția acestei istorii este simplă: un cifru bun trebuie să
ascundă nu doar literele, ci și statistica limbii în care este scris textul.
`;

/** Count of each letter A…Z (index 0…25) in the letters of the text. */
export function letterCounts(text: string): number[] {
  const counts = Array<number>(26).fill(0);
  for (const c of codes(lettersOnly(text))) counts[c]++;
  return counts;
}

/** Relative frequencies (sum 1) of A…Z. */
export function relativeFrequencies(text: string): number[] {
  const counts = letterCounts(text);
  const total = counts.reduce((s, x) => s + x, 0);
  return counts.map((x) => (total ? x / total : 0));
}

/** Letters sorted by count, most frequent first; ties alphabetically. */
export function rankByFrequency(text: string): { letter: string; count: number }[] {
  return letterCounts(text)
    .map((count, i) => ({ letter: LATIN[i], count }))
    .sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter));
}

/** The reference profile of REFERENCE_RO. */
export const referenceProfile = (): number[] => relativeFrequencies(REFERENCE_RO);

/**
 * Score of a Caesar shift s: how well the letters of the ciphertext,
 * decrypted with s, follow the reference profile (Σ count·reference).
 */
export function shiftScores(cipher: string, profile: number[] = referenceProfile()): number[] {
  const counts = letterCounts(cipher);
  return Array.from({ length: 26 }, (_, s) => counts.reduce((sum, n, c) => sum + n * profile[(c - s + 26) % 26], 0));
}

/** All 26 shifts ranked by score, best first: the "crack the shift" table. */
export function crackCaesar(cipher: string, profile: number[] = referenceProfile()): { shift: number; score: number; plain: string }[] {
  const letters = lettersOnly(cipher);
  return shiftScores(letters, profile)
    .map((score, shift) => ({ shift, score, plain: caesarDecrypt(letters, shift) }))
    .sort((a, b) => b.score - a.score || a.shift - b.shift);
}

/**
 * Kasiski's idea (named on slide 101): sequences of `len` letters that repeat
 * in the ciphertext, with the distances between their occurrences. When the
 * same plaintext meets the same key position, the distance is a multiple of
 * the key length.
 */
export function repeatedSequences(cipher: string, len = 3): { seq: string; positions: number[]; distances: number[] }[] {
  const at = new Map<string, number[]>();
  for (let i = 0; i + len <= cipher.length; i++) {
    const s = cipher.slice(i, i + len);
    at.set(s, [...(at.get(s) ?? []), i]);
  }
  return [...at]
    .filter(([, p]) => p.length > 1)
    .map(([seq, positions]) => ({ seq, positions, distances: positions.slice(1).map((p) => p - positions[0]) }));
}
