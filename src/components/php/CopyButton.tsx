"use client";
import { useEffect, useState } from "react";
import { IconCheck } from "@/components/ui/icons";
import { strings } from "@/i18n";

const IconCopy = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
    <path d="M10.5 3.2A1.7 1.7 0 0 0 9 2.5H4.5a2 2 0 0 0-2 2V9c0 .65.3 1.2.8 1.6" strokeLinecap="round" />
  </svg>
);

export function CopyButton({ text, locale = "ro" }: { text: string; locale?: string }) {
  const s = strings(locale).php;
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      aria-label={done ? s.copied : s.copy}
      title={done ? s.copied : s.copy}
      onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => undefined)}
      className="pressable grid size-8 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-separator hover:text-fg max-sm:size-11 print:hidden"
    >
      {done ? <IconCheck className="size-4 text-success" strokeWidth={2.2} /> : <IconCopy />}
    </button>
  );
}
