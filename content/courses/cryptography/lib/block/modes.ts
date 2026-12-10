/**
 * Module 4 (block-ciphers), lessons ecb-and-cbc and cfb-ofb-ctr: the modes of
 * operation, generic over any block cipher. Formulas as on the slides of
 * Criptografie_Tema_4_prezentare_2026: ECB (slides 102–106), CBC (107–111),
 * CFB with s-bit segments (112–118), OFB (119–124). CTR is not on the slides;
 * it follows NIST SP 800-38A, §6.5 (standard incrementing function on the
 * whole counter block).
 *
 * Every input and value is a bit string (see ./bits.ts), so a lesson can show
 * it as is; `fromHex()` cuts hex into blocks and `hex()` turns bits back into
 * hex for display.
 */
import { assertBits, bitsToHex, hexToBits, xorBits } from "./bits";
import { decryptBlock, encryptBlock } from "./des";
import { decrypt as aesDecrypt, encrypt as aesEncrypt, fromHex as aesBytes } from "./aes";

/** A block cipher on n-bit blocks, as the modes see it: E_K and D_K for one fixed key. */
export type BlockCipher = {
  name: string;
  /** Block length in bits. */
  n: number;
  encrypt: (block: string) => string;
  decrypt: (block: string) => string;
};

/** Hex string → list of `size`-bit pieces (the last one may be shorter): how lessons and tests feed the modes. */
export function fromHex(hexStr: string, size: number): string[] {
  return split(hexToBits(hexStr), size);
}

/** Hex for display when the length is whole hex digits, bits otherwise. */
export function hex(b: string): string {
  return b.length % 4 === 0 ? bitsToHex(b) : b;
}

const bytesToBits = (bytes: readonly number[]) => bytes.map((x) => x.toString(2).padStart(8, "0")).join("");
const bitsToBytes = (b: string) => Array.from({ length: b.length / 8 }, (_, i) => parseInt(b.slice(8 * i, 8 * i + 8), 2));

/** DES with a fixed key (./des.ts): n = 64. */
export function desCipher(key: string): BlockCipher {
  return {
    name: "DES",
    n: 64,
    encrypt: (b) => hexToBits(encryptBlock(b, key)),
    decrypt: (b) => hexToBits(decryptBlock(b, key)),
  };
}

/** AES-128 with a fixed key (./aes.ts): n = 128. */
export function aesCipher(keyHex: string): BlockCipher {
  const key = aesBytes(keyHex);
  return {
    name: "AES-128",
    n: 128,
    encrypt: (b) => bytesToBits(aesEncrypt(bitsToBytes(b), key)),
    decrypt: (b) => bytesToBits(aesDecrypt(bitsToBytes(b), key)),
  };
}

/** Rotate an 8-bit value left by r. */
const rotl8 = (x: number, r: number) => ((x << r) | (x >>> (8 - r))) & 0xff;

/**
 * A toy cipher on 8-bit blocks, made for following the modes by hand:
 * E_K(x) = (x ⊕ K) rotated left by 3, D_K(y) = (y rotated right by 3) ⊕ K.
 * It is linear and has 256 keys: no security at all, only mechanics.
 */
export function toyCipher(k: number): BlockCipher {
  const key = k & 0xff;
  const toNum = (b: string) => parseInt(b, 2);
  const toBits = (x: number) => x.toString(2).padStart(8, "0");
  return {
    name: "toy-8",
    n: 8,
    encrypt: (b) => toBits(rotl8(toNum(b) ^ key, 3)),
    decrypt: (b) => toBits(rotl8(toNum(b), 5) ^ key),
  };
}

/** Split bits into pieces of `size`; the last piece may be shorter. */
export function split(b: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < b.length; i += size) out.push(b.slice(i, i + size));
  return out;
}

const msb = (b: string, s: number) => b.slice(0, s);
const lsb = (b: string, s: number) => (s === 0 ? "" : b.slice(b.length - s));

function full(cipher: BlockCipher, value: string, what: string): string {
  const b = assertBits(value);
  if (b.length !== cipher.n) throw new Error(`${what}: expected ${cipher.n} bits, got ${b.length}`);
  return b;
}

/* ---------- ECB (slides 102–106) ---------- */

export type EcbStep = { i: number; input: string; output: string };

/** ECB: every block on its own, c_i = E_K(x_i); with `decrypt`, x_i = D_K(c_i). */
export function ecb(cipher: BlockCipher, blocks: readonly string[], { decrypt = false }: { decrypt?: boolean } = {}) {
  const steps: EcbStep[] = blocks.map((v, j) => {
    const input = full(cipher, v, `block ${j + 1}`);
    return { i: j + 1, input, output: decrypt ? cipher.decrypt(input) : cipher.encrypt(input) };
  });
  return { steps, out: steps.map((s) => s.output) };
}

/* ---------- CBC (slides 107–111) ---------- */

/** x: plaintext block, prev: c_{i−1} (c_0 = IV), input: what enters E or leaves D, c: ciphertext block. */
export type CbcStep = { i: number; x: string; prev: string; input: string; c: string };

/** CBC encryption: c_0 = IV, c_i = E_K(x_i ⊕ c_{i−1}) (slide 108). */
export function cbcEncrypt(cipher: BlockCipher, iv: string, blocks: readonly string[]) {
  let prev = full(cipher, iv, "IV");
  const steps: CbcStep[] = blocks.map((v, j) => {
    const x = full(cipher, v, `block ${j + 1}`);
    const input = xorBits(x, prev);
    const c = cipher.encrypt(input);
    const step = { i: j + 1, x, prev, input, c };
    prev = c;
    return step;
  });
  return { steps, out: steps.map((s) => s.c) };
}

/** CBC decryption: x_i = D_K(c_i) ⊕ c_{i−1} (slide 109). `input` is D_K(c_i). */
export function cbcDecrypt(cipher: BlockCipher, iv: string, blocks: readonly string[]) {
  let prev = full(cipher, iv, "IV");
  const steps: CbcStep[] = blocks.map((v, j) => {
    const c = full(cipher, v, `block ${j + 1}`);
    const input = cipher.decrypt(c);
    const x = xorBits(input, prev);
    const step = { i: j + 1, x, prev, input, c };
    prev = c;
    return step;
  });
  return { steps, out: steps.map((s) => s.x) };
}

/* ---------- CFB (slides 112–118) ---------- */

/** I: input block, O = E_K(I), z = MSB_s(O), x: plaintext segment, c: ciphertext segment. */
export type StreamStep = { i: number; I: string; O: string; z: string; x: string; c: string };

/**
 * CFB with s-bit segments, 1 ≤ s ≤ n (slides 112–115): I_1 = IV, O_i = E_K(I_i),
 * z_i = MSB_s(O_i), c_i = x_i ⊕ z_i, then I_{i+1} = LSB_{n−s}(I_i) ∥ c_i (the
 * register shifts left by s and takes in the ciphertext segment). Decryption
 * runs the same register on the ciphertext; the cipher is only used to encrypt.
 */
export function cfb(cipher: BlockCipher, iv: string, segments: readonly string[], s: number, { decrypt = false }: { decrypt?: boolean } = {}) {
  if (!(s >= 1 && s <= cipher.n)) throw new Error(`segment size must be 1..${cipher.n}`);
  let I = full(cipher, iv, "IV");
  const steps: StreamStep[] = segments.map((v, j) => {
    const seg = assertBits(v);
    if (seg.length !== s) throw new Error(`segment ${j + 1}: expected ${s} bits, got ${seg.length}`);
    const O = cipher.encrypt(I);
    const z = msb(O, s);
    const other = xorBits(seg, z);
    const [x, c] = decrypt ? [other, seg] : [seg, other];
    const step = { i: j + 1, I, O, z, x, c };
    I = lsb(I, cipher.n - s) + c;
    return step;
  });
  return { steps, out: steps.map((t) => (decrypt ? t.x : t.c)) };
}

/* ---------- OFB (slides 119–124) ---------- */

/**
 * OFB (slides 120–121): O_0 = IV, O_i = E_K(O_{i−1}), z_i = MSB_s(O_i) where s is
 * the length of segment i, c_i = x_i ⊕ z_i. The same call decrypts: the
 * keystream depends only on K and IV. Segments may have any length up to n;
 * the last one is usually the short one.
 */
export function ofb(cipher: BlockCipher, iv: string, segments: readonly string[], { decrypt = false }: { decrypt?: boolean } = {}) {
  let O = full(cipher, iv, "IV");
  const steps: StreamStep[] = segments.map((v, j) => {
    const seg = assertBits(v);
    if (seg.length < 1 || seg.length > cipher.n) throw new Error(`segment ${j + 1}: 1..${cipher.n} bits`);
    const I = O;
    O = cipher.encrypt(I);
    const z = msb(O, seg.length);
    const other = xorBits(seg, z);
    const [x, c] = decrypt ? [other, seg] : [seg, other];
    return { i: j + 1, I, O, z, x, c };
  });
  return { steps, out: steps.map((t) => (decrypt ? t.x : t.c)) };
}

/** The first `count` keystream blocks O_1, O_2, … of OFB: computable before any data arrives (slide 124). */
export function ofbKeystream(cipher: BlockCipher, iv: string, count: number): string[] {
  let O = full(cipher, iv, "IV");
  return Array.from({ length: count }, () => (O = cipher.encrypt(O)));
}

/* ---------- CTR (NIST SP 800-38A §6.5; not on the slides) ---------- */

/** Counter block + 1 modulo 2^n (the standard incrementing function on the whole block, SP 800-38A B.1). */
export function increment(block: string): string {
  const n = block.length;
  const next = (BigInt("0b" + block) + 1n) % (1n << BigInt(n));
  return next.toString(2).padStart(n, "0");
}

/**
 * CTR: T_1 = initial counter, T_{j+1} = T_j + 1, O_j = E_K(T_j), c_j = x_j ⊕ O_j;
 * a short last block uses MSB_u(O_j). Encryption and decryption are the same.
 * Every counter block must be different from every other one used with the
 * same key, across all messages.
 */
export function ctr(cipher: BlockCipher, counter: string, blocks: readonly string[], { decrypt = false }: { decrypt?: boolean } = {}) {
  let T = full(cipher, counter, "counter");
  const steps: StreamStep[] = blocks.map((v, j) => {
    const seg = assertBits(v);
    if (seg.length < 1 || seg.length > cipher.n) throw new Error(`block ${j + 1}: 1..${cipher.n} bits`);
    const I = T;
    const O = cipher.encrypt(I);
    const z = msb(O, seg.length);
    const other = xorBits(seg, z);
    const [x, c] = decrypt ? [other, seg] : [seg, other];
    T = increment(T);
    return { i: j + 1, I, O, z, x, c };
  });
  return { steps, out: steps.map((t) => (decrypt ? t.x : t.c)) };
}

/* ---------- transmission errors ---------- */

/** Flip bit `pos` (0-based, from the left) of a bit string. */
export function flipBit(b: string, pos: number): string {
  return b.slice(0, pos) + (b[pos] === "1" ? "0" : "1") + b.slice(pos + 1);
}

/** Number of differing bits per block between two lists of equal-length blocks. */
export function blockDiffs(a: readonly string[], b: readonly string[]): number[] {
  return a.map((x, i) => [...x].filter((bit, k) => bit !== b[i][k]).length);
}

/* ---------- ECB vs CBC picture ---------- */

/**
 * The ECB vs CBC picture demo: an original bitmap (a padlock with a keyhole
 * on a plain background), one byte per pixel, three gray levels.
 */
export const PICTURE = { width: 64, height: 48, background: 0xe8, body: 0x30, shackle: 0x80 } as const;

export function padlockBitmap(): number[] {
  const { width: w, height: h, background, body, shackle } = PICTURE;
  const px: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v: number = background;
      // shackle: a ring (half above the body), centre (32, 20), radii 9..14
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 20);
      if (y < 24 && d >= 9 && d <= 14) v = shackle;
      // body: rounded-corner rectangle 14..50 × 22..44
      const inBody = x >= 14 && x < 50 && y >= 22 && y < 44;
      const corner = (cx: number, cy: number) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > 4;
      const cut = (x < 18 && y < 26 && corner(18, 26)) || (x >= 46 && y < 26 && corner(46, 26)) || (x < 18 && y >= 40 && corner(18, 40)) || (x >= 46 && y >= 40 && corner(46, 40));
      if (inBody && !cut) v = body;
      // keyhole: a disc and a slot
      if (Math.hypot(x + 0.5 - 32, y + 0.5 - 30) <= 3.2 || (x >= 31 && x < 33 && y >= 30 && y < 38)) v = background;
      px.push(v);
    }
  }
  return px;
}

/** Encrypt a byte array in ECB or CBC with `cipher` (length a multiple of n/8); returns bytes. */
export function encryptBytes(cipher: BlockCipher, bytes: readonly number[], mode: "ecb" | "cbc", iv?: string): number[] {
  const blocks = split(bytesToBits(bytes), cipher.n);
  const out = mode === "ecb" ? ecb(cipher, blocks).out : cbcEncrypt(cipher, iv ?? "0".repeat(cipher.n), blocks).out;
  return bitsToBytes(out.join(""));
}

/** How many blocks of `bytes` (n-bit blocks) are repeats of an earlier block. */
export function repeatedBlocks(bytes: readonly number[], n: number): number {
  const seen = new Set<string>();
  let repeats = 0;
  for (const b of split(bytesToBits(bytes), n)) {
    if (seen.has(b)) repeats++;
    else seen.add(b);
  }
  return repeats;
}
