/**
 * Module 3 (stream-ciphers), shared by every lesson: text ↔ ASCII codes ↔
 * bits / bytes / hex, and XOR. Bit strings are written most significant bit
 * first, as on the slides ("A" = 65 = 01000001).
 */

/** ASCII codes of a text; throws on a character outside 0–127. */
export function asciiCodes(text: string): number[] {
  return [...text].map((ch) => {
    const c = ch.codePointAt(0)!;
    if (c > 127) throw new Error(`not ASCII: ${ch}`);
    return c;
  });
}

/** Text from ASCII codes. */
export function fromAscii(codes: number[]): string {
  return String.fromCharCode(...codes);
}

/** 65 → "01000001" (MSB first, padded to width). */
export function toBits(n: number, width = 8): string {
  if (!Number.isInteger(n) || n < 0 || n >= 2 ** width) throw new Error(`${n} does not fit in ${width} bits`);
  return n.toString(2).padStart(width, "0");
}

/** "0100 0001" → 65. Whitespace ignored. */
export function fromBits(bits: string): number {
  const b = clean(bits);
  if (!/^[01]+$/.test(b)) throw new Error(`not bits: ${bits}`);
  return parseInt(b, 2);
}

/** 0x4F → "4F" (uppercase, two digits). */
export function toHex(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 255) throw new Error(`not a byte: ${n}`);
  return n.toString(16).toUpperCase().padStart(2, "0");
}

/** "4F 4B" or "4F4B" → [0x4F, 0x4B]. */
export function hexToBytes(hex: string): number[] {
  const h = clean(hex);
  if (!/^([0-9a-fA-F]{2})*$/.test(h)) throw new Error(`not hex bytes: ${hex}`);
  return h.match(/../g)?.map((x) => parseInt(x, 16)) ?? [];
}

/** [0x4F, 0x4B] → "4F 4B" (sep between bytes). */
export function bytesToHex(bytes: number[], sep = " "): string {
  return bytes.map(toHex).join(sep);
}

/** [0x4F, 0x4B] → "01001111 01001011". */
export function bytesToBits(bytes: number[], sep = " "): string {
  return bytes.map((b) => toBits(b)).join(sep);
}

/** "01001111 01001011" → [0x4F, 0x4B]; the length must be a multiple of 8. */
export function bitsToBytes(bits: string): number[] {
  const b = clean(bits);
  if (b.length % 8) throw new Error(`${b.length} bits is not whole bytes`);
  return (b.match(/.{8}/g) ?? []).map(fromBits);
}

/** Text → its ASCII bytes as bits, one group of 8 per character. */
export function textToBits(text: string, sep = " "): string {
  return bytesToBits(asciiCodes(text), sep);
}

/** Bitwise XOR of two equally long bit strings; whitespace ignored, result unspaced. */
export function xorBits(a: string, b: string): string {
  const x = clean(a);
  const y = clean(b);
  if (x.length !== y.length) throw new Error(`length mismatch: ${x.length} vs ${y.length}`);
  if (!/^[01]*$/.test(x + y)) throw new Error("not bits");
  let out = "";
  for (let i = 0; i < x.length; i++) out += x[i] === y[i] ? "0" : "1";
  return out;
}

/** Byte-wise XOR of two equally long byte arrays. */
export function xorBytes(a: number[], b: number[]): number[] {
  if (a.length !== b.length) throw new Error(`length mismatch: ${a.length} vs ${b.length}`);
  return a.map((x, i) => x ^ b[i]);
}

/** Vernam: c = m ⊕ k on bytes. The same call decrypts (m = c ⊕ k). */
export const vernam = xorBytes;

/** Number of positions where two equally long bit strings differ. */
export function hamming(a: string, b: string): number {
  return [...xorBits(a, b)].filter((x) => x === "1").length;
}

/** Splits an unspaced bit string into groups: "01001111" → "0100 1111". */
export function groupBits(bits: string, size = 8, sep = " "): string {
  const b = clean(bits);
  return (b.match(new RegExp(`.{1,${size}}`, "g")) ?? []).join(sep);
}

function clean(s: string): string {
  return s.replace(/\s+/g, "");
}
