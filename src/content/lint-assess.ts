/**
 * Assessment-quality lints (ARCHITECTURE.md §6, PEDAGOGY.md §3; issue #14).
 * Pure functions: they take parsed content and return findings, and
 * validate.ts turns them into warnings. The thresholds are Chief Academic's
 * rules; change them together with PEDAGOGY.md.
 */
import type { Question, Quiz } from "./schema";

/** A quiz should have this many questions (PEDAGOGY §3.1). */
export const QUIZ_MIN_QUESTIONS = 8;
export const QUIZ_MAX_QUESTIONS = 25;
/** Warn when more than this share of a quiz's `single` answers sit at one index… */
export const SAME_INDEX_MAX_SHARE = 0.6;
/** …but only once the quiz has at least this many `single` questions. */
export const SAME_INDEX_MIN_SINGLES = 4;
/** Each module needs at least this many times its exam pool `count` in `exam`-tagged questions (§3.6). */
export const EXAM_POOL_FACTOR = 2;

export type QuizFinding = { questionId?: string; message: string };

/** Lowercase, drop diacritics and punctuation, collapse spaces. */
function normalizeOption(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CATCH_ALL = new RegExp(
  "^(?:" +
    // "toate variantele (de mai sus)", "toate cele de mai sus", "toate răspunsurile enumerate"…
    "toate(?: (?:variantele|raspunsurile|optiunile|cele))?(?: (?:de mai sus|enumerate|date|mentionate|corecte))?" +
    "|" +
    // "niciuna", "nici una", "niciuna dintre variante(le de mai sus)", "niciun răspuns (de mai sus)"…
    "(?:niciuna|nici una|niciun|nici un)(?: (?:varianta|raspuns|raspunsul|dintre (?:variante|variantele|raspunsuri|raspunsurile|optiuni|optiunile|cele)))?(?: (?:de mai sus|enumerate|date|mentionate|corecta|corect))?" +
    ")$",
);

/** True for catch-all options like "toate variantele de mai sus" or "niciuna" (PEDAGOGY §3.3). */
export function isCatchAllOption(option: string): boolean {
  return CATCH_ALL.test(normalizeOption(option));
}

function questionFindings(q: Question): QuizFinding[] {
  const out: QuizFinding[] = [];
  if (!q.explain?.trim()) out.push({ questionId: q.id, message: "no `explain`" });
  if ("options" in q) {
    const seen = new Map<string, number>();
    q.options.forEach((o, i) => {
      const key = o.trim().toLocaleLowerCase("ro");
      const first = seen.get(key);
      if (first !== undefined) out.push({ questionId: q.id, message: `options ${first} and ${i} are the same ("${o.trim()}")` });
      else seen.set(key, i);
      if (isCatchAllOption(o)) {
        out.push({ questionId: q.id, message: `catch-all option "${o.trim()}": write a distractor from a real mistake instead` });
      }
    });
  }
  return out;
}

/** Per-question and per-quiz findings for one quiz. */
export function lintQuiz(quiz: Quiz): QuizFinding[] {
  const out = quiz.questions.flatMap(questionFindings);

  const n = quiz.questions.length;
  if (n < QUIZ_MIN_QUESTIONS || n > QUIZ_MAX_QUESTIONS) {
    out.push({ message: `quiz "${quiz.id}" has ${n} question(s); aim for ${QUIZ_MIN_QUESTIONS}–${QUIZ_MAX_QUESTIONS}` });
  }

  const singles = quiz.questions.filter((q) => q.type === "single");
  if (singles.length >= SAME_INDEX_MIN_SINGLES) {
    const byIndex = new Map<number, string[]>();
    for (const q of singles) byIndex.set(q.answer, [...(byIndex.get(q.answer) ?? []), q.id]);
    for (const [index, ids] of byIndex) {
      if (ids.length / singles.length > SAME_INDEX_MAX_SHARE) {
        out.push({
          message:
            `quiz "${quiz.id}": the correct answer is option ${index} in ${ids.length} of ${singles.length} \`single\` questions ` +
            `(over ${Math.round(SAME_INDEX_MAX_SHARE * 100)}%): ${ids.join(", ")}`,
        });
      }
    }
  }
  return out;
}

/** Warning text when a module has fewer than 2× its pool `count` exam-tagged questions, else undefined. */
export function lintExamPool(module: string, examTagged: number, count: number): string | undefined {
  const need = EXAM_POOL_FACTOR * count;
  if (examTagged >= need) return undefined;
  return `module "${module}" has ${examTagged} question(s) tagged \`exam\`; with a pool of ${count} it should have at least ${need}`;
}

const CEDILLA: Record<string, string> = { "ş": "ș", "ţ": "ț", "Ş": "Ș", "Ţ": "Ț" };

export type CedillaFinding = { line: number; column: number; char: string; fix: string };

/** Cedilla letters ş ţ Ş Ţ (U+015F, U+0163, U+015E, U+0162); Romanian uses the comma-below ș ț Ș Ț. */
export function findCedillas(text: string): CedillaFinding[] {
  const out: CedillaFinding[] = [];
  text.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/[şţŞŢ]/g)) {
      out.push({ line: i + 1, column: m.index + 1, char: m[0], fix: CEDILLA[m[0]] });
    }
  });
  return out;
}

export function codepoint(c: string): string {
  return `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
}
