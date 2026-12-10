/**
 * Course-level rows after the last module: practice exam and glossary.
 * Styled like item rows; only rows the course actually has are shown.
 */
import Link from "next/link";
import { strings } from "@/i18n";
import { IconBook, IconClock, IconExam } from "./icons";

export type CourseExtra = { kind: "exam" | "glossary"; href: string; caption: string; minutes?: number };

export function CourseExtras({ locale, rows }: { locale: string; rows: CourseExtra[] }) {
  if (rows.length === 0) return null;
  const s = strings(locale);
  return (
    <ul className="rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-2 shadow-[var(--shadow-sm)] sm:px-3">
      {rows.map((r) => {
        const Icon = r.kind === "exam" ? IconExam : IconBook;
        return (
          <li key={r.kind}>
            <Link
              href={r.href}
              data-extra={r.kind}
              className="pressable flex min-h-11 items-center gap-3.5 rounded-[var(--radius-md)] px-3 py-3 hover:bg-bg-sunken"
            >
              <span className="grid size-[22px] shrink-0 place-items-center text-accent">
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-caption block text-fg-subtle">{r.caption}</span>
                <span className="block leading-snug font-medium">{r.kind === "exam" ? s.exam : s.glossary}</span>
              </span>
              {r.minutes && (
                <span className="text-caption hidden shrink-0 items-center gap-1 text-fg-subtle tabular-nums sm:inline-flex">
                  <IconClock className="size-3.5" />
                  {s.minutes(r.minutes)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
