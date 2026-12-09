"use client";
/**
 * React bindings. Every hook returns `null` during the server render and the
 * hydration pass (getServerSnapshot), then the real value: progress UI shows a
 * neutral skeleton first and never mismatches the static HTML (§5).
 */
import { useSyncExternalStore } from "react";
import { getProgressStore } from "./store";
import type { CourseProgress, ProgressDoc } from "./types";

const subscribe = (cb: () => void) => getProgressStore().subscribe(cb);
const getSnapshot = () => getProgressStore().get();
const getServerSnapshot = () => null;

export function useProgress(): ProgressDoc | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const EMPTY: CourseProgress = { items: {}, quiz: {}, checklists: {}, exams: [] };

export function useCourseProgress(course: string): CourseProgress | null {
  const doc = useProgress();
  if (!doc) return null;
  return doc.courses[course] ?? EMPTY;
}

export function useItemDone(course: string, item: string): boolean | null {
  const c = useCourseProgress(course);
  return c ? !!c.items[item] : null;
}

/** Done / total over the given item ids (drafts must already be excluded). */
export function useCompletion(course: string, itemIds: string[]): { done: number; total: number } | null {
  const c = useCourseProgress(course);
  if (!c) return null;
  return { done: itemIds.filter((id) => c.items[id]).length, total: itemIds.length };
}
