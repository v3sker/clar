/**
 * Homophonic substitution and the book cipher (Tema 2, slides 67–71).
 */

/**
 * The Grandpré table of Exemplul 2.1.19 (Materialul teoretic - Tema N2 (ro),
 * slide 69): ten 10-letter words, whose first letters spell REGULATORY.
 * Rows and columns are labelled 0–9.
 */
export const GRANDPRE_ROWS = [
  "RADIOMETER",
  "EXPLICABLE",
  "GYMNOSPERM",
  "UBIQUITOUS",
  "LOQUACIOUS",
  "ADJECTIVAL",
  "TRAFFICKED",
  "OTHERWORLD",
  "RENDEZVOUS",
  "YESTERYEAR",
];

/** Every two-digit code (row digit, column digit) of a letter. */
export function homophones(rows: readonly string[], ch: string): string[] {
  const out: string[] = [];
  rows.forEach((row, r) => [...row].forEach((x, c) => x === ch && out.push(`${r}${c}`)));
  return out;
}

/** Decode two-digit codes; any homophone of a letter decodes to that letter. */
export function grandpreDecrypt(codes: readonly string[], rows: readonly string[]): string {
  return codes.map((code) => rows[Number(code[0])][Number(code[1])]).join("");
}

/** Letters of A–Z that the table cannot encode. */
export function missingLetters(rows: readonly string[]): string[] {
  const present = new Set(rows.join(""));
  return [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].filter((c) => !present.has(c));
}

/**
 * A letter-level book cipher on a shared text: each letter is the number
 * (from 1) of a word that starts with it. Here the first such word is used;
 * a real sender varies the choice so that repeated letters get different
 * numbers.
 */
export function bookEncrypt(message: string, book: string, pick: "first" | "spread" = "spread"): number[] {
  const words = book.toUpperCase().split(/[^A-ZĂÂÎȘȚ]+/).filter(Boolean);
  const used = new Map<string, number>();
  return [...message].map((ch) => {
    const options = words.flatMap((w, i) => (w[0] === ch ? [i + 1] : []));
    if (!options.length) throw new RangeError(`no word starts with ${ch}`);
    if (pick === "first") return options[0];
    const k = used.get(ch) ?? 0;
    used.set(ch, k + 1);
    return options[k % options.length];
  });
}

export function bookDecrypt(numbers: readonly number[], book: string): string {
  const words = book.toUpperCase().split(/[^A-ZĂÂÎȘȚ]+/).filter(Boolean);
  return numbers.map((n) => words[n - 1][0]).join("");
}
