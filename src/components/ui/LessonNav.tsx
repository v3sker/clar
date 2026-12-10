"use client";
/**
 * Previous / next cards at the end of a lesson (replaces the floating bar).
 * Going forward is what marks a page complete: clicking "next" (or "back to
 * course" on the last page) records the current item as done. Quizzes are the
 * exception: they complete by passing, so `markOnNext` is false for them.
 * Also records the visit for "Continuă" on the course page.
 */
import Link from "next/link";
import { useEffect } from "react";
import { strings } from "@/i18n";
import { getProgressStore } from "@/progress/store";
import { IconArrowLeft, IconArrowRight } from "./icons";

type Target = { href: string; title: string };

export function LessonNav({
  locale,
  course,
  id,
  courseHref,
  prev,
  next,
  markOnNext,
}: {
  locale: string;
  course: string;
  id: string;
  courseHref: string;
  prev?: Target;
  next?: Target;
  markOnNext: boolean;
}) {
  const s = strings(locale);

  useEffect(() => {
    getProgressStore().visit(course, id);
  }, [course, id]);

  const forward = () => {
    if (markOnNext) getProgressStore().markDone(course, id, true);
  };

  return (
    <nav aria-label={s.lessonNavigation} className="mt-14 grid gap-4 border-t border-separator pt-8 sm:grid-cols-2">
      {prev && (
        <Card href={prev.href} caption={s.previousLesson} title={prev.title} dir="prev" />
      )}
      <Card
        href={next ? next.href : courseHref}
        caption={next ? s.nextLesson : s.lastLesson}
        title={next ? next.title : s.backToCourse}
        dir="next"
        onClick={forward}
        className={prev ? "" : "sm:col-start-2"}
      />
    </nav>
  );
}

function Card({
  href,
  caption,
  title,
  dir,
  onClick,
  className = "",
}: {
  href: string;
  caption: string;
  title: string;
  dir: "prev" | "next";
  onClick?: () => void;
  className?: string;
}) {
  const next = dir === "next";
  const Icon = next ? IconArrowRight : IconArrowLeft;
  return (
    <Link
      href={href}
      onClick={onClick}
      rel={dir}
      data-testid={`lesson-${dir}`}
      className={`pressable group flex min-h-24 items-center gap-4 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated px-5 py-5 transition-[border-color,background-color] hover:border-separator-strong ${
        next ? "flex-row-reverse text-right" : ""
      } ${className}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bg-sunken text-fg-muted transition-colors group-hover:text-fg">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-caption block text-fg-muted">{caption}</span>
        <span className="mt-0.5 block text-[1.0625rem] leading-snug font-medium text-fg">{title}</span>
      </span>
    </Link>
  );
}
