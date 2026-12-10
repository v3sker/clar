/** Fallback cover for a course without `cover`: a 20×10 grid with a few cells marked, seeded by the slug. */
export type CoverCell = { x: number; y: number; on: boolean };

export function coverPattern(slug: string): CoverCell[] {
  // FNV-1a hash of the slug seeds a small xorshift generator: same slug, same pattern.
  let h = 0x811c9dc5;
  for (const ch of slug) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  const next = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h / 2 ** 32;
  };
  const cells: CoverCell[] = [];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 20; x++) cells.push({ x, y, on: next() < 0.12 });
  return cells;
}
