import { describe, expect, it, vi } from "vitest";
import { applyRedirects, mergeProgress, migrate } from "./migrate";
import { createLocalProgressStore, parseExport, toExport } from "./store";
import { PROGRESS_KEY, emptyDoc, type ProgressDoc } from "./types";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}
const fixedNow = () => new Date("2026-12-09T10:00:00.000Z");

describe("ProgressStore (local)", () => {
  it("marks items done, persists, and survives a reload", () => {
    const storage = memoryStorage();
    const a = createLocalProgressStore({ storage, now: fixedNow });
    a.markDone("c", "m/one");
    expect(a.get().courses.c.items["m/one"]).toEqual({ done: true, at: "2026-12-09T10:00:00.000Z" });
    const b = createLocalProgressStore({ storage }); // a fresh page load
    expect(b.get().courses.c.items["m/one"]?.done).toBe(true);
    b.markDone("c", "m/one", false);
    expect(b.get().courses.c.items["m/one"]).toBeUndefined();
    expect(JSON.parse(storage.data.get(PROGRESS_KEY)!).v).toBe(1);
  });

  it("keeps snapshots stable and notifies only on change", () => {
    const store = createLocalProgressStore({ storage: memoryStorage() });
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.get();
    expect(store.get()).toBe(before);
    store.markDone("c", "m/x", false); // no-op
    expect(listener).not.toHaveBeenCalled();
    expect(store.get()).toBe(before);
    store.markDone("c", "m/x");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get()).not.toBe(before);
    expect(before.courses.c).toBeUndefined(); // copy-on-write
  });

  it("records quizzes, checklists, exams and last visited", () => {
    const store = createLocalProgressStore({ storage: memoryStorage() });
    store.recordQuiz("c", "q", { score: 3, answered: { a: true, b: false } });
    store.recordQuiz("c", "q", { score: 2, answered: { b: true } });
    expect(store.get().courses.c.quiz.q).toEqual({ best: 3, last: 2, attempts: 2, answered: { a: true, b: true } });
    store.setChecklist("c", "m/lab", ["x", "x", "y"]);
    expect(store.get().courses.c.checklists["m/lab"]).toEqual(["x", "y"]);
    store.recordExam("c", { at: "t", score: 5, total: 10, byModule: { m: [5, 10] } });
    expect(store.get().courses.c.exams).toHaveLength(1);
    store.visit("c", "m/lab");
    expect(store.get().courses.c.lastVisited).toBe("m/lab");
  });

  it("works without storage and survives corrupt storage", () => {
    expect(createLocalProgressStore({ storage: null }).get()).toEqual(emptyDoc());
    const s = createLocalProgressStore({ storage: memoryStorage({ [PROGRESS_KEY]: "{not json" }) });
    expect(s.get()).toEqual(emptyDoc());
    const throwing = { getItem: () => null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} };
    const t = createLocalProgressStore({ storage: throwing });
    t.markDone("c", "m/a");
    expect(t.get().courses.c.items["m/a"]).toBeDefined();
  });

  it("reloads on external (other tab) changes", () => {
    const storage = memoryStorage();
    let reload = () => {};
    const store = createLocalProgressStore({ storage, onExternalChange: (r) => ((reload = r), () => {}) });
    const other = createLocalProgressStore({ storage });
    other.markDone("c", "m/a");
    expect(store.get().courses.c).toBeUndefined();
    reload();
    expect(store.get().courses.c.items["m/a"]).toBeDefined();
  });

  it("exports and imports (merging, not replacing)", () => {
    const a = createLocalProgressStore({ storage: memoryStorage() });
    a.markDone("c", "m/a");
    const file = JSON.stringify(toExport(a.get(), fixedNow()));
    const b = createLocalProgressStore({ storage: memoryStorage() });
    b.markDone("c", "m/b");
    b.importDoc(parseExport(file));
    expect(Object.keys(b.get().courses.c.items).sort()).toEqual(["m/a", "m/b"]);
    expect(() => parseExport('{"hello":1}')).toThrow();
    expect(() => parseExport("nope")).toThrow();
  });
});

describe("migrate", () => {
  it("drops invalid entries, keeps valid ones", () => {
    const doc = migrate({
      v: 1,
      courses: {
        c: {
          items: { "m/a": { done: true, at: "t" }, "m/b": { done: "yes" } },
          quiz: { q: { best: 1, last: 1, attempts: 1, answered: {} }, bad: 3 },
          checklists: { "m/lab": ["x"], "m/bad": "x" },
          exams: [{ at: "t", score: 1, total: 2, byModule: {} }, { nope: true }],
          lastVisited: "m/a",
        },
      },
    });
    const c = doc.courses.c;
    expect(Object.keys(c.items)).toEqual(["m/a"]);
    expect(Object.keys(c.quiz)).toEqual(["q"]);
    expect(Object.keys(c.checklists)).toEqual(["m/lab"]);
    expect(c.exams).toHaveLength(1);
    expect(c.lastVisited).toBe("m/a");
  });

  it("returns an empty doc for garbage", () => {
    for (const raw of [null, 1, "x", [], { courses: 5 }]) expect(migrate(raw)).toEqual(emptyDoc());
  });
});

describe("applyRedirects", () => {
  it("moves renamed items and keeps the doc when nothing matches", () => {
    const doc: ProgressDoc = {
      v: 1,
      courses: { c: { items: { "m/old": { done: true, at: "t" } }, quiz: {}, checklists: { "m/old": ["x"] }, exams: [], lastVisited: "m/old" } },
    };
    const next = applyRedirects(doc, [{ from: "c/m/old", to: "c/m2/new" }]);
    expect(next.courses.c.items).toEqual({ "m2/new": { done: true, at: "t" } });
    expect(next.courses.c.checklists).toEqual({ "m2/new": ["x"] });
    expect(next.courses.c.lastVisited).toBe("m2/new");
    expect(applyRedirects(next, [{ from: "c/m/old", to: "c/m2/new" }])).toBe(next);
  });
});

describe("mergeProgress", () => {
  it("unions items (earliest completion wins) and keeps best quiz scores", () => {
    const a: ProgressDoc = { v: 1, courses: { c: { items: { "m/a": { done: true, at: "2" } }, quiz: { q: { best: 2, last: 2, attempts: 1, answered: {} } }, checklists: {}, exams: [] } } };
    const b: ProgressDoc = { v: 1, courses: { c: { items: { "m/a": { done: true, at: "1" } }, quiz: { q: { best: 5, last: 5, attempts: 2, answered: { x: true } } }, checklists: {}, exams: [] } } };
    const m = mergeProgress(a, b);
    expect(m.courses.c.items["m/a"].at).toBe("1");
    expect(m.courses.c.quiz.q).toEqual({ best: 5, last: 5, attempts: 3, answered: { x: true } });
  });
});

describe("recordAnswer (Check cards)", () => {
  it("updates answered without touching best/last/attempts", () => {
    const store = createLocalProgressStore({ storage: memoryStorage() });
    store.recordAnswer("c", "q", "a", false);
    expect(store.get().courses.c.quiz.q).toEqual({ best: 0, last: 0, attempts: 0, answered: { a: false } });
    store.recordQuiz("c", "q", { score: 80, answered: { b: true } });
    store.recordAnswer("c", "q", "a", true);
    expect(store.get().courses.c.quiz.q).toEqual({ best: 80, last: 80, attempts: 1, answered: { a: true, b: true } });
  });
  it("does not notify when nothing changed", () => {
    const store = createLocalProgressStore({ storage: memoryStorage() });
    store.recordAnswer("c", "q", "a", true);
    const l = vi.fn();
    store.subscribe(l);
    store.recordAnswer("c", "q", "a", true);
    expect(l).not.toHaveBeenCalled();
  });
});
