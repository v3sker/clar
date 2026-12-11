/**
 * Birthday paradox for hash functions (module 6, lesson hash-security-properties).
 * With N = 2^n equally likely digests, q independent tries collide with
 * probability P(q) = 1 − (1 − 1/N)(1 − 2/N)…(1 − (q−1)/N).
 */

/** Number of equally likely outputs of an n-bit hash. Exact for n ≤ 1023 in a double only up to 2^1023; fine for the course. */
export const outputs = (nBits: number): number => 2 ** nBits;

/** Exact P(some two of q uniformly random values among N coincide), via a sum of logs so it stays accurate for huge N. */
export function collisionProbability(q: number, N: number): number {
  if (q <= 1) return 0;
  if (q > N) return 1;
  let s = 0;
  for (let i = 1; i < q; i++) s += Math.log1p(-i / N);
  return -Math.expm1(s);
}

/** The usual estimate 1 − e^(−q(q−1)/(2N)); accurate while q ≪ N, and the only practical form for q ≈ 2^64. */
export const collisionApprox = (q: number, N: number): number => -Math.expm1((-q * (q - 1)) / (2 * N));

/** Smallest q with exact P(q) ≥ p (for small N; counts people in the room for N = 365). */
export function triesForProbability(p: number, N: number): number {
  let q = 1;
  let keep = 1; // running product of (1 − i/N)
  while (1 - keep < p && q <= N) {
    keep *= 1 - q / N;
    q++;
  }
  return q;
}

/** Closed form q ≈ √(2N ln(1/(1−p))) for P(q) = p; for n-bit hashes this is about 2^(n/2) · √(2 ln(1/(1−p))). */
export const triesApprox = (p: number, N: number): number => Math.sqrt(2 * N * Math.log(1 / (1 - p)));

/** Expected tries until the first collision, √(πN/2) ≈ 1,2533 · 2^(n/2). */
export const expectedTries = (N: number): number => Math.sqrt((Math.PI * N) / 2);
