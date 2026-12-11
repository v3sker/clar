/**
 * Word arithmetic and Merkle–Damgård padding shared by every hash lesson
 * (module 6). Values only: step-by-step traces for the Steppers live in each
 * lesson's own lib file (md4.ts, md5.ts, sha1.ts, sha2.ts, …).
 *
 * 32-bit words are plain numbers kept in [0, 2³²) with `>>> 0`; 64-bit words
 * (SHA-384/512) are BigInts kept in [0, 2⁶⁴).
 */

export type Endian = "le" | "be";

/* ---------- 32-bit words ---------- */

export const u32 = (x: number): number => x >>> 0;

/** Sum modulo 2³² of any number of words. */
export const add32 = (...xs: number[]): number => xs.reduce((s, x) => (s + x) >>> 0, 0);

/** Cyclic rotation left by s positions (0 ≤ s < 32). */
export const rotl32 = (x: number, s: number): number => (s === 0 ? x >>> 0 : ((x << s) | (x >>> (32 - s))) >>> 0);

/** Cyclic rotation right by s positions (0 ≤ s < 32). */
export const rotr32 = (x: number, s: number): number => (s === 0 ? x >>> 0 : ((x >>> s) | (x << (32 - s))) >>> 0);

/** Logical shift right: zeros come in on the left. */
export const shr32 = (x: number, s: number): number => x >>> s;

/** Bitwise complement on exactly 32 bits. */
export const not32 = (x: number): number => ~x >>> 0;

/* ---------- 64-bit words ---------- */

export const MASK64 = (1n << 64n) - 1n;

export const add64 = (...xs: bigint[]): bigint => xs.reduce((s, x) => (s + x) & MASK64, 0n);

export const rotr64 = (x: bigint, s: number): bigint => {
  const n = BigInt(s);
  return s === 0 ? x & MASK64 : ((x >> n) | (x << (64n - n))) & MASK64;
};

export const shr64 = (x: bigint, s: number): bigint => (x & MASK64) >> BigInt(s);

export const not64 = (x: bigint): bigint => ~x & MASK64;

/* ---------- bytes, words, hex ---------- */

/** UTF-8 bytes of a text: what the lab hashes for typed input. */
export const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

export const toHex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/\s/g, "");
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new RangeError("not a byte string in hex");
  return Uint8Array.from({ length: h.length / 2 }, (_, i) => parseInt(h.slice(2 * i, 2 * i + 2), 16));
}

/** A 32-bit word as 8 hex digits. */
export const hex32 = (x: number): string => (x >>> 0).toString(16).padStart(8, "0");

/** A 64-bit word as 16 hex digits. */
export const hex64 = (x: bigint): string => (x & MASK64).toString(16).padStart(16, "0");

/** 4 bytes → one 32-bit word. MD4/MD5 read little-endian, SHA big-endian. */
export function word32(bytes: Uint8Array, offset: number, endian: Endian): number {
  const [b0, b1, b2, b3] = [bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]];
  return endian === "le" ? (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0 : ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

/** 8 bytes → one 64-bit word, big-endian (SHA-384/512). */
export function word64(bytes: Uint8Array, offset: number): bigint {
  let x = 0n;
  for (let i = 0; i < 8; i++) x = (x << 8n) | BigInt(bytes[offset + i]);
  return x;
}

/** The 16 words of one block, starting at byte `offset`. */
export const blockWords32 = (bytes: Uint8Array, offset: number, endian: Endian): number[] =>
  Array.from({ length: 16 }, (_, t) => word32(bytes, offset + 4 * t, endian));

export const blockWords64 = (bytes: Uint8Array, offset: number): bigint[] => Array.from({ length: 16 }, (_, t) => word64(bytes, offset + 8 * t));

/** Words → bytes (digest output). */
export function wordsToBytes32(words: readonly number[], endian: Endian): Uint8Array {
  const out = new Uint8Array(4 * words.length);
  words.forEach((w, i) => {
    for (let j = 0; j < 4; j++) out[4 * i + j] = endian === "le" ? (w >>> (8 * j)) & 255 : (w >>> (24 - 8 * j)) & 255;
  });
  return out;
}

export function wordsToBytes64(words: readonly bigint[]): Uint8Array {
  const out = new Uint8Array(8 * words.length);
  words.forEach((w, i) => {
    for (let j = 0; j < 8; j++) out[8 * i + j] = Number((w >> BigInt(56 - 8 * j)) & 255n);
  });
  return out;
}

/* ---------- bit counting ---------- */

export function popcount(b: Uint8Array): number {
  let n = 0;
  for (let x of b) for (; x; x &= x - 1) n++;
  return n;
}

/** Number of differing bits between two equal-length byte strings. */
export function hamming(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) throw new RangeError("lengths differ");
  return popcount(a.map((x, i) => x ^ b[i]));
}

/* ---------- Merkle–Damgård padding (MD4, MD5, SHA-1, SHA-2) ---------- */

export type PadSpec = {
  /** Block size in bytes: 64 (512 bits) or 128 (1024 bits). */
  blockBytes: 64 | 128;
  /** Size of the length field in bytes: 8 (64 bits) or 16 (128 bits). */
  lengthBytes: 8 | 16;
  /** Byte order of the length field: MD4/MD5 little-endian, SHA big-endian. */
  endian: Endian;
};

export const MD_PAD: PadSpec = { blockBytes: 64, lengthBytes: 8, endian: "le" }; // MD4, MD5
export const SHA_PAD_512: PadSpec = { blockBytes: 64, lengthBytes: 8, endian: "be" }; // SHA-1, SHA-224, SHA-256
export const SHA_PAD_1024: PadSpec = { blockBytes: 128, lengthBytes: 16, endian: "be" }; // SHA-384, SHA-512, SHA-512/t

/**
 * The numbers of the padding for a message of ℓ bits, ℓ a multiple of 8:
 * the smallest k ≥ 0 with ℓ + 1 + k ≡ blockBits − lengthBits (mod blockBits),
 * the final length L and the number of blocks N.
 */
export function paddingPlan(bitLength: number, spec: PadSpec) {
  const blockBits = 8 * spec.blockBytes;
  const target = blockBits - 8 * spec.lengthBytes;
  const k = (((target - 1 - bitLength) % blockBits) + blockBits) % blockBits;
  const total = bitLength + 1 + k + 8 * spec.lengthBytes;
  return { bitLength, k, totalBits: total, blocks: total / blockBits };
}

/** The length field: ℓ mod 2^(8·lengthBytes) in the algorithm's byte order. */
export function lengthField(bitLength: bigint, spec: PadSpec): Uint8Array {
  const out = new Uint8Array(spec.lengthBytes);
  let v = bitLength & ((1n << BigInt(8 * spec.lengthBytes)) - 1n);
  for (let i = 0; i < spec.lengthBytes; i++) {
    const at = spec.endian === "le" ? i : spec.lengthBytes - 1 - i;
    out[at] = Number(v & 255n);
    v >>= 8n;
  }
  return out;
}

/** The padded message: M ‖ 0x80 ‖ 0x00… ‖ length field, a whole number of blocks. */
export function mdPad(message: Uint8Array, spec: PadSpec): Uint8Array {
  const { totalBits } = paddingPlan(8 * message.length, spec);
  const out = new Uint8Array(totalBits / 8);
  out.set(message);
  out[message.length] = 0x80;
  out.set(lengthField(BigInt(8 * message.length), spec), out.length - spec.lengthBytes);
  return out;
}
