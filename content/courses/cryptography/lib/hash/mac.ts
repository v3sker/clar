/**
 * Module 6 (hash-functions), lesson mac: HMAC (RFC 2104 / FIPS 198-1), CBC-MAC
 * and its length forgery, CMAC (NIST SP 800-38B / RFC 4493), and the length
 * extension attack on h(K ‖ M) for SHA-256. Block cipher: AES-128 from
 * ../block/modes (aesCipher); hash functions: ../sha256 and ./keccak.
 */
import { bitsToHex, hexToBits, rotl as rotlBits, xorBits } from "../block/bits";
import type { BlockCipher } from "../block/modes";
import { sha256 } from "../sha256";
import { sha3 } from "./keccak";
import { add32, fromHex, hex32, lengthField, rotr32, shr32, SHA_PAD_512, toHex, wordsToBytes32 } from "./words";

/* ---------- HMAC ---------- */

/** A hash for HMAC: B is the block length of its compression function in bytes (MAC p. 29), L the output length. */
export type HashFn = { name: string; B: number; L: number; hash: (m: Uint8Array) => Uint8Array };

export const SHA256_FN: HashFn = { name: "SHA-256", B: 64, L: 32, hash: sha256 };
/** For SHA-3, B is the rate r in bytes (FIPS 202, Table 3), the block that the sponge absorbs. */
export const SHA3_256_FN: HashFn = { name: "SHA3-256", B: 136, L: 32, hash: (m) => sha3(m, 256) };

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export const IPAD = 0x36;
export const OPAD = 0x5c;

export type HmacTrace = {
  fn: HashFn;
  key: Uint8Array;
  /** Was the key longer than B and hashed first (MAC pp. 30, 33)? */
  keyHashed: boolean;
  K0: Uint8Array;
  K0xIpad: Uint8Array;
  inner: Uint8Array;
  K0xOpad: Uint8Array;
  outer: Uint8Array;
  /** The tag after truncation to t bytes. */
  tag: Uint8Array;
};

/** HMAC(K, m) = H((K0 ⊕ opad) ‖ H((K0 ⊕ ipad) ‖ m)), with every intermediate value. */
export function hmacTrace(fn: HashFn, key: Uint8Array, message: Uint8Array, tBytes: number = fn.L): HmacTrace {
  const keyHashed = key.length > fn.B;
  const base = keyHashed ? fn.hash(key) : key;
  const K0 = new Uint8Array(fn.B);
  K0.set(base);
  const K0xIpad = K0.map((x) => x ^ IPAD);
  const K0xOpad = K0.map((x) => x ^ OPAD);
  const inner = fn.hash(concat(K0xIpad, message));
  const outer = fn.hash(concat(K0xOpad, inner));
  return { fn, key, keyHashed, K0, K0xIpad, inner, K0xOpad, outer, tag: outer.slice(0, tBytes) };
}

export const hmac = (fn: HashFn, key: Uint8Array, message: Uint8Array, tBytes?: number): Uint8Array => hmacTrace(fn, key, message, tBytes).tag;

/** The naive MAC h(K ‖ M), open to length extension for Merkle–Damgård hashes. */
export const naiveMac = (fn: HashFn, key: Uint8Array, message: Uint8Array): Uint8Array => fn.hash(concat(key, message));

/* ---------- length extension on SHA-256 ---------- */

const PRIMES = (() => {
  const p: number[] = [];
  for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q !== 0)) p.push(n);
  return p;
})();

/** ⌊∛n⌋ for a bigint. */
function icbrt(n: bigint): bigint {
  let lo = 0n;
  let hi = 1n << (BigInt(n.toString(2).length) / 3n + 1n);
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n;
    if (mid * mid * mid <= n) lo = mid;
    else hi = mid - 1n;
  }
  return lo;
}

/** SHA-256 round constants K[t] (FIPS 180-4 §4.2.2): the first 32 bits of the fractional part of ∛p_t. */
const K256: number[] = PRIMES.map((p) => Number(icbrt(BigInt(p) << 96n) & 0xffffffffn));

/** One SHA-256 compression: the chaining value H and a 64-byte block. */
function compress256(H: readonly number[], block: Uint8Array): number[] {
  const W = new Array<number>(64);
  const dv = new DataView(block.buffer, block.byteOffset, 64);
  for (let t = 0; t < 16; t++) W[t] = dv.getUint32(4 * t);
  for (let t = 16; t < 64; t++) {
    const s0 = rotr32(W[t - 15], 7) ^ rotr32(W[t - 15], 18) ^ shr32(W[t - 15], 3);
    const s1 = rotr32(W[t - 2], 17) ^ rotr32(W[t - 2], 19) ^ shr32(W[t - 2], 10);
    W[t] = add32(W[t - 16], s0, W[t - 7], s1);
  }
  let [a, b, c, d, e, f, g, h] = H;
  for (let t = 0; t < 64; t++) {
    const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
    const T1 = add32(h, S1, ((e & f) ^ (~e & g)) >>> 0, K256[t], W[t]);
    const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
    const T2 = add32(S0, ((a & b) ^ (a & c) ^ (b & c)) >>> 0);
    [h, g, f, e, d, c, b, a] = [g, f, e, add32(d, T1), c, b, a, add32(T1, T2)];
  }
  return [a, b, c, d, e, f, g, h].map((v, i) => add32(v, H[i]));
}

/** The padding that SHA-256 appended to a message of `length` bytes: 0x80, zeros, 64-bit length (the "glue"). */
export function sha256Glue(length: number): Uint8Array {
  const total = Math.ceil((length + 9) / 64) * 64;
  const g = new Uint8Array(total - length);
  g[0] = 0x80;
  g.set(lengthField(BigInt(8 * length), SHA_PAD_512), g.length - 8);
  return g;
}

export type Extension = {
  /** What the attacker appends to M: glue ‖ ext. */
  suffix: Uint8Array;
  glue: Uint8Array;
  /** The forged tag, equal to SHA-256(K ‖ M ‖ glue ‖ ext). */
  tag: Uint8Array;
  /** Chaining value taken from the old tag: the 8 words. */
  start: string[];
};

/**
 * From the tag SHA-256(K ‖ M) and only the *length* of K ‖ M, forge the tag of
 * K ‖ M ‖ glue ‖ ext without knowing K: restart the compression from the tag.
 */
export function sha256Extend(tag: Uint8Array, knownLength: number, ext: Uint8Array): Extension {
  const glue = sha256Glue(knownLength);
  const done = knownLength + glue.length; // a whole number of blocks already hashed
  const dv = new DataView(tag.buffer, tag.byteOffset, 32);
  let H = Array.from({ length: 8 }, (_, i) => dv.getUint32(4 * i));
  const start = H.map(hex32);
  const total = Math.ceil((ext.length + 9) / 64) * 64;
  const tail = new Uint8Array(total);
  tail.set(ext);
  tail[ext.length] = 0x80;
  tail.set(lengthField(BigInt(8 * (done + ext.length)), SHA_PAD_512), total - 8);
  for (let off = 0; off < total; off += 64) H = compress256(H, tail.subarray(off, off + 64));
  return { suffix: concat(glue, ext), glue, tag: wordsToBytes32(H, "be"), start };
}

/* ---------- CBC-MAC and CMAC (blocks as bit strings, like lib/block/modes) ---------- */

export const bytesToBits = (b: Uint8Array): string => hexToBits(toHex(b));
export const bitsToBytes = (bits: string): Uint8Array => fromHex(bitsToHex(bits));

const split = (bits: string, n: number): string[] => Array.from({ length: Math.ceil(bits.length / n) }, (_, i) => bits.slice(n * i, n * i + n));

export type CbcMacStep = { i: number; x: string; input: string; out: string };

/** CBC-MAC with IV = 0 (MAC pp. 37–44) on whole blocks; the tag is the last output. */
export function cbcMacTrace(cipher: BlockCipher, blocks: readonly string[]) {
  let prev = "0".repeat(cipher.n);
  const steps: CbcMacStep[] = blocks.map((x, k) => {
    const input = xorBits(x, prev);
    prev = cipher.encrypt(input);
    return { i: k + 1, x, input, out: prev };
  });
  return { steps, tag: prev };
}
export const cbcMac = (cipher: BlockCipher, blocks: readonly string[]): string => cbcMacTrace(cipher, blocks).tag;

/**
 * The forgery for variable-length messages (MAC p. 44): from the tag T of ONE
 * block m, the two-block message m ‖ (m ⊕ T) has the same tag T.
 */
export function cbcMacForgery(cipher: BlockCipher, m: string) {
  const T = cbcMac(cipher, [m]);
  const second = xorBits(m, T);
  const forged = cbcMacTrace(cipher, [m, second]);
  return { T, second, forged: [m, second], steps: forged.steps, forgedTag: forged.tag };
}

const RB: Record<number, bigint> = { 64: 0x1bn, 128: 0x87n };

const shiftLeft = (bits: string): string => bits.slice(1) + "0";

export type Subkeys = { L: string; K1: string; K2: string; doubled1: boolean; doubled2: boolean };

/** Doubling in GF(2^n): shift left by one; if the dropped bit was 1, XOR with R_n (0…0 10000111 for n = 128). */
const double = (bits: string, shifted: string): string => (bits[0] === "1" ? xorBits(shifted, RB[bits.length].toString(2).padStart(bits.length, "0")) : shifted);

/** CMAC subkeys (SP 800-38B §6.1): L = E_K(0ⁿ), K1 = L·x, K2 = K1·x. */
export function cmacSubkeys(cipher: BlockCipher): Subkeys {
  const L = cipher.encrypt("0".repeat(cipher.n));
  const K1 = double(L, shiftLeft(L));
  const K2 = double(K1, shiftLeft(K1));
  return { L, K1, K2, doubled1: L[0] === "1", doubled2: K1[0] === "1" };
}

/** The mistake of MAC p. 49: rol(L, 1) (a rotation) where the standard has a left shift. */
export function cmacSubkeysRotated(cipher: BlockCipher): Subkeys {
  const L = cipher.encrypt("0".repeat(cipher.n));
  const K1 = double(L, rotlBits(L, 1));
  const K2 = double(K1, rotlBits(K1, 1));
  return { L, K1, K2, doubled1: L[0] === "1", doubled2: K1[0] === "1" };
}

export type CmacTrace = {
  subkeys: Subkeys;
  blocks: string[];
  /** "full": the last block was complete and is XORed with K1; "padded": it got 10…0 and is XORed with K2. */
  lastCase: "full" | "padded";
  lastPadded: string;
  lastMasked: string;
  steps: CbcMacStep[];
  tag: string;
};

/** AES-CMAC or any n-bit CMAC over a message of whole bytes, given as bits. */
export function cmacTrace(cipher: BlockCipher, message: string): CmacTrace {
  const n = cipher.n;
  const subkeys = cmacSubkeys(cipher);
  const blocks = message.length === 0 ? [""] : split(message, n);
  const last = blocks[blocks.length - 1];
  const lastCase = last.length === n ? "full" : "padded";
  const lastPadded = lastCase === "full" ? last : last + "1" + "0".repeat(n - last.length - 1);
  const lastMasked = xorBits(lastPadded, lastCase === "full" ? subkeys.K1 : subkeys.K2);
  const chain = [...blocks.slice(0, -1), lastMasked];
  let prev = "0".repeat(n);
  const steps: CbcMacStep[] = chain.map((x, k) => {
    const input = xorBits(x, prev);
    prev = cipher.encrypt(input);
    return { i: k + 1, x, input, out: prev };
  });
  return { subkeys, blocks, lastCase, lastPadded, lastMasked, steps, tag: prev };
}

export const cmac = (cipher: BlockCipher, message: string): string => cmacTrace(cipher, message).tag;
