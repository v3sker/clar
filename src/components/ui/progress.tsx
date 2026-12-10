"use client";
/**
 * Progress indicators. All of them render a neutral skeleton until the store
 * is read after hydration (hooks return null), so static HTML never shows a
 * wrong state.
 */
import Link from "next/link";
import { strings } from "@/i18n";
import { useCompletion, useCourseProgress, useItemDone } from "@/progress/hooks";
import { IconArrowRight, IconCheck, IconClock } from "./icons";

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

/**
 * The course page's progress card.
 * - 0 items done: course length (modules, lessons, time) and "Începe" → first item.
 * - Something done: ring, percent, count and "Continuă" → next unfinished item.
 * Before hydration (hook returns null) the same box renders with blank text, so
 * the card never changes size. Below `sm` it is one compact row.
 */
export function CourseProgressCard({
  course,
  locale,
  items,
  length,
}: {
  course: string;
  locale: string;
  /** Counted (non-draft) items in reading order. */
  items: { id: string; href: string; title: string }[];
  /** Course length shown before the reader has started. */
  length: { modules: number; lessons: number; minutes: number };
}) {
  const s = strings(locale);
  const p = useCourseProgress(course);
  const done = p ? items.filter((i) => p.items[i.id]).length : 0;
  const total = items.length;
  const frac = total ? done / total : 0;
  const state = !p ? "loading" : done === 0 ? "start" : done === total ? "complete" : "resume";

  let target = items[0];
  let label = s.start;
  if (p && done > 0) {
    if (state === "complete") {
      label = s.review;
    } else {
      label = s.resume;
      const last = items.find((i) => i.id === p.lastVisited);
      target = last && !p.items[last.id] ? last : (items.find((i) => !p.items[i.id]) ?? items[0]);
    }
  }

  // No durations yet (e.g. a course still being ported): lead with the lesson count instead of "0 min".
  const lengthHead = length.minutes > 0 ? s.duration(length.minutes) : s.items(length.lessons);
  const lengthLine = length.minutes > 0 ? `${s.modules(length.modules)} · ${s.items(length.lessons)}` : s.modules(length.modules);
  const headline = state === "loading" ? " " : state === "start" ? lengthHead : state === "complete" ? s.courseComplete : `${Math.round(frac * 100)}%`;
  const caption = state === "loading" ? " " : state === "start" ? lengthLine : s.progressOf(done, total);

  const R = 26;
  const C = 2 * Math.PI * R;
  return (
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-3 shadow-[var(--shadow-sm)] sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-5 sm:p-5"
      data-progress={p ? `${done}/${total}` : "loading"}
      data-state={state}
    >
      <div className="relative size-11 shrink-0 sm:row-span-2 sm:size-16">
        {state === "start" ? (
          <span className="grid size-full place-items-center rounded-full bg-bg-sunken text-fg-muted">
            <IconClock className="size-5 sm:size-7" strokeWidth={1.4} />
          </span>
        ) : (
          <svg viewBox="0 0 64 64" className={`size-full -rotate-90 ${state === "loading" ? "opacity-0" : ""}`} aria-hidden>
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
            />
          </svg>
        )}
      </div>
      <div className="min-w-0 sm:self-end">
        <p className="truncate leading-tight font-semibold tabular-nums sm:text-headline">{headline}</p>
        <p className="text-caption truncate text-fg-muted tabular-nums">{caption}</p>
      </div>
      {target && (
        <Link
          href={target.href}
          className="pressable inline-flex min-h-11 items-center gap-1.5 justify-self-end rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-fg hover:opacity-90 sm:col-start-2 sm:mt-3 sm:justify-self-start sm:self-start"
        >
          {label}
          <IconArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
