/**
 * Salsa20 (D. J. Bernstein, eSTREAM software profile), in the notation of
 * Tema 3, slides 74–96, and Materialul teoretic - Tema N3, pp. 52–77.
 * Words are unsigned 32-bit numbers; bytes are 0…255.
 */

export type Word = number;

const u32 = (x: number): Word => x >>> 0;

/** u ⊞ v = (u + v) mod 2^32 (slide 75). */
export const add = (u: Word, v: Word): Word => u32(u + v);
/** rol(u, c): cyclic left rotation by c bits (slide 75). */
export const rol = (u: Word, c: number): Word => u32((u << c) | (u >>> (32 - c)));
export const xor = (u: Word, v: Word): Word => u32(u ^ v);

/** A word as 8 hex digits, e.g. 0x00000080 → "00000080". */
export const hex8 = (w: Word): string => u32(w).toString(16).padStart(8, "0");
/** A word as 32 bits, most significant first. */
export const bin32 = (w: Word): string => u32(w).toString(2).padStart(32, "0");

/** littleendian(b0, b1, b2, b3) = b0 + 2^8 b1 + 2^16 b2 + 2^24 b3 (slide 78). */
export function littleendian(b: readonly number[]): Word {
  if (b.length !== 4) throw new Error("littleendian takes 4 bytes");
  return u32(b[0] + (b[1] << 8) + (b[2] << 16) + b[3] * 2 ** 24);
}
export const littleendianInv = (w: Word): number[] => [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, (w >>> 24) & 0xff];

export const wordsFromBytes = (b: readonly number[]): Word[] => {
  if (b.length % 4) throw new Error("byte count must be a multiple of 4");
  return Array.from({ length: b.length / 4 }, (_, i) => littleendian(b.slice(4 * i, 4 * i + 4)));
};
export const bytesFromWords = (w: readonly Word[]): number[] => w.flatMap(littleendianInv);

/** One ARX line of quarterround: target ← target ⊕ rol(a ⊞ b, r). */
export type ArxStep = {
  /** Index in (z0, z1, z2, z3) of the word this line produces. */
  target: 0 | 1 | 2 | 3;
  /** Names of the two summands and the XORed word, as on slide 81. */
  a: string;
  b: string;
  x: string;
  r: number;
  sum: Word;
  rotated: Word;
  old: Word;
  result: Word;
};

/** quarterround with its four ARX lines (slides 79–81). */
export function quarterroundSteps(y: readonly Word[]): { z: Word[]; steps: ArxStep[] } {
  const [y0, y1, y2, y3] = y.map(u32);
  const line = (target: ArxStep["target"], a: string, av: Word, b: string, bv: Word, x: string, old: Word, r: number): ArxStep => {
    const sum = add(av, bv);
    const rotated = rol(sum, r);
    return { target, a, b, x, r, sum, rotated, old, result: xor(old, rotated) };
  };
  const s1 = line(1, "y0", y0, "y3", y3, "y1", y1, 7);
  const z1 = s1.result;
  const s2 = line(2, "z1", z1, "y0", y0, "y2", y2, 9);
  const z2 = s2.result;
  const s3 = line(3, "z2", z2, "z1", z1, "y3", y3, 13);
  const z3 = s3.result;
  const s4 = line(0, "z3", z3, "z2", z2, "y0", y0, 18);
  return { z: [s4.result, z1, z2, z3], steps: [s1, s2, s3, s4] };
}

export const quarterround = (y: readonly Word[]): Word[] => quarterroundSteps(y).z;

/** The four index groups of rowround (slide 82), in quarterround input order. */
export const ROW_GROUPS = [
  [0, 1, 2, 3],
  [5, 6, 7, 4],
  [10, 11, 8, 9],
  [15, 12, 13, 14],
] as const;
/** The four index groups of columnround (slide 85). */
export const COLUMN_GROUPS = [
  [0, 4, 8, 12],
  [5, 9, 13, 1],
  [10, 14, 2, 6],
  [15, 3, 7, 11],
] as const;

function applyGroups(x: readonly Word[], groups: readonly (readonly number[])[]): Word[] {
  if (x.length !== 16) throw new Error("16 words expected");
  const out = [...x];
  for (const g of groups) {
    const z = quarterround(g.map((i) => x[i]));
    g.forEach((i, k) => (out[i] = z[k]));
  }
  return out;
}

export const rowround = (y: readonly Word[]): Word[] => applyGroups(y, ROW_GROUPS);
export const columnround = (x: readonly Word[]): Word[] => applyGroups(x, COLUMN_GROUPS);
/** doubleround(x) = rowround(columnround(x)) (slide 86). */
export const doubleround = (x: readonly Word[]): Word[] => rowround(columnround(x));

/** Salsa20Hash on 16 words: x ⊞ doubleround^r(x); r = 10 for Salsa20/20, 6 for /12, 4 for /8. */
export function salsa20HashWords(x: readonly Word[], doublerounds = 10): Word[] {
  let z = [...x];
  for (let i = 0; i < doublerounds; i++) z = doubleround(z);
  return z.map((w, i) => add(w, x[i]));
}

/** Salsa20Hash on 64 bytes (slide 87). */
export function salsa20Hash(bytes: readonly number[], doublerounds = 10): number[] {
  if (bytes.length !== 64) throw new Error("Salsa20Hash takes 64 bytes");
  return bytesFromWords(salsa20HashWords(wordsFromBytes(bytes), doublerounds));
}

const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
/** σ0…σ3 = "expa", "nd 3", "2-by", "te k" (slide 88). */
export const SIGMA = ["expa", "nd 3", "2-by", "te k"].map(ascii);
/** τ0…τ3 = "expa", "nd 1", "6-by", "te k" (slide 89). */
export const TAU = ["expa", "nd 1", "6-by", "te k"].map(ascii);

/** The 64-byte input of Salsa20Hash built by Salsa20Expansion (slides 88–89). */
export function expansionInput(k: readonly number[], n: readonly number[]): number[] {
  if (n.length !== 16) throw new Error("n has 16 bytes");
  if (k.length === 32) {
    const k0 = k.slice(0, 16);
    const k1 = k.slice(16);
    return [...SIGMA[0], ...k0, ...SIGMA[1], ...n, ...SIGMA[2], ...k1, ...SIGMA[3]];
  }
  if (k.length === 16) return [...TAU[0], ...k, ...TAU[1], ...n, ...TAU[2], ...k, ...TAU[3]];
  throw new Error("Salsa20 keys have 16 or 32 bytes");
}

export const salsa20Expansion = (k: readonly number[], n: readonly number[], doublerounds = 10): number[] =>
  salsa20Hash(expansionInput(k, n), doublerounds);

/** Block counter i as 8 little-endian bytes (slide 90). */
export function le64(i: number): number[] {
  if (!Number.isSafeInteger(i) || i < 0) throw new Error("counter must be a non-negative safe integer");
  const out: number[] = [];
  let x = i;
  for (let k = 0; k < 8; k++) {
    out.push(x % 256);
    x = Math.floor(x / 256);
  }
  return out;
}

/** Keystream of `length` bytes: B0 ‖ B1 ‖ …, Bi = Salsa20Expansion_k(v ‖ LE64(i)) (slides 90–94). */
export function salsa20Keystream(k: readonly number[], v: readonly number[], length: number, doublerounds = 10): number[] {
  if (v.length !== 8) throw new Error("the nonce has 8 bytes");
  const blocks = Math.ceil(length / 64);
  const z: number[] = [];
  for (let b = 0; b < blocks; b++) z.push(...salsa20Expansion(k, [...v, ...le64(b)], doublerounds));
  return z.slice(0, length);
}

/** c_r = m_r ⊕ Z_r (slide 91); the same call decrypts. */
export function salsa20Xor(k: readonly number[], v: readonly number[], m: readonly number[], doublerounds = 10): number[] {
  const z = salsa20Keystream(k, v, m.length, doublerounds);
  return m.map((b, i) => b ^ z[i]);
}

/** Lay 16 words out as the 4×4 matrix of slide 83 (rows of 4). */
export const matrix4 = (x: readonly Word[]): Word[][] => [0, 1, 2, 3].map((r) => x.slice(4 * r, 4 * r + 4));

/** ChaCha quarterround (slide 96), for comparison only. */
export function chachaQuarterround([a0, b0, c0, d0]: readonly Word[]): Word[] {
  let a = u32(a0), b = u32(b0), c = u32(c0), d = u32(d0);
  a = add(a, b); d = rol(xor(d, a), 16);
  c = add(c, d); b = rol(xor(b, c), 12);
  a = add(a, b); d = rol(xor(d, a), 8);
  c = add(c, d); b = rol(xor(b, c), 7);
  return [a, b, c, d];
}

export const hexBytes = (b: readonly number[]): string => b.map((x) => x.toString(16).padStart(2, "0")).join("");
export const parseHexBytes = (s: string): number[] => (s.replace(/\s+/g, "").match(/../g) ?? []).map((h) => parseInt(h, 16));
