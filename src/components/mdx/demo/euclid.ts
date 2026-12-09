/**
 * Showcase-only instrument data: the Euclidean algorithm as stepper steps.
 * Shows the intended pattern: a pure function computes the steps, a component
 * passes them to <Stepper>. Courses keep such functions in their own `lib/`.
 */
export type EuclidStep = { a: number; b: number; q: number; r: number };

export function euclid(a: number, b: number): { steps: EuclidStep[]; gcd: number } {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) throw new RangeError("euclid needs positive integers");
  const steps: EuclidStep[] = [];
  let x = a;
  let y = b;
  while (y !== 0) {
    const q = Math.floor(x / y);
    const r = x - q * y;
    steps.push({ a: x, b: y, q, r });
    x = y;
    y = r;
  }
  return { steps, gcd: x };
}
