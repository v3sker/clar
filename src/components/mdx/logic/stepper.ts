/** Pure logic behind <Stepper>: kept free of React so it is unit-tested. */

export function clampIndex(i: number, count: number): number {
  if (count <= 0) return 0;
  if (!Number.isFinite(i)) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(i)));
}

/** Move one step in a direction, stopping at both ends (no wrap-around). */
export function stepBy(i: number, count: number, dir: 1 | -1): number {
  return clampIndex(i + dir, count);
}

/**
 * One tick of playback. `done` is true when the tick lands on the last step,
 * so the player can stop itself. Pressing play on the last step restarts it.
 */
export function playTick(i: number, count: number): { index: number; done: boolean } {
  const last = count - 1;
  const index = i >= last ? 0 : i + 1;
  return { index, done: index >= last };
}

/** Columns of the step table: explicit list, or every value key in order of first appearance. */
export function columnsOf(steps: { values?: Record<string, unknown> }[], explicit?: string[]): string[] {
  if (explicit && explicit.length > 0) return explicit;
  const seen: string[] = [];
  for (const s of steps) for (const k of Object.keys(s.values ?? {})) if (!seen.includes(k)) seen.push(k);
  return seen;
}
