/** Pure logic behind <Ct> (ciphertext / bit strings) and <Num>. */

export type Range = [start: number, end: number]; // inclusive, 0-based

/**
 * Parse a highlight spec such as "0-3, 8, 12-15" into inclusive ranges.
 * Out-of-range and malformed parts are dropped so a typo never crashes a lesson.
 */
export function parseRanges(spec: string | Range[] | undefined, length: number): Range[] {
  if (!spec) return [];
  const raw: Range[] =
    typeof spec === "string"
      ? spec
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p): Range => {
            const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(p);
            return m ? [Number(m[1]), Number(m[2] ?? m[1])] : [NaN, NaN];
          })
      : spec;
  return raw
    .filter(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= a && a < length)
    .map(([a, b]): Range => [a, Math.min(b, length - 1)]);
}

export type CtSegment = { text: string; mark: boolean };

/**
 * Split a string into groups of `group` characters (counted from the start, or
 * from the end with `align: "end"`, the way digits are grouped), each group a
 * list of segments that are either highlighted or plain. Whitespace in the
 * input is ignored, and highlight indices refer to the string without it.
 */
export function segmentCt(
  value: string,
  opts: { group?: number; align?: "start" | "end"; highlight?: string | Range[] } = {},
): CtSegment[][] {
  const chars = [...value.replace(/\s+/g, "")];
  const ranges = parseRanges(opts.highlight, chars.length);
  const marked = (i: number) => ranges.some(([a, b]) => i >= a && i <= b);

  const size = opts.group && opts.group > 0 ? Math.floor(opts.group) : chars.length || 1;
  const groups: number[][] = [];
  if (opts.align === "end") {
    for (let end = chars.length; end > 0; end -= size) groups.unshift(range(Math.max(0, end - size), end));
  } else {
    for (let s = 0; s < chars.length; s += size) groups.push(range(s, Math.min(chars.length, s + size)));
  }

  return groups.map((idxs) => {
    const segs: CtSegment[] = [];
    for (const i of idxs) {
      const mark = marked(i);
      const last = segs[segs.length - 1];
      if (last && last.mark === mark) last.text += chars[i];
      else segs.push({ text: chars[i], mark });
    }
    return segs;
  });
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a }, (_, k) => a + k);
}
