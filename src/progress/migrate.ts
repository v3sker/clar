/**
 * Loading progress is defensive: the document comes from the user's browser
 * (or an imported file) and may be from an older app version, hand-edited or
 * partly corrupt. We keep every entry that is valid and drop the rest, never
 * the whole document.
 */
import { z } from "zod";
import { emptyCourse, emptyDoc, PROGRESS_VERSION, type CourseProgress, type ProgressDoc } from "./types";

const iso = z.string().min(1);

const itemDone = z.object({ done: z.literal(true), at: iso });
const quizRecord = z.object({
  best: z.number().finite(),
  last: z.number().finite(),
  attempts: z.number().int().min(0),
  answered: z.record(z.string(), z.boolean()).catch({}),
});
const examRecord = z.object({
  at: iso,
  score: z.number().finite(),
  total: z.number().finite(),
  byModule: z.record(z.string(), z.tuple([z.number(), z.number()])).catch({}),
});

/** Keep the valid values of a record, drop invalid ones. */
function pickValid<T>(raw: unknown, schema: z.ZodType<T>): Record<string, T> {
  const out: Record<string, T> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const r = schema.safeParse(v);
    if (r.success) out[k] = r.data;
  }
  return out;
}

function courseV1(raw: unknown): CourseProgress {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = emptyCourse();
  out.items = pickValid(c.items, itemDone);
  out.quiz = pickValid(c.quiz, quizRecord);
  out.checklists = pickValid(c.checklists, z.array(z.string()));
  out.exams = Array.isArray(c.exams) ? c.exams.flatMap((e) => (examRecord.safeParse(e).success ? [examRecord.parse(e)] : [])) : [];
  if (typeof c.lastVisited === "string") out.lastVisited = c.lastVisited;
  return out;
}

/**
 * Upgrades from older versions go here, each taking the previous shape to the
 * next: `{ 1: (doc) => v2doc, 2: (doc) => v3doc }`.
 */
const MIGRATIONS: Record<number, (doc: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrate(raw: unknown): ProgressDoc {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyDoc();
  let doc = raw as Record<string, unknown>;
  let v = typeof doc.v === "number" ? doc.v : PROGRESS_VERSION;
  while (v < PROGRESS_VERSION && MIGRATIONS[v]) {
    doc = MIGRATIONS[v](doc);
    v += 1;
  }
  // A newer document (from a newer app) is read as best we can; unknown fields are dropped.
  const out = emptyDoc();
  const courses = doc.courses && typeof doc.courses === "object" ? (doc.courses as Record<string, unknown>) : {};
  for (const [id, c] of Object.entries(courses)) out.courses[id] = courseV1(c);
  return out;
}

/** Slug renames from content/redirects.yaml (`course/module/item`). */
export function applyRedirects(doc: ProgressDoc, redirects: { from: string; to: string }[]): ProgressDoc {
  let changed = false;
  const next: ProgressDoc = structuredClone(doc);
  for (const { from, to } of redirects) {
    const [fc, fm, fi] = from.split("/");
    const [tc, tm, ti] = to.split("/");
    const src = next.courses[fc];
    const fromId = `${fm}/${fi}`;
    const toId = `${tm}/${ti}`;
    if (!src) continue;
    const dst = (next.courses[tc] ??= emptyCourse());
    if (src.items[fromId]) {
      dst.items[toId] ??= src.items[fromId];
      delete src.items[fromId];
      changed = true;
    }
    if (src.checklists[fromId]) {
      dst.checklists[toId] ??= src.checklists[fromId];
      delete src.checklists[fromId];
      changed = true;
    }
    if (src.lastVisited === fromId) {
      if (fc === tc) src.lastVisited = toId;
      else delete src.lastVisited;
      changed = true;
    }
  }
  return changed ? next : doc;
}

/** Merge an imported document into the current one: nothing already done is lost. */
export function mergeProgress(a: ProgressDoc, b: ProgressDoc): ProgressDoc {
  const out: ProgressDoc = structuredClone(a);
  for (const [id, bc] of Object.entries(b.courses)) {
    const ac = (out.courses[id] ??= emptyCourse());
    for (const [k, v] of Object.entries(bc.items)) {
      if (!ac.items[k] || v.at < ac.items[k].at) ac.items[k] = v;
    }
    for (const [k, v] of Object.entries(bc.quiz)) {
      const cur = ac.quiz[k];
      ac.quiz[k] = cur
        ? { best: Math.max(cur.best, v.best), last: v.last, attempts: cur.attempts + v.attempts, answered: { ...cur.answered, ...v.answered } }
        : v;
    }
    for (const [k, v] of Object.entries(bc.checklists)) {
      ac.checklists[k] = [...new Set([...(ac.checklists[k] ?? []), ...v])];
    }
    const seen = new Set(ac.exams.map((e) => e.at));
    ac.exams.push(...bc.exams.filter((e) => !seen.has(e.at)));
    ac.exams.sort((x, y) => x.at.localeCompare(y.at));
    ac.lastVisited ??= bc.lastVisited;
  }
  return out;
}
