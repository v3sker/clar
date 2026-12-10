/**
 * ADFGX and ADFGVX (Tema 2, slides 102–109; problem 15): a Polybius square
 * labelled A D F G X (or A D F G V X), then a columnar transposition.
 */
import { LATIN, LATIN_NO_J, mixedAlphabet } from "./alphabet";
import { polybiusDecrypt, polybiusEncrypt, square, type Square } from "./fractionation";
import { columnLengths, columnarDecrypt, columnarEncrypt, writeRows } from "./transposition";

export const ADFGX = "ADFGX";
export const ADFGVX = "ADFGVX";

/** The 5×5 ADFGX square: distinct letters of the key, then the rest, J written as I. */
export const adfgxSquare = (key: string): Square => square(mixedAlphabet(key, LATIN_NO_J, { J: "I" }), ADFGX);

/**
 * The 6×6 ADFGVX square over A–Z and 0–9: distinct symbols of the key, then
 * the rest of A–Z0–9 in order. (The theory material also shows a variant that
 * writes digit 1 after A, 2 after B, …; this is the plain keyword order.)
 */
export const adfgvxSquare = (key: string): Square => square(mixedAlphabet(key, LATIN + "0123456789"), ADFGVX);

export type AdfgxResult = { normalized: string; fractionated: string; table: string[][]; cipher: string };

export function adfgxEncrypt(text: string, sq: Square, transKey: string): AdfgxResult {
  const normalized = sq.labels === ADFGX ? text.toUpperCase().replace(/J/g, "I").replace(/[^A-Z]/g, "") : text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const fractionated = polybiusEncrypt(normalized, sq);
  return { normalized, fractionated, table: writeRows(fractionated, transKey.length), cipher: columnarEncrypt(fractionated, transKey) };
}

export function adfgxDecrypt(cipher: string, sq: Square, transKey: string): { lengths: number[]; fractionated: string; plain: string } {
  const fractionated = columnarDecrypt(cipher, transKey);
  return { lengths: columnLengths(cipher.length, transKey.length), fractionated, plain: polybiusDecrypt(fractionated, sq) };
}
