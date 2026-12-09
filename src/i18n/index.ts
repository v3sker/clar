/**
 * UI strings. Romanian is complete; other locales fall back to it key by key.
 * Course text never lives here; it lives in content/.
 */
import type { ItemKind, Locale } from "@/content/schema";

const ro = {
  siteTagline: "Cursuri clare, structurate, de la studenți pentru studenți.",
  catalog: "Cursuri",
  about: "Despre",
  sampleBadge: "Curs demonstrativ",
  modules: (n: number) => (n === 1 ? "1 modul" : `${n} module`),
  items: (n: number) => (n === 1 ? "1 lecție" : n < 20 ? `${n} lecții` : `${n} de lecții`),
  moduleLabel: (n: number) => `Modulul ${n}`,
  minutes: (n: number) => `${n} min`,
  progressOf: (done: number, total: number) => `${done} din ${total} finalizate`,
  start: "Începe cursul",
  resume: "Continuă",
  review: "Recapitulează",
  courseComplete: "Curs finalizat",
  inPreparation: "în pregătire",
  editOnGitHub: "Editează pe GitHub",
  redirecting: "Pagina s-a mutat.",
  kind: {
    lesson: "Lecție",
    quiz: "Test",
    problems: "Probleme rezolvate",
    lab: "Laborator",
    individual: "Lucru individual",
  } satisfies Record<ItemKind, string>,
  lessonOverview: "Ce vei învăța",
  onThisPage: "Pe această pagină",
  viewCourse: "Cursul",
  markComplete: "Marchează ca finalizat",
  completed: "Finalizat",
  next: "Următoarea",
  nextLesson: "Lecția următoare",
  previous: "Anterioara",
  backToCourse: "Înapoi la curs",
  draftBanner: "Această lecție este în pregătire și nu se numără în progres.",
  gapBanner: "Subiect din programa cursului pentru care nu există material pe Moodle. Text scris de studenți.",
  fallbackBanner: "Traducerea nu există încă; afișăm versiunea în română.",
  placeholderQuiz: "Testul interactiv vine în curând. Până atunci, iată întrebările.",
  placeholderLab: "Lista de verificare interactivă vine în curând.",
  answer: "Răspuns",
  showAnswer: "Arată răspunsul",
  glossary: "Glosar",
  glossaryEmpty: "Glosarul acestui curs este în pregătire.",
  exam: "Examen de probă",
  examSoon: "Examenul de probă pentru acest curs este în pregătire.",
  settings: "Setări",
  progress: "Progres",
  exportProgress: "Exportă progresul",
  importProgress: "Importă progresul",
  resetProgress: "Șterge progresul",
  resetConfirm: "Ștergi tot progresul salvat în acest browser? Acțiunea nu poate fi anulată.",
  importDone: "Progres importat.",
  importFailed: "Fișierul nu este un export Clar valid.",
  progressHint: "Progresul se salvează doar în acest browser. Exportă-l ca să-l muți pe alt dispozitiv.",
  attributionPorted: (prof: string) => `Curs de ${prof}, publicat pe Moodle USM · adaptat de studenți`,
  attributionOriginal: (authors: string) => `Curs scris de ${authors}`,
  contributors: "Contribuitori",
  sources: "Surse",
  sourceMaterials: "Materiale Moodle",
  notFound: "Pagina nu există.",
  skipToContent: "Sari la conținut",
  /** Lesson body headings required by ARCHITECTURE.md §3.3, in this locale. */
  headings: {
    intro: "Introducere",
    check: "Verifică-te",
    task: "Sarcină",
    resources: "Resurse suplimentare",
  },
};

export type Strings = typeof ro;

const ru: Partial<Strings> = {
  headings: { intro: "Введение", check: "Проверь себя", task: "Задание", resources: "Дополнительные ресурсы" },
};

const all: Record<Locale, Partial<Strings>> = { ro, ru };

export function strings(locale: string): Strings {
  return { ...ro, ...(all[locale as Locale] ?? {}) };
}
