"use client";
import Link from "next/link";
import { useEffect } from "react";
import { strings } from "@/i18n";
import { useItemDone } from "@/progress/hooks";
import { getProgressStore } from "@/progress/store";
import { IconArrowLeft, IconArrowRight, IconCheck, IconList } from "./icons";

/**
 * Odin's lesson bottom bar: course link · mark complete · next lesson.
 * A floating translucent layer; content scrolls underneath.
 */
export function LessonBar({
  locale,
  course,
  id,
  courseHref,
  next,
  counted,
}: {
  locale: string;
  course: string;
  id: string;
  courseHref: string;
  next?: { href: string; title: string };
  /** Drafts can't be marked complete (they don't count toward progress). */
  counted: boolean;
}) {
  const s = strings(locale);
  const done = useItemDone(course, id);

  useEffect(() => {
    getProgressStore().visit(course, id);
  }, [course, id]);

  const pill = "pressable inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:left-[var(--sidebar-w,0px)] lg:transition-[left] lg:duration-[var(--dur-spring)] lg:ease-[var(--ease-spring)] motion-reduce:transition-none">
      <nav
        aria-label="Navigare lecție"
        className="material-strong pointer-events-auto mx-auto flex max-w-[44rem] items-center justify-between gap-2 rounded-full border border-[var(--material-edge)] p-1.5 shadow-[var(--shadow-lg)]"
      >
        <Link href={courseHref} aria-label={s.backToCourse} className={`${pill} shrink-0 px-3.5 text-fg-muted hover:bg-bg-sunken hover:text-fg sm:px-4`}>
          <IconArrowLeft className="size-4" />
          <span className="hidden sm:inline">{s.viewCourse}</span>
        </Link>

        {counted && (
          <button
            type="button"
            aria-pressed={done ?? false}
            disabled={done === null}
            data-testid="mark-complete"
            onClick={() => getProgressStore().markDone(course, id, !done)}
            className={`${pill} min-w-0 flex-1 justify-center border sm:flex-none transition-[background-color,border-color,color] duration-300 disabled:opacity-60 ${
              done ? "border-success bg-success-soft text-success" : "border-separator-strong text-fg hover:bg-bg-sunken"
            }`}
          >
            <span
              className={`grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300 ${
                done ? "border-success bg-success text-bg" : "border-current"
              }`}
            >
              <IconCheck
                strokeWidth={2.4}
                className={`size-3 transition-[transform,opacity] duration-[var(--dur-spring)] ease-[var(--ease-spring)] ${done ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
              />
            </span>
            <span className="truncate">
              {done ? s.completed : s.markComplete}
            </span>
          </button>
        )}

        {next ? (
          <Link
            href={next.href}
            title={next.title}
            aria-label={`${s.nextLesson}: ${next.title}`}
            className={`${pill} shrink-0 px-3.5 sm:px-4 ${done ? "bg-accent text-accent-fg hover:opacity-90" : "text-fg-muted hover:bg-bg-sunken hover:text-fg"}`}
          >
            <span className="hidden sm:inline">{s.next}</span>
            <IconArrowRight className="size-4" />
          </Link>
        ) : (
          <Link href={courseHref} className={`${pill} shrink-0 text-fg-muted hover:bg-bg-sunken hover:text-fg`}>
            <span className="hidden sm:inline">{s.backToCourse}</span>
            <IconList className="size-4 sm:hidden" />
          </Link>
        )}
      </nav>
    </div>
  );
}
