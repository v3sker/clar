/**
 * Module 4, lesson block-cipher-concept: splitting a message into blocks and
 * completing the last one (slides 6–7; solved problem 1). Bit strings are
 * written left to right, as in the problems ("101" + "00000" = "10100000").
 */

/** Number of blocks of b bytes for a message of m > 0 bytes: ⌈m / b⌉. */
export function blockCount(m: number, b: number): number {
  if (!Number.isInteger(m) || m <= 0 || !Number.isInteger(b) || b <= 0) throw new Error(`bad lengths m=${m}, b=${b}`);
  return Math.ceil(m / b);
}

/** Bytes added when only the incomplete last block is filled with zeros: N·b − m. */
export function zeroPadBytes(m: number, b: number): number {
  return blockCount(m, b) * b - m;
}

function checkBits(bits: string): string {
  if (!/^[01]*$/.test(bits)) throw new Error(`not bits: ${bits}`);
  return bits;
}

/** Zero padding to a multiple of n bits; a message that already fits is left alone. */
export function padZeros(bits: string, n: number): string {
  checkBits(bits);
  const r = bits.length % n;
  return r === 0 && bits.length > 0 ? bits : bits + "0".repeat(n - r);
}

/**
 * "One bit 1, then zeros" to a multiple of n bits. Applied always, so a
 * message that already fits gets a whole extra block (problem 1c).
 */
export function padOneZeros(bits: string, n: number): string {
  checkBits(bits);
  const withOne = bits + "1";
  const r = withOne.length % n;
  return r === 0 ? withOne : withOne + "0".repeat(n - r);
}

/** Undo padOneZeros: drop the trailing zeros and the first 1 found from the right. */
export function unpadOneZeros(bits: string): string {
  checkBits(bits);
  const i = bits.lastIndexOf("1");
  if (i < 0) throw new Error("no padding marker");
  return bits.slice(0, i);
}
