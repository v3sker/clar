"use client";
import { useEffect } from "react";
import { getProgressStore } from "./store";

/** Moves progress of renamed slugs (content/redirects.yaml) once per load. */
export function ProgressInit({ redirects }: { redirects: { from: string; to: string }[] }) {
  useEffect(() => {
    getProgressStore().applyRedirects(redirects);
  }, [redirects]);
  return null;
}
