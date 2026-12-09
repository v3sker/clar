/** Progress document, ARCHITECTURE.md §5. Bump `v` (and add a migration) on any shape change. */
export type CourseId = string;
/** `module/item`: item slugs are unique per module, not per course. */
export type ItemId = string;
export type QuizId = string;
export type QuestionId = string;
export type ModuleId = string;

export type QuizRecord = { best: number; last: number; attempts: number; answered: Record<QuestionId, boolean> };
export type ExamRecord = { at: string; score: number; total: number; byModule: Record<ModuleId, [number, number]> };

export type CourseProgress = {
  items: Record<ItemId, { done: true; at: string }>;
  quiz: Record<QuizId, QuizRecord>;
  checklists: Record<ItemId, string[]>;
  exams: ExamRecord[];
  /** Path of the last item opened, `module/item`. */
  lastVisited?: string;
};

export const PROGRESS_VERSION = 1 as const;

export type ProgressDoc = {
  v: typeof PROGRESS_VERSION;
  courses: Record<CourseId, CourseProgress>;
};

export const PROGRESS_KEY = "clar.progress";

export function emptyDoc(): ProgressDoc {
  return { v: PROGRESS_VERSION, courses: {} };
}

export function emptyCourse(): CourseProgress {
  return { items: {}, quiz: {}, checklists: {}, exams: [] };
}
