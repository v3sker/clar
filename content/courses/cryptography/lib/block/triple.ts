/**
 * Module 4 (block-ciphers), lesson triple-des-and-desx: triple DES and DES-X
 * built on the course's own DES (./des.ts). Formulas as on the slides of
 * Criptografie_Tema_4_prezentare_2026: generic triple encryption (slide 94),
 * DES-EEE3, DES-EDE3 and DES-EDE2 (slide 96), keying options (slide 97),
 * DES-X key whitening (slide 98); solved problem 8 (EDE inversion and
 * coinciding keys) in Cifruri_bloc_Probleme_rezolvari_variante_evaluare.
 *
 * Blocks and keys are 16 hex digits (or 64-bit strings); outputs are 16
 * uppercase hex digits, like ./des.ts.
 */
import { bitsToHex, toBlock, xorBits } from "./bits";
import { decryptBlock, encryptBlock } from "./des";

/** EEE: three encryptions; EDE: encrypt, decrypt, encrypt. */
export type TripleOrder = "EEE" | "EDE";

export type TripleStage = {
  /** 1, 2, 3 in the order applied. */
  stage: number;
  op: "E" | "D";
  /** Index of the key used, 1..3 (K3 = K1 in the two-key variants). */
  keyIndex: number;
  key: string;
  input: string;
  output: string;
};

export type TripleTrace = { stages: TripleStage[]; output: string };

const des = (op: "E" | "D", block: string, key: string) => (op === "E" ? encryptBlock(block, key) : decryptBlock(block, key));
const hex = (v: string) => bitsToHex(toBlock(v, 64));

/**
 * Triple DES on one block. Encryption applies stage 1 with K1, stage 2 with
 * K2, stage 3 with K3 (slide 96): EEE gives E_K3(E_K2(E_K1(M))), EDE gives
 * E_K3(D_K2(E_K1(M))). Decryption undoes each stage in reverse order with the
 * inverse transformation (problem 8a): EDE gives D_K1(E_K2(D_K3(C))).
 * Pass two keys for the two-key variants (K3 = K1).
 */
export function tripleTrace(
  block: string,
  keys: readonly [string, string] | readonly [string, string, string],
  { order = "EDE", decrypt = false }: { order?: TripleOrder; decrypt?: boolean } = {},
): TripleTrace {
  const ks = keys.length === 2 ? [keys[0], keys[1], keys[0]] : [...keys];
  const ops: ("E" | "D")[] = order === "EDE" ? ["E", "D", "E"] : ["E", "E", "E"];
  const plan = decrypt
    ? [2, 1, 0].map((i) => ({ op: ops[i] === "E" ? ("D" as const) : ("E" as const), keyIndex: i + 1 }))
    : [0, 1, 2].map((i) => ({ op: ops[i], keyIndex: i + 1 }));
  let cur = hex(block);
  const stages = plan.map(({ op, keyIndex }, j) => {
    const key = hex(ks[keyIndex - 1]);
    const input = cur;
    cur = des(op, input, key);
    return { stage: j + 1, op, keyIndex, key, input, output: cur };
  });
  return { stages, output: cur };
}

export const tripleEncrypt = (block: string, keys: readonly [string, string] | readonly [string, string, string], order: TripleOrder = "EDE") =>
  tripleTrace(block, keys, { order }).output;

export const tripleDecrypt = (block: string, keys: readonly [string, string] | readonly [string, string, string], order: TripleOrder = "EDE") =>
  tripleTrace(block, keys, { order, decrypt: true }).output;

/** Effective DES key bits per DES key, and the key length of each keying option (slide 97). */
export const DES_KEY_BITS = 56;
export const tripleKeyBits = (independentKeys: 1 | 2 | 3) => independentKeys * DES_KEY_BITS;

/** DES-X key material: the DES key plus two 64-bit whitening keys (slide 98). */
export const DESX_WHITENING_BITS = 64;
export const desxKeyBits = () => DES_KEY_BITS + 2 * DESX_WHITENING_BITS;

/** `pre` is XORed before DES (K1 when encrypting, K2 when decrypting), `post` after it. */
export type DesxTrace = { input: string; pre: string; whitenedIn: string; desOut: string; post: string; output: string };

/** DES-X(M) = K2 ⊕ DES_K(M ⊕ K1) (slide 98). With `decrypt`, M = K1 ⊕ DES⁻¹_K(C ⊕ K2). */
export function desxTrace(block: string, key: string, k1: string, k2: string, { decrypt = false }: { decrypt?: boolean } = {}): DesxTrace {
  const [pre, post] = decrypt ? [k2, k1] : [k1, k2];
  const input = hex(block);
  const whitenedIn = bitsToHex(xorBits(toBlock(input, 64), toBlock(pre, 64)));
  const desOut = decrypt ? decryptBlock(whitenedIn, key) : encryptBlock(whitenedIn, key);
  const output = bitsToHex(xorBits(toBlock(desOut, 64), toBlock(post, 64)));
  return { input, pre: hex(pre), whitenedIn, desOut, post: hex(post), output };
}

export const desxEncrypt = (block: string, key: string, k1: string, k2: string) => desxTrace(block, key, k1, k2).output;
export const desxDecrypt = (block: string, key: string, k1: string, k2: string) => desxTrace(block, key, k1, k2, { decrypt: true }).output;
