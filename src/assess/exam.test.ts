import { describe, expect, it } from "vitest";
import { examSchema } from "@/content/schema";
import { drawExam, examKey, scoreExam, type ExamQuestion } from "./exam";

const mk = (module: string, n: number): ExamQuestion[] =>
  Array.from({ length: n }, (_, i) => ({
    module,
    quizId: `${module}-quiz`,
    question: { id: `${module}-q${i}`, q: "?", tags: ["exam"], type: "single" as const, options: ["a", "b"], answer: 0 },
  }));

const pool = [...mk("a", 6), ...mk("b", 4)];
const config = { pools: [{ module: "a", count: 3 }, { module: "b", count: 2 }] };

describe("drawExam", () => {
  it("draws the configured count per module", () => {
    const drawn = drawExam(config, pool, "s1");
    expect(drawn).toHaveLength(5);
    expect(drawn.filter((d) => d.module === "a")).toHaveLength(3);
    expect(drawn.filter((d) => d.module === "b")).toHaveLength(2);
    expect(new Set(drawn.map(examKey)).size).toBe(5);
  });
  it("is deterministic per seed and differs between seeds", () => {
    const ids = (s: string) => drawExam(config, pool, s).map(examKey);
    expect(ids("s1")).toEqual(ids("s1"));
    const all = new Set(["s1", "s2", "s3", "s4", "s5", "s6"].map((s) => ids(s).join()));
    expect(all.size).toBeGreaterThan(1);
  });
  it("mixes modules rather than grouping them", () => {
    const orders = ["s1", "s2", "s3", "s4", "s5"].map((s) => drawExam(config, pool, s).map((d) => d.module).join(""));
    expect(orders.some((o) => !/^a+b+$/.test(o) && !/^b+a+$/.test(o))).toBe(true);
  });
  it("gives everything available when a pool asks for more", () => {
    expect(drawExam({ pools: [{ module: "b", count: 99 }] }, pool, "x")).toHaveLength(4);
  });
  it("ignores modules without questions", () => {
    expect(drawExam({ pools: [{ module: "zzz", count: 2 }] }, pool, "x")).toEqual([]);
  });
});

describe("scoreExam", () => {
  it("scores per module", () => {
    const drawn = drawExam(config, pool, "s1");
    const answers = Object.fromEntries(drawn.map((d) => [examKey(d), d.module === "a" ? 0 : 1]));
    const s = scoreExam(drawn, answers);
    expect(s).toMatchObject({ score: 3, total: 5, percent: 60 });
    expect(s.byModule).toEqual({ a: [3, 3], b: [0, 2] });
  });
  it("empty exam is 0/0", () => {
    expect(scoreExam([], {})).toMatchObject({ score: 0, total: 0, percent: 0 });
  });
});

describe("examSchema", () => {
  it("accepts a minimal config and defaults passPercent", () => {
    expect(examSchema.parse({ pools: [{ module: "m", count: 2 }] }).passPercent).toBe(50);
    expect(examSchema.parse({ timeLimit: 30, passPercent: 60, pools: [{ module: "m", count: 2 }] }).timeLimit).toBe(30);
  });
  it("rejects bad configs", () => {
    expect(examSchema.safeParse({ pools: [] }).success).toBe(false);
    expect(examSchema.safeParse({ pools: [{ module: "m", count: 0 }] }).success).toBe(false);
    expect(examSchema.safeParse({ pools: [{ module: "Bad Slug", count: 1 }] }).success).toBe(false);
    expect(examSchema.safeParse({ timeLimit: 0, pools: [{ module: "m", count: 1 }] }).success).toBe(false);
    expect(examSchema.safeParse({ pools: [{ module: "m", count: 1 }, { module: "m", count: 1 }] }).success).toBe(false);
    expect(examSchema.safeParse({ pools: [{ module: "m", count: 1 }], extra: 1 }).success).toBe(false);
  });
});
