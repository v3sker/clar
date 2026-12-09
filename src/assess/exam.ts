/**
 * Practice exam logic (§3.5): draw questions across modules per `exam.yaml`
 * and score them. Pure and deterministic given a seed, so it is unit-tested
 * and an attempt can be reproduced.
 */
import type { ExamConfig, Question } from "@/content/schema";
import { gradeQuestion, hashSeed, rng, shuffle, type Answer } from "./grade";

export type ExamQuestion = { module: string; quizId: string; question: Question };

/**
 * Draw `count` questions per pool from the eligible ones of that module, then
 * mix all modules together. Same seed → same exam. A pool asking for more than
 * exists gets everything available (content:check rejects that case).
 */
export function drawExam(config: Pick<ExamConfig, "pools">, eligible: ExamQuestion[], seed: string): ExamQuestion[] {
  const drawn = config.pools.flatMap((pool) => {
    const own = eligible.filter((e) => e.module === pool.module);
    return shuffle(own, rng(hashSeed(`${seed}|${pool.module}`))).slice(0, pool.count);
  });
  return shuffle(drawn, rng(hashSeed(`${seed}|order`)));
}

export type ExamScore = {
  score: number;
  total: number;
  percent: number;
  /** `[correct, total]` per module, in the order modules first appear. */
  byModule: Record<string, [number, number]>;
  results: Record<string, boolean>;
};

/** Question ids are only unique within a quiz, so results are keyed `quizId#questionId`. */
export const examKey = (e: Pick<ExamQuestion, "quizId" | "question">) => `${e.quizId}#${e.question.id}`;

export function scoreExam(drawn: ExamQuestion[], answers: Record<string, Answer | undefined>): ExamScore {
  const byModule: Record<string, [number, number]> = {};
  const results: Record<string, boolean> = {};
  let score = 0;
  for (const e of drawn) {
    const ok = gradeQuestion(e.question, answers[examKey(e)]);
    results[examKey(e)] = ok;
    const m = (byModule[e.module] ??= [0, 0]);
    m[1] += 1;
    if (ok) {
      m[0] += 1;
      score += 1;
    }
  }
  const total = drawn.length;
  return { score, total, percent: total ? Math.round((score / total) * 100) : 0, byModule, results };
}
