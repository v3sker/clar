"use client";
/**
 * Progress indicators. All of them render a neutral skeleton until the store
 * is read after hydration (hooks return null), so static HTML never shows a
 * wrong state.
 */
import Link from "next/link";
import { strings } from "@/i18n";
import { useCompletion, useCourseProgress, useItemDone } from "@/progress/hooks";
import { IconArrowRight, IconCheck } from "./icons";

export function ItemStatus({ course, id, draft = false }: { course: string; id: string; draft?: boolean }) {
  const done = useItemDone(course, id);
  return (
    <span
      data-status={done === null ? "loading" : done ? "done" : "todo"}
      className={`grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300 ${
        done ? "border-success bg-success text-bg" : draft ? "border-dashed border-separator-strong" : "border-separator-strong"
      }`}
      aria-label={done ? strings("ro").completed : undefined}
      role={done ? "img" : undefined}
    >
      <IconCheck
        className={`size-3.5 transition-[transform,opacity] duration-[var(--dur-spring)] ease-[var(--ease-spring)] ${done ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
        strokeWidth={2.2}
      />
    </span>
  );
}

export function ProgressBar({ course, ids, locale, className = "" }: { course: string; ids: string[]; locale: string; className?: string }) {
  const c = useCompletion(course, ids);
  const s = strings(locale);
  const pct = c && c.total ? Math.round((c.done / c.total) * 100) : 0;
  return (
    <div className={className} data-progress={c ? `${c.done}/${c.total}` : "loading"}>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-bg-sunken"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={c ? pct : undefined}
        aria-label={s.progress}
      >
        <div className="h-full rounded-full bg-success transition-[width] duration-700 ease-[var(--ease-spring)]" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-caption mt-2 text-fg-muted tabular-nums">{c ? s.progressOf(c.done, c.total) : " "}</p>
    </div>
  );
}

/** Ring + count + Resume button: the course page's progress card. */
export function CourseProgressCard({
  course,
  locale,
  items,
}: {
  course: string;
  locale: string;
  /** Counted (non-draft) items in reading order. */
  items: { id: string; href: string; title: string }[];
}) {
  const s = strings(locale);
  const p = useCourseProgress(course);
  const done = p ? items.filter((i) => p.items[i.id]).length : 0;
  const total = items.length;
  const frac = total ? done / total : 0;

  let target = items[0];
  let label = s.start;
  if (p) {
    const last = items.find((i) => i.id === p.lastVisited);
    const firstTodo = items.find((i) => !p.items[i.id]);
    if (done === total && total > 0) {
      label = s.review;
    } else if (done > 0 || p.lastVisited) {
      label = s.resume;
      target = last && !p.items[last.id] ? last : (firstTodo ?? items[0]);
    }
  }

  const R = 26;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex items-center gap-5 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)]" data-progress={p ? `${done}/${total}` : "loading"}>
      <svg viewBox="0 0 64 64" className="size-16 shrink-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={R} fill="none" stroke="var(--separator)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          stroke="var(--success)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          className="transition-[stroke-dashoffset] duration-700 ease-[var(--ease-spring)]"
          opacity={frac === 0 ? 0 : 1}
        />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-headline tabular-nums">{p ? (done === total && total > 0 ? s.courseComplete : `${Math.round(frac * 100)}%`) : " "}</p>
        <p className="text-caption text-fg-muted tabular-nums">{p ? s.progressOf(done, total) : " "}</p>
        {target && (
          <Link
            href={target.href}
            className="pressable mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[0.9375rem] font-medium text-accent-fg hover:opacity-90"
          >
            {label}
            <IconArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
