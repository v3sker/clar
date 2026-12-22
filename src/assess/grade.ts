/**
 * Grading: pure functions for every question type in `src/content/schema.ts`
 * (ARCHITECTURE.md §3.5). No React, no DOM, so they are unit-tested and shared
 * by the quiz page, the Check cards and the practice exam.
 *
 * An *answer* is what the student entered:
 * - single: the chosen option index, or `null` before choosing
 * - multiple: the ticked option indexes (any order)
 * - order: the option indexes in the order the student arranged them
 * - numeric / text: the raw text of the input
 * - code: the verdict of the tests the student ran and the code they ran on
 */
import type { Question, TextFormat } from "@/content/schema";

export type CodeAnswer = { passed: boolean; source: string };
export type Answer = number | number[] | string | CodeAnswer | null;

/** A quiz counts as complete at this score (percent). See ARCHITECTURE.md §5. */
export const QUIZ_PASS_PERCENT = 70;

/* ------------------------------------------------------------ normalizing */

/** Case, whitespace, diacritics (ă â î ș ț, and the cedilla variants ş ţ), dashes. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalize a hex or bit string (`format` on `text` questions): drop all
 * whitespace, a leading `0x`/`0X` for hex, and case. Returns `null` when what
 * remains is not a valid hex / bit string, so it can never be right.
 */
export function normalizeFormatted(s: string, format: TextFormat): string | null {
  let t = s.replace(/\s+/g, "").toLowerCase();
  if (format === "hex") t = t.replace(/^0x/, "");
  const ok = format === "bits" ? /^[01]+$/ : /^[0-9a-f]+$/;
  return ok.test(t) ? t : null;
}

/**
 * Parse what a student typed as a number: accepts a decimal comma, the
 * typographic minus (−) and spaces (also as thousands separators: "1 024").
 * Returns `null` when it is not a number.
 */
export function parseNumber(raw: string): number | null {
  const s = raw
    .replace(/[\s  ]/g, "")
    .replace(/[−‒-―]/g, "-")
    .replace(",", ".");
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** The blank answer a question starts with. `order` starts shuffled (see `initialOrder`). */
export function emptyAnswer(q: Question): Answer {
  switch (q.type) {
    case "single":
    case "code":
      return null;
    case "multiple":
      return [];
    case "order":
      return initialOrder(q);
    default:
      return "";
  }
}

/* ---------------------------------------------------------------- grading */

export function isAnswered(q: Question, a: Answer | undefined): boolean {
  switch (q.type) {
    case "single":
      return typeof a === "number";
    case "multiple":
      return Array.isArray(a) && a.length > 0;
    case "order":
      return Array.isArray(a) && a.length === q.options.length;
    case "numeric":
    case "text":
      return typeof a === "string" && a.trim() !== "";
    case "code":
      return a !== null && typeof a === "object" && "passed" in a;
  }
}

/** Is the answer right? Unanswered is wrong. No partial credit: a question is 1 or 0. */
export function gradeQuestion(q: Question, a: Answer | undefined): boolean {
  if (!isAnswered(q, a)) return false;
  switch (q.type) {
    case "single":
      return a === q.answer;
    case "multiple": {
      const got = new Set(a as number[]);
      return got.size === q.answer.length && q.answer.every((i) => got.has(i));
    }
    case "order": {
      const got = a as number[];
      return got.length === q.answer.length && q.answer.every((v, i) => got[i] === v);
    }
    case "numeric": {
      const n = parseNumber(a as string);
      if (n === null) return false;
      const tol = q.tolerance + 1e-9 * Math.max(1, Math.abs(q.answer));
      return Math.abs(n - q.answer) <= tol;
    }
    case "code":
      return (a as CodeAnswer).passed;
    case "text": {
      const accepted = Array.isArray(q.answer) ? q.answer : [q.answer];
      if (q.format) {
        const format = q.format;
        const got = normalizeFormatted(a as string, format);
        return got !== null && accepted.some((x) => normalizeFormatted(x, format) === got);
      }
      const got = normalizeText(a as string);
      return accepted.some((x) => normalizeText(x) === got);
    }
  }
}

export type QuizScore = {
  correct: number;
  total: number;
  /** 0–100, rounded. This is the number stored in progress (`best`, `last`). */
  percent: number;
  passed: boolean;
  /** Per question id: was it right? */
  results: Record<string, boolean>;
};

export function scoreQuestions(questions: readonly Question[], answers: Record<string, Answer | undefined>): QuizScore {
  const results: Record<string, boolean> = {};
  for (const q of questions) results[q.id] = gradeQuestion(q, answers[q.id]);
  const correct = Object.values(results).filter(Boolean).length;
  const total = questions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  return { correct, total, percent, passed: percent >= QUIZ_PASS_PERCENT, results };
}

/* ------------------------------------------------------------- display */

/** The correct answer as plain text (for feedback). */
export function formatAnswer(q: Question): string {
  const letter = (i: number) => String.fromCharCode(65 + i);
  switch (q.type) {
    case "single":
      return `${letter(q.answer)}. ${q.options[q.answer]}`;
    case "multiple":
      return q.answer.map((i) => `${letter(i)}. ${q.options[i]}`).join("; ");
    case "order":
      return q.answer.map((i) => q.options[i]).join(" → ");
    case "numeric":
      return String(q.answer);
    case "text":
      return Array.isArray(q.answer) ? q.answer[0] : q.answer;
    case "code":
      return q.solution;
  }
}

/* ------------------------------------------------------------ order helper */

/** Deterministic PRNG (mulberry32) so shuffles are reproducible from a seed. */
export function rng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a string hash → 32-bit seed. */
export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Starting arrangement for an `order` question: deterministic, never already solved. */
export function initialOrder(q: Extract<Question, { type: "order" }>): number[] {
  const n = q.options.length;
  const random = rng(hashSeed(q.id));
  let arr = shuffle([...Array(n).keys()], random);
  for (let k = 0; k < 8 && q.answer.every((v, i) => arr[i] === v); k++) arr = shuffle(arr, random);
  if (q.answer.every((v, i) => arr[i] === v)) arr = [...arr.slice(1), arr[0]]; // n ≥ 2, so this differs
  return arr;
}
