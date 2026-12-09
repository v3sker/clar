/**
 * ProgressStore: the only way UI code reads or writes progress (§5).
 * The local implementation persists to localStorage; a sync backend can
 * implement the same interface (or wrap this one) later.
 */
import { applyRedirects, mergeProgress, migrate } from "./migrate";
import {
  emptyCourse,
  emptyDoc,
  PROGRESS_KEY,
  type CourseId,
  type CourseProgress,
  type ExamRecord,
  type ItemId,
  type ProgressDoc,
  type QuestionId,
  type QuizId,
} from "./types";

export interface ProgressStore {
  /** Current document. Referentially stable until the next change. */
  get(): ProgressDoc;
  subscribe(listener: () => void): () => void;
  markDone(course: CourseId, item: ItemId, done?: boolean): void;
  recordQuiz(course: CourseId, quiz: QuizId, result: { score: number; answered: Record<QuestionId, boolean> }): void;
  /** A single answered question outside a quiz attempt (Check cards): updates `answered` only, not best/last/attempts. */
  recordAnswer(course: CourseId, quiz: QuizId, question: QuestionId, correct: boolean): void;
  setChecklist(course: CourseId, item: ItemId, ticked: string[]): void;
  recordExam(course: CourseId, exam: ExamRecord): void;
  visit(course: CourseId, item: ItemId): void;
  /** Merge an exported document into this one. */
  importDoc(raw: unknown): void;
  /** Apply slug renames (content/redirects.yaml). */
  applyRedirects(redirects: { from: string; to: string }[]): void;
  reset(): void;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createLocalProgressStore(opts: {
  storage: StorageLike | null;
  key?: string;
  now?: () => Date;
  /** Subscribe to changes made in other tabs. */
  onExternalChange?: (reload: () => void) => () => void;
}): ProgressStore {
  const key = opts.key ?? PROGRESS_KEY;
  const now = opts.now ?? (() => new Date());
  const listeners = new Set<() => void>();
  let doc = read();

  function read(): ProgressDoc {
    if (!opts.storage) return emptyDoc();
    try {
      const raw = opts.storage.getItem(key);
      return raw ? migrate(JSON.parse(raw)) : emptyDoc();
    } catch {
      return emptyDoc();
    }
  }

  function commit(next: ProgressDoc) {
    if (next === doc) return;
    doc = next;
    try {
      opts.storage?.setItem(key, JSON.stringify(doc));
    } catch {
      // Storage full or blocked (private mode): keep working in memory.
    }
    listeners.forEach((l) => l());
  }

  /** Copy-on-write update of one course. */
  function update(course: CourseId, fn: (c: CourseProgress) => void) {
    const cur = doc.courses[course] ?? emptyCourse();
    const c: CourseProgress = {
      items: { ...cur.items },
      quiz: { ...cur.quiz },
      checklists: { ...cur.checklists },
      exams: [...cur.exams],
      ...(cur.lastVisited ? { lastVisited: cur.lastVisited } : {}),
    };
    fn(c);
    commit({ ...doc, courses: { ...doc.courses, [course]: c } });
  }

  opts.onExternalChange?.(() => {
    doc = read();
    listeners.forEach((l) => l());
  });

  return {
    get: () => doc,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    markDone(course, item, done = true) {
      const isDone = !!doc.courses[course]?.items[item];
      if (isDone === done) return;
      update(course, (c) => {
        if (done) c.items[item] = { done: true, at: now().toISOString() };
        else delete c.items[item];
      });
    },
    recordQuiz(course, quiz, { score, answered }) {
      update(course, (c) => {
        const prev = c.quiz[quiz];
        c.quiz[quiz] = {
          best: Math.max(prev?.best ?? 0, score),
          last: score,
          attempts: (prev?.attempts ?? 0) + 1,
          answered: { ...(prev?.answered ?? {}), ...answered },
        };
      });
    },
    recordAnswer(course, quiz, question, correct) {
      if (doc.courses[course]?.quiz[quiz]?.answered[question] === correct) return;
      update(course, (c) => {
        const prev = c.quiz[quiz];
        c.quiz[quiz] = {
          best: prev?.best ?? 0,
          last: prev?.last ?? 0,
          attempts: prev?.attempts ?? 0,
          answered: { ...(prev?.answered ?? {}), [question]: correct },
        };
      });
    },
    setChecklist(course, item, ticked) {
      update(course, (c) => {
        c.checklists[item] = [...new Set(ticked)];
      });
    },
    recordExam(course, exam) {
      update(course, (c) => {
        c.exams.push(exam);
      });
    },
    visit(course, item) {
      if (doc.courses[course]?.lastVisited === item) return;
      update(course, (c) => {
        c.lastVisited = item;
      });
    },
    importDoc(raw) {
      const incoming = migrate(isExport(raw) ? raw.progress : raw);
      commit(mergeProgress(doc, incoming));
    },
    applyRedirects(redirects) {
      if (redirects.length) commit(applyRedirects(doc, redirects));
    },
    reset() {
      commit(emptyDoc());
    },
  };
}

/* ----------------------------------------------------------- export/import */

export type ProgressExport = { app: "clar"; kind: "progress"; exportedAt: string; progress: ProgressDoc };

export function toExport(doc: ProgressDoc, at = new Date()): ProgressExport {
  return { app: "clar", kind: "progress", exportedAt: at.toISOString(), progress: doc };
}

export function isExport(raw: unknown): raw is ProgressExport {
  return !!raw && typeof raw === "object" && (raw as { app?: unknown }).app === "clar" && "progress" in raw;
}

/** Throws if the text is not a Clar export (or a bare progress document). */
export function parseExport(text: string): unknown {
  const raw = JSON.parse(text);
  const doc = isExport(raw) ? raw.progress : raw;
  if (!doc || typeof doc !== "object" || typeof (doc as { courses?: unknown }).courses !== "object") {
    throw new Error("not a Clar progress export");
  }
  return raw;
}

/* --------------------------------------------------------------- singleton */

let browserStore: ProgressStore | undefined;

/** The app's store. On the server it is an empty in-memory store. */
export function getProgressStore(): ProgressStore {
  if (typeof window === "undefined") return serverStore;
  browserStore ??= createLocalProgressStore({
    storage: safeLocalStorage(),
    onExternalChange(reload) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === PROGRESS_KEY || e.key === null) reload();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  });
  return browserStore;
}

const serverStore = createLocalProgressStore({ storage: null });

function safeLocalStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem(PROGRESS_KEY);
    return s;
  } catch {
    return null;
  }
}
