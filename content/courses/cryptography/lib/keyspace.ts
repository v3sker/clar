/**
 * Key space, brute force and key-management counts for module 1
 * (Tema 1 - 2026 CrSI, slides 48, 86, 110–114).
 *
 * Exact values use BigInt; floating point is used only for logarithms and
 * for times shown to the student.
 */

/** |K| = a^ℓ: number of strings of length ℓ over an alphabet of a symbols. */
export function keySpaceSize(alphabet: number, length: number): bigint {
  assertPositiveInt(alphabet, "alphabet");
  assertNonNegativeInt(length, "length");
  return BigInt(alphabet) ** BigInt(length);
}

/** log₂|K| = ℓ · log₂ a: the size of the key space in bits (the entropy of a uniformly random key). */
export function keySpaceBits(alphabet: number, length: number): number {
  assertPositiveInt(alphabet, "alphabet");
  assertNonNegativeInt(length, "length");
  return length * Math.log2(alphabet);
}

/** Smallest ℓ with a^ℓ ≥ 2^bits (slide 111: ℓ ≥ bits / log₂ a), checked exactly with BigInt. */
export function minLengthForBits(alphabet: number, bits: number): number {
  if (alphabet < 2) throw new RangeError("alphabet must have at least 2 symbols");
  assertNonNegativeInt(bits, "bits");
  const target = 2n ** BigInt(bits);
  // Start from the floating-point estimate and correct it exactly.
  let l = Math.max(0, Math.ceil(bits / Math.log2(alphabet)) - 1);
  while (BigInt(alphabet) ** BigInt(l) < target) l++;
  while (l > 0 && BigInt(alphabet) ** BigInt(l - 1) >= target) l--;
  return l;
}

/** Bits needed to store `chars` characters at `bitsPerChar` bits each (slide 110). */
export function representationBits(chars: number, bitsPerChar: number): number {
  assertNonNegativeInt(chars, "chars");
  assertPositiveInt(bitsPerChar, "bitsPerChar");
  return chars * bitsPerChar;
}

/** Brute force over N equally likely keys (slide 48): worst case N tries, average (N + 1)/2. */
export function bruteForceTries(n: bigint): { worst: bigint; averageTimesTwo: bigint } {
  if (n < 1n) throw new RangeError("key space must be non-empty");
  // (N + 1)/2 may be a half-integer; keep it exact by returning 2 × average.
  return { worst: n, averageTimesTwo: n + 1n };
}

/** Average tries (N + 1)/2 as a number (for display; loses precision above 2^53). */
export function averageTries(n: bigint): number {
  return Number(n + 1n) / 2;
}

/** Seconds to try `tries` keys at `rate` keys per second. */
export function secondsFor(tries: number | bigint, rate: number): number {
  if (!(rate > 0)) throw new RangeError("rate must be positive");
  return Number(tries) / rate;
}

/** Pairwise symmetric keys for n users (slide 86): n(n − 1)/2. */
export function pairwiseKeys(n: number): number {
  assertNonNegativeInt(n, "n");
  return (n * (n - 1)) / 2;
}

/** Long-term keys when every user shares one key with a trusted administrator (slides 113–114): n. */
export function centralKeys(n: number): number {
  assertNonNegativeInt(n, "n");
  return n;
}

/** Session keys held at the same time for s active sessions (slide 114): one per session. */
export function sessionKeys(s: number): number {
  assertNonNegativeInt(s, "s");
  return s;
}

export type Padding = "to-boundary" | "always";

/**
 * Splitting a message into fixed-size blocks (slides 62, 112).
 * - "to-boundary": pad only up to the next multiple of the block size (0 bits if already a multiple).
 * - "always": the scheme always adds padding, so a message that is already a multiple gets one whole extra block.
 */
export function blocksFor(messageBits: number, blockBits: number, padding: Padding = "to-boundary") {
  assertNonNegativeInt(messageBits, "messageBits");
  assertPositiveInt(blockBits, "blockBits");
  const rest = messageBits % blockBits;
  let paddingBits = rest === 0 ? 0 : blockBits - rest;
  if (padding === "always" && paddingBits === 0) paddingBits = blockBits;
  const totalBits = messageBits + paddingBits;
  return { blocks: totalBits / blockBits, paddingBits, totalBits };
}

function assertPositiveInt(x: number, name: string) {
  if (!Number.isInteger(x) || x < 1) throw new RangeError(`${name} must be a positive integer`);
}
function assertNonNegativeInt(x: number, name: string) {
  if (!Number.isInteger(x) || x < 0) throw new RangeError(`${name} must be a non-negative integer`);
}
