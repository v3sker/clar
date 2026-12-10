/**
 * Polygraphic substitution on bigrams (Tema 2, slides 72–89): Playfair and
 * the four-square cipher. Alphabet of 25 letters, J written as I.
 * Padding rule of the problem set (problem 13): X between two equal letters
 * of a pair and after a lone final letter; Q instead when that letter is X.
 */
import { LATIN_NO_J, mixedAlphabet } from "./alphabet";

export const J_TO_I = { J: "I" } as const;

/** The 5×5 key square as 25 letters, row by row. */
export const playfairSquare = (keyword: string): string => mixedAlphabet(keyword, LATIN_NO_J, J_TO_I);

export const rows5 = (sq: string): string[] => [0, 1, 2, 3, 4].map((r) => sq.slice(r * 5, r * 5 + 5));

const pos = (sq: string, ch: string): [number, number] => {
  const i = sq.indexOf(ch);
  if (i < 0) throw new RangeError(`letter ${ch} is not in the square`);
  return [Math.floor(i / 5), i % 5];
};
const at = (sq: string, r: number, c: number): string => sq[((r + 5) % 5) * 5 + ((c + 5) % 5)];

/** Letters only, J → I. */
export const normalizeNoJ = (text: string): string => text.toUpperCase().replace(/J/g, "I").replace(/[^A-Z]/g, "");

/** Split into Playfair pairs with the padding rule above. */
export function playfairPairs(text: string): string[] {
  const t = normalizeNoJ(text);
  const out: string[] = [];
  let i = 0;
  while (i < t.length) {
    const a = t[i];
    const b = t[i + 1];
    const pad = a === "X" ? "Q" : "X";
    if (b === undefined) {
      out.push(a + pad);
      i += 1;
    } else if (a === b) {
      out.push(a + pad);
      i += 1;
    } else {
      out.push(a + b);
      i += 2;
    }
  }
  return out;
}

export type PlayfairRule = "row" | "column" | "rectangle";

export type PlayfairStep = { pair: string; rule: PlayfairRule; out: string; from: [[number, number], [number, number]]; to: [[number, number], [number, number]] };

function playfairPair(sq: string, pair: string, dir: 1 | -1): PlayfairStep {
  const [r1, c1] = pos(sq, pair[0]);
  const [r2, c2] = pos(sq, pair[1]);
  if (r1 === r2 && c1 === c2) throw new RangeError(`pair ${pair} has equal letters`);
  let rule: PlayfairRule;
  let p: [number, number];
  let q: [number, number];
  if (r1 === r2) {
    rule = "row";
    p = [r1, c1 + dir];
    q = [r2, c2 + dir];
  } else if (c1 === c2) {
    rule = "column";
    p = [r1 + dir, c1];
    q = [r2 + dir, c2];
  } else {
    rule = "rectangle";
    p = [r1, c2];
    q = [r2, c1];
  }
  const norm = ([r, c]: [number, number]): [number, number] => [(r + 5) % 5, (c + 5) % 5];
  return { pair, rule, out: at(sq, ...p) + at(sq, ...q), from: [[r1, c1], [r2, c2]], to: [norm(p), norm(q)] };
}

/** Encrypt prepared pairs; every step keeps the rule and the cells for the Stepper. */
export function playfairEncryptSteps(text: string, keyword: string): PlayfairStep[] {
  const sq = playfairSquare(keyword);
  return playfairPairs(text).map((p) => playfairPair(sq, p, 1));
}

export const playfairEncrypt = (text: string, keyword: string): string =>
  playfairEncryptSteps(text, keyword)
    .map((s) => s.out)
    .join("");

export function playfairDecryptSteps(cipher: string, keyword: string): PlayfairStep[] {
  const sq = playfairSquare(keyword);
  const t = normalizeNoJ(cipher);
  if (t.length % 2) throw new RangeError("a Playfair ciphertext has an even number of letters");
  const out: PlayfairStep[] = [];
  for (let i = 0; i < t.length; i += 2) out.push(playfairPair(sq, t.slice(i, i + 2), -1));
  return out;
}

export const playfairDecrypt = (cipher: string, keyword: string): string =>
  playfairDecryptSteps(cipher, keyword)
    .map((s) => s.out)
    .join("");

// ── Four-square (slides 82–89) ──────────────────────────────────────────────

/** Plain bigrams for four-square: no doubling rule, X after a lone final letter. */
export function fourSquarePairs(text: string): string[] {
  const t = normalizeNoJ(text);
  const out: string[] = [];
  for (let i = 0; i < t.length; i += 2) out.push(t[i] + (t[i + 1] ?? "X"));
  return out;
}

/**
 * Top-left and bottom-right: the standard alphabet; top-right: square of
 * key1; bottom-left: square of key2 (slide 84). For a pair ab: first output
 * letter = top-right[row a][col b], second = bottom-left[row b][col a].
 */
export function fourSquareEncrypt(text: string, key1: string, key2: string): { pairs: string[]; out: string[] } {
  const plain = LATIN_NO_J;
  const tr = playfairSquare(key1);
  const bl = playfairSquare(key2);
  const pairs = fourSquarePairs(text);
  const out = pairs.map((p) => {
    const [ra, ca] = pos(plain, p[0]);
    const [rb, cb] = pos(plain, p[1]);
    return at(tr, ra, cb) + at(bl, rb, ca);
  });
  return { pairs, out };
}

export function fourSquareDecrypt(cipher: string, key1: string, key2: string): string {
  const plain = LATIN_NO_J;
  const tr = playfairSquare(key1);
  const bl = playfairSquare(key2);
  const t = normalizeNoJ(cipher);
  let out = "";
  for (let i = 0; i < t.length; i += 2) {
    const [r1, c1] = pos(tr, t[i]);
    const [r2, c2] = pos(bl, t[i + 1]);
    out += at(plain, r1, c2) + at(plain, r2, c1);
  }
  return out;
}
