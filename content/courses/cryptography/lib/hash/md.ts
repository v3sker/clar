/**
 * Module 6 (hash-functions), lesson merkle-damgard: the shape of every
 * iterated hash. Slides 25–34 and 37–38 of
 * Criptografie_Tema6_Functii_hash_criptografice (H_0 = IV, H_i = f(H_{i−1}, M_i);
 * padding; MD-strengthening; what the construction does and does not give;
 * length extension), Material teoretic Tema N6 (ro pp. 17–26, ru pp. 19–25).
 *
 * Two parts:
 *  - `padTrace`: which byte of a padded message is message, 0x80, zero or
 *    length, for the real paddings of words.ts (MD5, SHA-256, SHA-512);
 *  - a toy Merkle–Damgård hash (16-bit state, 4-byte blocks, 2-byte length)
 *    small enough to follow by hand, with MD-strengthening, the "H_i = H_0"
 *    collision of ru p. 24 and a length-extension forgery for h(K ‖ M).
 *    The toy compression function is ours, not from the slides: no security.
 */
import { lengthField, mdPad, paddingPlan, toHex, type PadSpec } from "./words";

/* ---------- padding on a byte grid ---------- */

export type PadRole = "message" | "one" | "zero" | "length";

/** Role of every byte of the padded message of `messageBytes` bytes (the 1 bit is the top bit of the 0x80 byte). */
export function padTrace(messageBytes: number, spec: PadSpec) {
  const plan = paddingPlan(8 * messageBytes, spec);
  const total = plan.totalBits / 8;
  const roles: PadRole[] = Array.from({ length: total }, (_, i) =>
    i < messageBytes ? "message" : i === messageBytes ? "one" : i < total - spec.lengthBytes ? "zero" : "length",
  );
  return {
    ...plan,
    totalBytes: total,
    roles,
    /** Number of 0x00 bytes between 0x80 and the length field (k = 8·zeroBytes + 7). */
    zeroBytes: total - spec.lengthBytes - messageBytes - 1,
    /** The length field as hex, in the algorithm's byte order. */
    lengthHex: toHex(lengthField(BigInt(8 * messageBytes), spec)),
    /** Consistency check used by the tests: the roles agree with mdPad. */
    padded: (message: Uint8Array) => mdPad(message, spec),
  };
}

/* ---------- the toy hash ---------- */

export const TOY_IV = 0x4f1a;
const BLOCK = 4; // bytes
const LEN = 2; // bytes, big-endian, length in bits
const rotl16 = (x: number, s: number) => ((x << s) | (x >>> (16 - s))) & 0xffff;

export const hex16 = (x: number) => x.toString(16).padStart(4, "0");
const hexBytes = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** The toy compression function f: 16-bit state × 32-bit block → 16-bit state. */
export function toyF(h: number, block: Uint8Array): number {
  const w0 = (block[0] << 8) | block[1];
  const w1 = (block[2] << 8) | block[3];
  const a = (((h ^ w0) * 0x9e37 + 0x1f3d) & 0xffff) >>> 0;
  const b = rotl16(a, 5) ^ w1 ^ h;
  return (b * 0x2545 + 0x3b) & 0xffff;
}

/**
 * Padding of the toy hash: M ‖ 0x80 ‖ zeros ‖ length (2 bytes, bits, big-endian).
 * `prior` is the number of bytes that came before M in the same message and are
 * already hashed (a multiple of 4): the length then counts them too. Used by the
 * length-extension forgery.
 */
export function toyPad(message: Uint8Array, prior = 0, strengthen = true): Uint8Array {
  if (prior % BLOCK) throw new RangeError("prior must be a whole number of blocks");
  const total = prior + message.length;
  if (!strengthen) {
    if (message.length % BLOCK) throw new RangeError("without padding the message must fill whole blocks");
    return message.slice();
  }
  const bits = 8 * total;
  if (bits >= 1 << 16) throw new RangeError("the toy length field has 16 bits");
  const padded = Math.ceil((message.length + 1 + LEN) / BLOCK) * BLOCK;
  const out = new Uint8Array(padded);
  out.set(message);
  out[message.length] = 0x80;
  out[padded - 2] = bits >>> 8;
  out[padded - 1] = bits & 255;
  return out;
}

export type ToyStep = { i: number; block: string; prev: string; out: string };

/** H_0 = iv, H_i = f(H_{i−1}, M_i) over blocks already padded. */
export function toyChain(padded: Uint8Array, iv = TOY_IV) {
  const steps: ToyStep[] = [];
  let h = iv;
  for (let i = 0; i < padded.length / BLOCK; i++) {
    const block = padded.slice(BLOCK * i, BLOCK * (i + 1));
    const out = toyF(h, block);
    steps.push({ i: i + 1, block: hexBytes(block), prev: hex16(h), out: hex16(out) });
    h = out;
  }
  return { steps, state: h };
}

/** The toy hash with MD-strengthening: pad, then chain. */
export const toyHash = (message: Uint8Array): number => toyChain(toyPad(message)).state;

/* ---------- H_i = H_0 and the length block (ru p. 24) ---------- */

/** A block P with f(IV, P) = IV, found by trying the second word (f is a bijection in it, so one exists for every first word). */
export function blockReturningToIv(w0: number, iv = TOY_IV): Uint8Array {
  for (let w1 = 0; w1 < 1 << 16; w1++) {
    const b = Uint8Array.of(w0 >>> 8, w0 & 255, w1 >>> 8, w1 & 255);
    if (toyF(iv, b) === iv) return b;
  }
  throw new Error("unreachable: f is a bijection in w1");
}

/** Without padding: the chain on P ‖ X equals the chain on X when the state after P is IV. */
export function ivCollision(x: Uint8Array, w0 = 0x0001) {
  const p = blockReturningToIv(w0);
  const longer = Uint8Array.of(...p, ...x);
  return {
    p,
    longer,
    rawLonger: toyChain(toyPad(longer, 0, false)).state,
    rawShort: toyChain(toyPad(x, 0, false)).state,
    strongLonger: toyHash(longer),
    strongShort: toyHash(x),
  };
}

/* ---------- length extension of h(K ‖ M) ---------- */

/**
 * The attacker knows tag = toyHash(K ‖ M), M and the length of K, not K. Returns
 * M′ = M ‖ glue ‖ X and tag′ = toyHash(K ‖ M′): the chain is resumed from `tag`.
 */
export function lengthExtend(tag: number, keyLength: number, m: Uint8Array, x: Uint8Array) {
  const unknownKey = new Uint8Array(keyLength); // the bytes of K are never read: only their number counts
  const glue = toyPad(Uint8Array.of(...unknownKey, ...m)).slice(keyLength + m.length);
  const prior = keyLength + m.length + glue.length;
  const tail = toyPad(x, prior);
  const { steps, state } = toyChain(tail, tag);
  return { glue, message: Uint8Array.of(...m, ...glue, ...x), tag: state, steps, prior };
}

/* ---------- ambiguous padding on short bit strings (slides 31–32) ---------- */

/**
 * Variant 2 of the slides: zeros only, up to a multiple of `block` bits. Two
 * messages that differ only in trailing zeros get the same padded string, so
 * the padding cannot be undone.
 */
export const zeroPad = (bits: string, block = 8): string => bits + "0".repeat((block - (bits.length % block)) % block);

/** Variant 1: a 1 bit, then zeros up to a multiple of `block` bits (a full extra block when the message already fills one). */
export const onePad = (bits: string, block = 8): string => zeroPad(bits + "1", block);
