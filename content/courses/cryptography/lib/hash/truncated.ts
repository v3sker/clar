/**
 * Small-scale attacks on SHA-256 cut to its first b bits (module 6, lesson
 * hash-security-properties; the lab's experiment 2 in miniature), plus the two
 * toy hashes of the professor's slide exercises 1 and 2 (S 151–156).
 */
import { sha256 } from "../sha256";

const enc = (s: string) => new TextEncoder().encode(s);

/** First b bits (1 ≤ b ≤ 24) of SHA-256(text), as an integer. */
export function prefixBits(text: string, b: number): number {
  if (!Number.isInteger(b) || b < 1 || b > 24) throw new RangeError("b must be an integer in 1..24");
  const d = sha256(enc(text));
  return ((d[0] << 16) | (d[1] << 8) | d[2]) >>> (24 - b);
}

export type Collision = { a: string; b: string; prefix: number; tries: number };

/** Messages `${label}-0`, `${label}-1`, … until two share the same b-bit prefix. `tries` counts the hashes computed. */
export function findCollision(b: number, label = "m", maxTries = 1 << 22): Collision | null {
  const seen = new Map<number, number>();
  for (let i = 0; i < maxTries; i++) {
    const p = prefixBits(`${label}-${i}`, b);
    const j = seen.get(p);
    if (j !== undefined) return { a: `${label}-${j}`, b: `${label}-${i}`, prefix: p, tries: i + 1 };
    seen.set(p, i);
  }
  return null;
}

export type Preimage = { x: string; tries: number };

/** A message ≠ target whose b-bit prefix equals the target's (second preimage), by trying `${label}-0`, `${label}-1`, … */
export function findSecondPreimage(target: string, b: number, label = "m", maxTries = 1 << 22): Preimage | null {
  const want = prefixBits(target, b);
  for (let i = 0; i < maxTries; i++) {
    const x = `${label}-${i}`;
    if (x !== target && prefixBits(x, b) === want) return { x, tries: i + 1 };
  }
  return null;
}

/** Slide exercise 1: h(x) = x mod 16 on {1, …, 100}. */
export const mod16 = (x: number): number => ((x % 16) + 16) % 16;

/** The values x ≠ y in {1, …, max} with the same digest as x. */
export const sameMod16 = (x: number, max = 100): number[] => Array.from({ length: max }, (_, i) => i + 1).filter((y) => y !== x && mod16(y) === mod16(x));

/** Slide exercise 2: the sum of the ASCII codes mod 256. */
export function asciiSum(s: string): number {
  let t = 0;
  for (const ch of s) t += ch.charCodeAt(0);
  return t % 256;
}

/** All distinct orderings of the characters of s (s up to 6 characters). */
export function arrangements(s: string): string[] {
  if (s.length > 6) throw new RangeError("at most 6 characters");
  const out = new Set<string>();
  const rec = (rest: string, cur: string) => {
    if (!rest) return void out.add(cur);
    for (let i = 0; i < rest.length; i++) rec(rest.slice(0, i) + rest.slice(i + 1), cur + rest[i]);
  };
  rec(s, "");
  return [...out];
}
