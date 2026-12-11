/**
 * Module 6 (hash-functions), lesson block-cipher-hashing: compression functions
 * built from a block cipher. Everything is hex in, hex out (uppercase), over the
 * course's own ciphers (../block/modes.ts: aesCipher, desCipher).
 *
 * Sources. Davies–Meyer and the dedicated/block-cipher split: slides 40–42 of
 * Criptografie_Tema6_Functii_hash_criptografice, Material teoretic Tema N6
 * pp. 27–33 (the figure on p. 32 is Matyas–Meyer–Oseas). Miyaguchi–Preneel,
 * MDC-2 and MDC-4 are NOT in the Moodle files: they follow Handbook of Applied
 * Cryptography (Menezes, van Oorschot, Vanstone), §9.4.1, Algorithms 9.41–9.47.
 * Hirose: S. Hirose, "Some Plausible Constructions of Double-Block-Length Hash
 * Functions", FSE 2006, LNCS 4047, pp. 210–225 (the constant c is any nonzero
 * value; this course picks 0…01).
 */
import { bitsToHex, hexToBits, xorBits } from "../block/bits";
import { aesCipher, desCipher } from "../block/modes";

const X = (...hexes: string[]) => bitsToHex(hexes.map(hexToBits).reduce((a, b) => xorBits(a, b)));
const aesHex = (keyHex: string, blockHex: string) => bitsToHex(aesCipher(keyHex).encrypt(hexToBits(blockHex)));
const aesInv = (keyHex: string, blockHex: string) => bitsToHex(aesCipher(keyHex).decrypt(hexToBits(blockHex)));

/** A fixed initial value for the AES-based schemes: 16 bytes 00 01 02 … 0F (our own choice, as in NIST SP 800-38A's IV). */
export const AES_IV = "000102030405060708090A0B0C0D0E0F";

export type Scheme = "dm" | "mmo" | "mp";

export type SchemeStep = {
  i: number;
  /** H_{i−1}. */
  prev: string;
  /** The message block x_i. */
  block: string;
  /** The AES key: x_i for Davies–Meyer, g(H_{i−1}) = H_{i−1} otherwise. */
  key: string;
  /** The block that goes through E: H_{i−1} for Davies–Meyer, x_i otherwise. */
  input: string;
  /** E_key(input). */
  enc: string;
  /** The values XORed into `enc`, in order. */
  xors: string[];
  /** H_i. */
  out: string;
};

/**
 * One compression step with AES-128 (n = k = 128, so g is the identity).
 *  dm  (Davies–Meyer, slide 42):        H_i = E_{x_i}(H_{i−1}) ⊕ H_{i−1}
 *  mmo (Matyas–Meyer–Oseas, T-ro p. 32): H_i = E_{g(H_{i−1})}(x_i) ⊕ x_i
 *  mp  (Miyaguchi–Preneel, HAC 9.43):    H_i = E_{g(H_{i−1})}(x_i) ⊕ x_i ⊕ H_{i−1}
 */
export function compress(scheme: Scheme, prev: string, block: string, i = 1): SchemeStep {
  const key = scheme === "dm" ? block : prev;
  const input = scheme === "dm" ? prev : block;
  const enc = aesHex(key, input);
  const xors = scheme === "dm" ? [prev] : scheme === "mmo" ? [block] : [block, prev];
  return { i, prev, block, key, input, enc, xors, out: X(enc, ...xors) };
}

/** The whole chain H_0 = IV, H_i = f(H_{i−1}, x_i) for message blocks given in hex (padding is the caller's job). */
export function blockHash(scheme: Scheme, blocks: readonly string[], iv = AES_IV) {
  const steps: SchemeStep[] = [];
  let h = iv;
  blocks.forEach((b, j) => {
    const s = compress(scheme, h, b, j + 1);
    steps.push(s);
    h = s.out;
  });
  return { steps, digest: h };
}

/**
 * Why a plain encryption cannot be a compression function (slide 41): with
 * H_i = E_{x_i}(H_{i−1}) and no feedforward, anyone who knows x_i runs the
 * cipher backwards and recovers H_{i−1} from H_i. Returns that H_{i−1}.
 */
export const invertPlainEncryption = (block: string, out: string) => aesInv(block, out);

/**
 * Davies–Meyer has a fixed point for every block: H = D_x(0) gives
 * f(H, x) = E_x(H) ⊕ H = 0 ⊕ H = H (HAC, remark on fixed points; used by attacks, not by honest hashing).
 */
export const daviesMeyerFixedPoint = (block: string) => aesInv(block, "0".repeat(32));

/* ---------- double-length: MDC-2, MDC-4 (DES, HAC 9.46–9.47) ---------- */

export const MDC_IV = "5252525252525252";
export const MDC_IV_TILDE = "2525252525252525";

/**
 * g and g̃ of HAC §9.4.1: take the 64-bit value U and set its bits 2 and 3 to "10"
 * (g) or "01" (g̃). DES ignores every eighth bit, so the 64-bit result is a valid
 * DES key and the deleted parity bits of the Handbook change nothing.
 */
export function mdcKey(u: string, tilde: boolean): string {
  const b = hexToBits(u);
  return bitsToHex(b[0] + (tilde ? "01" : "10") + b.slice(3));
}

const desE = (key: string, block: string) => bitsToHex(desCipher(key).encrypt(hexToBits(block)));
/** E_{key}(x) ⊕ x, the Matyas–Meyer–Oseas step on DES. */
const mmoDes = (key: string, x: string) => X(desE(key, x), x);

export type Mdc2Step = { i: number; block: string; H: string; Ht: string; C: string; Ct: string; outH: string; outHt: string };

/** One MDC-2 step: two parallel MMO steps with g and g̃, then the halves are crossed (Algorithm 9.46). */
export function mdc2Step(H: string, Ht: string, x: string, i = 1): Mdc2Step {
  const C = mmoDes(mdcKey(H, false), x);
  const Ct = mmoDes(mdcKey(Ht, true), x);
  return { i, block: x, H, Ht, C, Ct, outH: C.slice(0, 8) + Ct.slice(8), outHt: Ct.slice(0, 8) + C.slice(8) };
}

/** MDC-2: 128-bit hash H_t ‖ H̃_t of 64-bit blocks (hex), at least two (HAC: t ≥ 2). */
export function mdc2(blocks: readonly string[]) {
  let H = MDC_IV;
  let Ht = MDC_IV_TILDE;
  const steps = blocks.map((x, j) => {
    const s = mdc2Step(H, Ht, x, j + 1);
    H = s.outH;
    Ht = s.outHt;
    return s;
  });
  return { steps, digest: H + Ht };
}

/** MDC-4: two MDC-2 steps per block, the second one fed with the previous chaining values (Algorithm 9.47). */
export function mdc4(blocks: readonly string[]) {
  let G = MDC_IV;
  let Gt = MDC_IV_TILDE;
  const steps = blocks.map((x, j) => {
    const first = mdc2Step(G, Gt, x, j + 1);
    const D = mmoDes(mdcKey(first.outH, false), Gt);
    const Dt = mmoDes(mdcKey(first.outHt, true), G);
    const next = { G: D.slice(0, 8) + Dt.slice(8), Gt: Dt.slice(0, 8) + D.slice(8) };
    const s = { i: j + 1, block: x, first, D, Dt, outG: next.G, outGt: next.Gt };
    G = next.G;
    Gt = next.Gt;
    return s;
  });
  return { steps, digest: G + Gt };
}

/* ---------- double-length: Hirose (AES-256, FSE 2006) ---------- */

export const HIROSE_C = "00000000000000000000000000000001";
export const HIROSE_IV = { G: "00000000000000000000000000000000", H: "000102030405060708090A0B0C0D0E0F" };

export type HiroseStep = { i: number; block: string; G: string; H: string; key: string; outG: string; outH: string };

/**
 * One Hirose step with AES-256 (block 128, key 256), message block of 128 bits:
 *  G_i = E_{H_{i−1}‖x_i}(G_{i−1}) ⊕ G_{i−1}
 *  H_i = E_{H_{i−1}‖x_i}(G_{i−1} ⊕ c) ⊕ G_{i−1} ⊕ c
 * Both halves use the same key: one key expansion, two encryptions.
 */
export function hiroseStep(G: string, H: string, x: string, i = 1): HiroseStep {
  const key = H + x;
  const Gc = X(G, HIROSE_C);
  return { i, block: x, G, H, key, outG: X(aesHex(key, G), G), outH: X(aesHex(key, Gc), Gc) };
}

export function hirose(blocks: readonly string[]) {
  let { G, H } = HIROSE_IV;
  const steps = blocks.map((x, j) => {
    const s = hiroseStep(G, H, x, j + 1);
    G = s.outG;
    H = s.outH;
    return s;
  });
  return { steps, digest: G + H };
}
