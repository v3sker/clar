/**
 * Fiat–Shamir identification (slides "Protocoale de autentificare", 76–87),
 * with small moduli so every number can be checked by hand.
 *
 *   public (n, v), secret s with v = s² mod n and gcd(s, n) = 1
 *   one round: x = r² mod n,  e ∈ {0, 1},  y = r·s^e mod n,  check y² ≡ x·v^e
 */
import { gcd, mod, modInverse } from "../pk/arith";

export type Bit = 0 | 1;
export type Round = { x: bigint; e: Bit; y: bigint };

/** The public value v = s² mod n; s must be invertible modulo n. */
export function publicKey(s: bigint, n: bigint): bigint {
  if (s < 1n || s >= n || gcd(s, n) !== 1n) throw new RangeError("s must be in [1, n−1] with gcd(s, n) = 1");
  return mod(s * s, n);
}

/** First message of an honest prover: x = r² mod n. */
export function commit(r: bigint, n: bigint): bigint {
  if (r < 1n || r >= n || gcd(r, n) !== 1n) throw new RangeError("r must be in [1, n−1] with gcd(r, n) = 1");
  return mod(r * r, n);
}

/** Third message: y = r·s^e mod n. */
export function respond(r: bigint, s: bigint, e: Bit, n: bigint): bigint {
  return mod(e === 1 ? r * s : r, n);
}

/** The verifier's two computations (slide 80): y² and x·v^e, both modulo n. */
export function sides({ x, e, y }: Round, v: bigint, n: bigint): { left: bigint; right: bigint } {
  return { left: mod(y * y, n), right: mod(e === 1 ? x * v : x, n) };
}

/** Verifier: reject if x or y shares a factor with n, else accept iff y² ≡ x·v^e. */
export function accepts(round: Round, v: bigint, n: bigint): boolean {
  if (gcd(round.y, n) !== 1n || gcd(round.x, n) !== 1n) return false;
  const { left, right } = sides(round, v, n);
  return left === right;
}

export function honestRound(s: bigint, r: bigint, e: Bit, n: bigint): Round {
  return { x: commit(r, n), e, y: respond(r, s, e, n) };
}

/**
 * Builds x so that the answer y = z passes for one challenge chosen in advance
 * (slides 84–85): x = z² for e = 0, x = z²·v⁻¹ for e = 1. No s needed.
 */
export function cheatCommit(z: bigint, guess: Bit, v: bigint, n: bigint): bigint {
  if (guess === 0) return mod(z * z, n);
  const inv = modInverse(v, n);
  if (inv === null) throw new RangeError("v is not invertible modulo n");
  return mod(z * z * inv, n);
}

/** A round played by a cheater who bet on `guess` and then received `e`. */
export function cheatRound(z: bigint, guess: Bit, e: Bit, v: bigint, n: bigint): Round {
  return { x: cheatCommit(z, guess, v, n), e, y: mod(z, n) };
}

/**
 * The simulator: a valid transcript from public data only. It picks e and y
 * first and solves for x, the reverse of the order a real prover must follow.
 */
export function simulate(e: Bit, y: bigint, v: bigint, n: bigint): Round {
  return { x: cheatCommit(y, e, v, n), e, y: mod(y, n) };
}

/** Witness extraction: answers to both challenges for one x give a square root of v. */
export function extract(y0: bigint, y1: bigint, n: bigint): bigint {
  const inv = modInverse(y0, n);
  if (inv === null) throw new RangeError("y0 is not invertible modulo n");
  return mod(y1 * inv, n);
}

/** All residues coprime with n, for the exhaustive checks. */
export function units(n: bigint): bigint[] {
  const out: bigint[] = [];
  for (let a = 1n; a < n; a++) if (gcd(a, n) === 1n) out.push(a);
  return out;
}

/** Upper bound on the success of an impostor who can prepare for one challenge per round: 2^−t. */
export function impersonationBound(t: number): number {
  if (!Number.isInteger(t) || t < 0) throw new RangeError("t ≥ 0");
  return 2 ** -t;
}
