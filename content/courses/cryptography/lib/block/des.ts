/**
 * DES (FIPS 46-3), written for teaching: every intermediate value is a bit
 * string (see ./bits.ts) that a lesson can show. Tables as on the slides of
 * Criptografie_Tema_4_prezentare_2026: IP and IP⁻¹ (slide 48, Table 2.3.1),
 * E and P (slide 53, Table 2.3.2), S1–S8 (slides 57–60), PC-1 and PC-2
 * (slide 68, Table 2.3.4), rotations (slide 67).
 *
 * Stable API (M4c 3DES/modes and M4e problems build on it):
 * - `encryptBlock(block, key)` / `decryptBlock(block, key)`: 16 hex digits in,
 *   16 uppercase hex digits out. Both also accept 64-bit strings.
 * - `subkeys(key)`: K1..K16 as 48-bit strings; `keySchedule(key)` adds C, D.
 * - `desTrace(block, key, { decrypt })`: IP, every round, pre-output, output.
 * - `roundFunction(R, K)`: E, E ⊕ K, the eight S-box lookups, S, P.
 * - `sboxLookup(box, six)`: one S-box with its row and column.
 */
import { bitsToHex, bitsToNumber, chunks, numberToBits, permute, rotl, toBlock, xorBits } from "./bits";

/** Initial permutation IP (slide 48). */
export const IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
  57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7,
] as const;

/** Final permutation IP⁻¹ (slide 48). */
export const FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31, 38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
  36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27, 34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25,
] as const;

/** Expansion E, 32 → 48 bits (slide 53). */
export const E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17,
  16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1,
] as const;

/** Permutation P inside f (slide 53). */
export const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25] as const;

/** PC-1, 64 → 56 bits: the first 28 give C0, the last 28 give D0 (slide 68). */
export const PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4,
] as const;

/** PC-2, 56 → 48 bits from Ci ∥ Di (slide 68). */
export const PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
  41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32,
] as const;

/** Left rotations v1..v16: 1 in rounds 1, 2, 9, 16, otherwise 2 (slide 67). */
export const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1] as const;

/** Positions of the parity bits in the 64-bit key (slide 38). */
export const PARITY_BITS = [8, 16, 24, 32, 40, 48, 56, 64] as const;

/** S1..S8, each 4 rows × 16 columns (slides 57–60). SBOX[j][row][col], j = 0 for S1. */
export const SBOX: readonly (readonly (readonly number[])[])[] = [
  [
    [14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7],
    [0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8],
    [4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0],
    [15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13],
  ],
  [
    [15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10],
    [3, 13, 4, 7, 15, 2, 8, 14, 12, 0, 1, 10, 6, 9, 11, 5],
    [0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15],
    [13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9],
  ],
  [
    [10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8],
    [13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1],
    [13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7],
    [1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12],
  ],
  [
    [7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15],
    [13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9],
    [10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4],
    [3, 15, 0, 6, 10, 1, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14],
  ],
  [
    [2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9],
    [14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6],
    [4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14],
    [11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3],
  ],
  [
    [12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11],
    [10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8],
    [9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6],
    [4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13],
  ],
  [
    [4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1],
    [13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6],
    [1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2],
    [6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12],
  ],
  [
    [13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7],
    [1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2],
    [7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8],
    [2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11],
  ],
];

/** One S-box lookup: row from the outer bits b1b6, column from b2b3b4b5 (slide 54). */
export type SboxLookup = { box: number; input: string; row: number; col: number; value: number; output: string };

/** Look up 6 bits in S-box `box` (1..8). */
export function sboxLookup(box: number, six: string): SboxLookup {
  if (!Number.isInteger(box) || box < 1 || box > 8) throw new Error(`no S-box S${box}`);
  const input = toBlock(six, 6);
  const row = bitsToNumber(input[0] + input[5]);
  const col = bitsToNumber(input.slice(1, 5));
  const value = SBOX[box - 1][row][col];
  return { box, input, row, col, value, output: numberToBits(value, 4) };
}

/** Everything f(R, K) computes, in order (slides 49–61). */
export type RoundFunction = {
  /** R, 32 bits. */
  R: string;
  /** Subkey, 48 bits. */
  K: string;
  /** E(R), 48 bits. */
  expanded: string;
  /** B = E(R) ⊕ K, 48 bits. */
  mixed: string;
  /** The eight S-box lookups on B1..B8. */
  lookups: SboxLookup[];
  /** S(B), 32 bits. */
  substituted: string;
  /** f(R, K) = P(S(B)), 32 bits. */
  output: string;
};

/** The DES round function f(R, K) = P(S(E(R) ⊕ K)). R: 32 bits or 8 hex digits; K: 48 bits or 12 hex digits. */
export function roundFunction(R: string, K: string): RoundFunction {
  const r = toBlock(R, 32);
  const k = toBlock(K, 48);
  const expanded = permute(r, E);
  const mixed = xorBits(expanded, k);
  const lookups = chunks(mixed, 6).map((six, j) => sboxLookup(j + 1, six));
  const substituted = lookups.map((l) => l.output).join("");
  return { R: r, K: k, expanded, mixed, lookups, substituted, output: permute(substituted, P) };
}

/** One step of the key schedule: the rotation, then Ci, Di and Ki = PC-2(Ci ∥ Di). */
export type KeyRound = { i: number; shift: number; C: string; D: string; K: string };

export type KeySchedule = {
  /** The 64-bit key. */
  key: string;
  /** PC-1(K), 56 bits. */
  pc1: string;
  C0: string;
  D0: string;
  rounds: KeyRound[];
};

/** The full key schedule (slides 64–69). The key is 16 hex digits or 64 bits; parity bits are ignored, not checked. */
export function keySchedule(key: string): KeySchedule {
  const k = toBlock(key, 64);
  const pc1 = permute(k, PC1);
  let C = pc1.slice(0, 28);
  let D = pc1.slice(28);
  const C0 = C;
  const D0 = D;
  const rounds = SHIFTS.map((shift, idx) => {
    C = rotl(C, shift);
    D = rotl(D, shift);
    return { i: idx + 1, shift, C, D, K: permute(C + D, PC2) };
  });
  return { key: k, pc1, C0, D0, rounds };
}

/** K1..K16, each 48 bits. */
export function subkeys(key: string): string[] {
  return keySchedule(key).rounds.map((r) => r.K);
}

/** One Feistel round: Li = Ri−1, Ri = Li−1 ⊕ f(Ri−1, Ki). `K` is the subkey actually used (reversed order when decrypting). */
export type DesRound = { i: number; K: string; f: RoundFunction; L: string; R: string };

export type DesTrace = {
  input: string;
  /** IP(M) = L0 ∥ R0. */
  ip: string;
  L0: string;
  R0: string;
  rounds: DesRound[];
  /** R16 ∥ L16, the block IP⁻¹ is applied to. */
  preoutput: string;
  /** IP⁻¹(R16 ∥ L16), 64 bits. */
  output: string;
};

/**
 * DES on one 64-bit block, round by round. `decrypt` runs the same network
 * with the subkeys in order K16..K1 (slide 43). Rounds are reported in the
 * standard notation (L16 = R15), so `preoutput` = R16 ∥ L16.
 */
export function desTrace(block: string, key: string, { decrypt = false }: { decrypt?: boolean } = {}): DesTrace {
  const input = toBlock(block, 64);
  const ks = subkeys(key);
  const order = decrypt ? [...ks].reverse() : ks;
  const ip = permute(input, IP);
  let L = ip.slice(0, 32);
  let R = ip.slice(32);
  const L0 = L;
  const R0 = R;
  const rounds = order.map((K, idx) => {
    const f = roundFunction(R, K);
    const next = xorBits(L, f.output);
    L = R;
    R = next;
    return { i: idx + 1, K, f, L, R };
  });
  const preoutput = R + L;
  return { input, ip, L0, R0, rounds, preoutput, output: permute(preoutput, FP) };
}

/** DES encryption of one block: 16 hex digits (or 64 bits) in, 16 uppercase hex digits out. */
export function encryptBlock(block: string, key: string): string {
  return bitsToHex(desTrace(block, key).output);
}

/** DES decryption of one block: 16 hex digits (or 64 bits) in, 16 uppercase hex digits out. */
export function decryptBlock(block: string, key: string): string {
  return bitsToHex(desTrace(block, key, { decrypt: true }).output);
}

/** True when the key has odd parity in every byte (each byte has an odd number of ones), as FIPS 46-3 asks. */
export function hasOddParity(key: string): boolean {
  const k = toBlock(key, 64);
  return chunks(k, 8).every((byte) => [...byte].filter((b) => b === "1").length % 2 === 1);
}
