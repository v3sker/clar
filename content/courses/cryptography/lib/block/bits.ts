/**
 * Module 4 (block-ciphers), shared bit helpers. A block is a string of "0" and
 * "1", most significant bit first, so bit 1 of the standards (FIPS 46-3
 * numbers bits from 1, left to right) is character 0 of the string. Hex is
 * uppercase. Whitespace in inputs is ignored, so "1234 56AB" works.
 *
 * Bit strings are slow but transparent: every intermediate value can be shown
 * as is in a <BitGrid>, which is what the lessons need.
 */

const clean = (s: string) => s.replace(/\s+/g, "");

/** "1A" → "00011010": every hex digit becomes four bits. */
export function hexToBits(hex: string): string {
  const h = clean(hex);
  if (!/^[0-9a-fA-F]*$/.test(h)) throw new Error(`not hex: ${hex}`);
  return [...h].map((d) => parseInt(d, 16).toString(2).padStart(4, "0")).join("");
}

/** "00011010" → "1A"; the length must be a multiple of 4. */
export function bitsToHex(bits: string): string {
  const b = assertBits(bits);
  if (b.length % 4) throw new Error(`${b.length} bits is not whole hex digits`);
  return (b.match(/.{4}/g) ?? []).map((n) => parseInt(n, 2).toString(16).toUpperCase()).join("");
}

/** Throws unless the string is bits (after removing whitespace); returns it cleaned. */
export function assertBits(bits: string, length?: number): string {
  const b = clean(bits);
  if (!/^[01]*$/.test(b)) throw new Error(`not bits: ${bits}`);
  if (length !== undefined && b.length !== length) throw new Error(`expected ${length} bits, got ${b.length}`);
  return b;
}

/** A block given as hex or bits, as exactly `length` bits. Hex is assumed when the length matches length/4 digits. */
export function toBlock(value: string, length: number): string {
  const v = clean(value);
  if (v.length === length / 4 && /^[0-9a-fA-F]+$/.test(v)) return hexToBits(v);
  return assertBits(v, length);
}

/** Bitwise XOR of two equal-length bit strings. */
export function xorBits(a: string, b: string): string {
  const x = assertBits(a);
  const y = assertBits(b);
  if (x.length !== y.length) throw new Error(`XOR of ${x.length} and ${y.length} bits`);
  let out = "";
  for (let i = 0; i < x.length; i++) out += x[i] === y[i] ? "0" : "1";
  return out;
}

/** Bitwise complement: every 0 becomes 1 and back. */
export function notBits(a: string): string {
  return [...assertBits(a)].map((c) => (c === "0" ? "1" : "0")).join("");
}

/**
 * Apply a permutation table written as in the standards: output bit i is input
 * bit table[i], with input bits numbered from 1. The table may select fewer
 * bits (PC-1, PC-2), repeat some (E), or rearrange them (IP, P).
 */
export function permute(bits: string, table: readonly number[]): string {
  const b = assertBits(bits);
  return table
    .map((p) => {
      if (p < 1 || p > b.length) throw new Error(`position ${p} outside ${b.length} bits`);
      return b[p - 1];
    })
    .join("");
}

/** Circular left rotation by n positions (the bit that leaves on the left comes back on the right). */
export function rotl(bits: string, n: number): string {
  const b = assertBits(bits);
  if (!b.length) return b;
  const k = ((n % b.length) + b.length) % b.length;
  return b.slice(k) + b.slice(0, k);
}

/** Split into pieces of `size` (the last may be shorter). */
export function chunks(s: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  return out;
}

/** Number of positions where two equal-length strings differ (Hamming distance). */
export function hamming(a: string, b: string): number {
  if (a.length !== b.length) throw new Error(`lengths ${a.length} and ${b.length} differ`);
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** Unsigned value of a short bit string ("1101" → 13). */
export function bitsToNumber(bits: string): number {
  const b = assertBits(bits);
  if (b.length > 48) throw new Error("too many bits for a number");
  return b.length ? parseInt(b, 2) : 0;
}

/** 13 → "1101" padded to width. */
export function numberToBits(n: number, width: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 2 ** width) throw new Error(`${n} does not fit in ${width} bits`);
  return n.toString(2).padStart(width, "0");
}
