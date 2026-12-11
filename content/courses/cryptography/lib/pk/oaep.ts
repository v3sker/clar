/**
 * RSAES-OAEP (PKCS #1 v2.2, RFC 8017 §7.1), as described in Materialul teoretic
 * - Tema N5 (ro), pp. 62–82, with every intermediate value for the lesson
 * rsa-oaep. The hash is a parameter: SHA-256 for real sizes, and a 4-byte toy
 * hash so that a whole encoded block fits on one line.
 *
 * Teaching code: the seed is an argument and decoding is not constant-time.
 */
import { sha256 } from "../sha256";
import { modPow } from "./arith";

export type HashFn = { name: string; hLen: number; digest: (data: Uint8Array) => Uint8Array };

export const SHA256: HashFn = { name: "SHA-256", hLen: 32, digest: sha256 };
/** The toy hash of the lesson: the first 4 bytes of SHA-256. Not secure. */
export const H4: HashFn = { name: "H₄", hLen: 4, digest: (data) => sha256(data).slice(0, 4) };

const EMPTY = new Uint8Array(0);

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function xor(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length !== b.length) throw new RangeError("lengths differ");
  return a.map((v, i) => v ^ b[i]);
}

export function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/\s/g, "");
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new RangeError("not a byte string in hex");
  return Uint8Array.from({ length: h.length / 2 }, (_, i) => parseInt(h.slice(2 * i, 2 * i + 2), 16));
}

/** Octet string to integer: base-256 digits, most significant first. */
export function os2ip(X: Uint8Array): bigint {
  let x = 0n;
  for (const b of X) x = x * 256n + BigInt(b);
  return x;
}

/** Integer to an octet string of exactly xLen bytes. */
export function i2osp(x: bigint, xLen: number): Uint8Array {
  if (x < 0n || x >= 256n ** BigInt(xLen)) throw new RangeError("integer too large");
  const out = new Uint8Array(xLen);
  let v = x;
  for (let i = xLen - 1; i >= 0; i--) {
    out[i] = Number(v & 255n);
    v >>= 8n;
  }
  return out;
}

/** The hash blocks MGF1 concatenates, and the mask cut from them. */
export function mgf1Trace(seed: Uint8Array, maskLen: number, H: HashFn = SHA256): { blocks: { counter: Uint8Array; hash: Uint8Array }[]; mask: Uint8Array } {
  const blocks = Array.from({ length: Math.ceil(maskLen / H.hLen) }, (_, i) => {
    const counter = i2osp(BigInt(i), 4);
    return { counter, hash: H.digest(concat(seed, counter)) };
  });
  return { blocks, mask: concat(...blocks.map((b) => b.hash)).slice(0, maskLen) };
}

export const mgf1 = (seed: Uint8Array, maskLen: number, H: HashFn = SHA256): Uint8Array => mgf1Trace(seed, maskLen, H).mask;

/** The longest message for a k-byte modulus; negative when the key is too short. */
export const maxMessageLength = (k: number, hLen = 32): number => k - 2 * hLen - 2;

export type OaepTrace = {
  lHash: Uint8Array;
  PS: Uint8Array;
  M: Uint8Array;
  DB: Uint8Array;
  seed: Uint8Array;
  dbMask: Uint8Array;
  maskedDB: Uint8Array;
  seedMask: Uint8Array;
  maskedSeed: Uint8Array;
  EM: Uint8Array;
};

export type OaepOptions = { k: number; hash?: HashFn; label?: Uint8Array };

/** EME-OAEP encoding of M into k bytes. A real encryption needs a fresh random seed. */
export function oaepEncode(M: Uint8Array, seed: Uint8Array, { k, hash = SHA256, label = EMPTY }: OaepOptions): OaepTrace {
  const h = hash.hLen;
  if (M.length > maxMessageLength(k, h)) throw new RangeError("message too long");
  if (seed.length !== h) throw new RangeError("the seed must have hLen bytes");
  const lHash = hash.digest(label);
  const PS = new Uint8Array(k - M.length - 2 * h - 2);
  const DB = concat(lHash, PS, Uint8Array.of(1), M);
  const dbMask = mgf1(seed, k - h - 1, hash);
  const maskedDB = xor(DB, dbMask);
  const seedMask = mgf1(maskedDB, h, hash);
  const maskedSeed = xor(seed, seedMask);
  return { lHash, PS, M, DB, seed, dbMask, maskedDB, seedMask, maskedSeed, EM: concat(Uint8Array.of(0), maskedSeed, maskedDB) };
}

/** EME-OAEP decoding. Any failed check gives null: one generic error, no reason. */
export function oaepDecode(EM: Uint8Array, { k, hash = SHA256, label = EMPTY }: OaepOptions): OaepTrace | null {
  const h = hash.hLen;
  if (EM.length !== k || k < 2 * h + 2) return null;
  const lHash = hash.digest(label);
  const maskedSeed = EM.slice(1, 1 + h);
  const maskedDB = EM.slice(1 + h);
  const seedMask = mgf1(maskedDB, h, hash);
  const seed = xor(maskedSeed, seedMask);
  const dbMask = mgf1(seed, k - h - 1, hash);
  const DB = xor(maskedDB, dbMask);
  let sep = h;
  while (sep < DB.length && DB[sep] === 0) sep++;
  const ok = EM[0] === 0 && DB[sep] === 1 && lHash.every((v, i) => v === DB[i]);
  if (!ok) return null;
  return { lHash, PS: DB.slice(h, sep), M: DB.slice(sep + 1), DB, seed, dbMask, maskedDB, seedMask, maskedSeed, EM };
}

/** The length of n in bytes: k. */
export const byteLength = (n: bigint): number => Math.ceil(n.toString(2).length / 8);

/** RSAES-OAEP encryption: encode, then m^e mod n. */
export function rsaOaepEncrypt(M: Uint8Array, seed: Uint8Array, key: { n: bigint; e: bigint }, opts: Omit<OaepOptions, "k"> = {}): Uint8Array {
  const k = byteLength(key.n);
  return i2osp(modPow(os2ip(oaepEncode(M, seed, { k, ...opts }).EM), key.e, key.n), k);
}

/** RSAES-OAEP decryption, or null ("Eroare la decriptare") whatever went wrong. */
export function rsaOaepDecrypt(C: Uint8Array, key: { n: bigint; d: bigint }, opts: Omit<OaepOptions, "k"> = {}): Uint8Array | null {
  const k = byteLength(key.n);
  const c = os2ip(C);
  if (C.length !== k || c >= key.n) return null;
  return oaepDecode(i2osp(modPow(c, key.d, key.n), k), { k, ...opts })?.M ?? null;
}

/**
 * The 128-bit RSA key of the lesson: k = 16 bytes, so every block is readable.
 * A 128-bit modulus is factored in moments; real keys have at least 2048 bits.
 */
export const TOY_KEY = {
  p: 0xd1a5c3e97b240fc1n,
  q: 0xc6f0314b8ea2796dn,
  n: 0xa2eae94cdb006cf91ec041b77feeee2dn,
  e: 65537n,
  d: 0x4c8ed1756150b0e41c731223187d6101n,
};
