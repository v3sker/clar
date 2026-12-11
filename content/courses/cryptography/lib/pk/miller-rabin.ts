/**
 * The Miller–Rabin probabilistic primality test with every intermediate value,
 * for the lesson miller-rabin. Steps follow Algorithm 4.24 of the Handbook of
 * Applied Cryptography (Menezes, van Oorschot, Vanstone), §4.2.3: the course
 * material describes the idea but does not write the test out.
 */
import { gcd, modPow } from "./arith";

/** n − 1 = 2^s · d with d odd, for odd n ≥ 3. */
export function splitOdd(n: bigint): { s: number; d: bigint } {
  if (n < 3n || (n & 1n) === 0n) throw new RangeError("Miller–Rabin needs an odd n ≥ 3");
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  return { s, d };
}

/**
 * Why the chain stopped:
 * - `starts-1`, `starts-minus-1`: x₀ = 1 or x₀ = n − 1, passes;
 * - `reaches-minus-1`: some x_r = n − 1 with r ≥ 1, passes;
 * - `root-of-1`: x_r = 1 but x_{r−1} ≠ ±1, composite (and a factor is found);
 * - `never-minus-1`: x_{s−1} reached without n − 1, composite.
 */
export type Outcome = "starts-1" | "starts-minus-1" | "reaches-minus-1" | "root-of-1" | "never-minus-1";

export type MillerRabinTrace = {
  n: bigint;
  a: bigint;
  s: number;
  d: bigint;
  /** x₀ = a^d mod n, x_r = x_{r−1}² mod n, up to the value that decides. */
  chain: bigint[];
  outcome: Outcome;
  /** True: "probably prime" for this base. False: composite for certain. */
  passes: boolean;
  /** gcd(x_{r−1} − 1, n), only for `root-of-1`. */
  factor?: bigint;
};

/** One round of the test: is a a witness that the odd n is composite? */
export function millerRabinTrace(n: bigint, a: bigint): MillerRabinTrace {
  const { s, d } = splitOdd(n);
  if (a < 1n || a > n - 1n) throw new RangeError("the base must be in [1, n − 1]");
  const chain = [modPow(a, d, n)];
  const done = (outcome: Outcome, factor?: bigint): MillerRabinTrace => ({
    n,
    a,
    s,
    d,
    chain,
    outcome,
    passes: outcome === "starts-1" || outcome === "starts-minus-1" || outcome === "reaches-minus-1",
    ...(factor === undefined ? {} : { factor }),
  });
  if (chain[0] === 1n) return done("starts-1");
  if (chain[0] === n - 1n) return done("starts-minus-1");
  for (let r = 1; r < s; r++) {
    const prev = chain[r - 1];
    const x = (prev * prev) % n;
    chain.push(x);
    if (x === n - 1n) return done("reaches-minus-1");
    if (x === 1n) return done("root-of-1", gcd(prev - 1n, n));
  }
  return done("never-minus-1");
}

export const passesMillerRabin = (n: bigint, a: bigint): boolean => millerRabinTrace(n, a).passes;

/** Every base in [1, n − 1] for which the odd n passes (small n only). */
export function passingBases(n: bigint): bigint[] {
  const out: bigint[] = [];
  for (let a = 1n; a < n; a++) if (passesMillerRabin(n, a)) out.push(a);
  return out;
}

/** The primes up to `limit` (sieve of Eratosthenes). */
export function primesUpTo(limit: number): number[] {
  const composite = new Uint8Array(limit + 1);
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (composite[i]) continue;
    out.push(i);
    for (let j = i * i; j <= limit; j += i) composite[j] = 1;
  }
  return out;
}

/** Average number of random integers near 2^bits per prime: ln(2^bits). */
export const primeGap = (bits: number): number => bits * Math.LN2;

export type Candidate = { n: bigint; smallFactor?: bigint; trace?: MillerRabinTrace };

/**
 * The search of Materialul teoretic - Tema N5 (ro), p. 95: from m (or m + 1
 * when m is even) in steps of 2, trial division by small primes, then
 * Miller–Rabin for each of `bases`, until a number passes everything.
 */
export function searchPrime(m: bigint, bases: readonly bigint[], bound = 256): Candidate[] {
  const small = primesUpTo(bound).map(BigInt);
  const out: Candidate[] = [];
  for (let n = m | 1n; ; n += 2n) {
    const smallFactor = small.find((p) => n % p === 0n && n !== p);
    if (smallFactor !== undefined) {
      out.push({ n, smallFactor });
      continue;
    }
    const traces = bases.map((a) => millerRabinTrace(n, a));
    const failed = traces.find((t) => !t.passes);
    out.push({ n, trace: failed ?? traces[0] });
    if (!failed) return out;
  }
}
