import type { ReactNode } from "react";

export const CALLOUT_KINDS = ["def", "note", "warn", "key", "slide-erratum"] as const;
export type CalloutKind = (typeof CALLOUT_KINDS)[number];

const LABELS: Record<CalloutKind, string> = {
  def: "Definiție",
  note: "Notă",
  warn: "Atenție",
  key: "De reținut",
  "slide-erratum": "Corectură față de prezentare",
};

const TONE: Record<CalloutKind, string> = {
  def: "border-accent bg-accent-soft",
  note: "border-note bg-note-soft",
  warn: "border-warn bg-warn-soft",
  key: "border-success bg-success-soft",
  "slide-erratum": "border-danger bg-danger-soft",
};

const LABEL_TONE: Record<CalloutKind, string> = {
  def: "text-accent",
  note: "text-note",
  warn: "text-warn",
  key: "text-success",
  "slide-erratum": "text-danger",
};

/**
 * Highlighted block. `slide-erratum` is mandatory when a lesson corrects a
 * value from the professor's slides (CLAUDE.md): say what the slide shows and
 * what the tested code computes.
 */
export function Callout({ kind = "note", title, children }: { kind?: CalloutKind; title?: string; children: ReactNode }) {
  return (
    <aside
      role="note"
      data-callout={kind}
      className={`not-prose my-6 rounded-[var(--radius-md)] border-l-[3px] px-5 py-4 ${TONE[kind] ?? TONE.note}`}
    >
      <p className={`text-caption mb-1 font-semibold ${LABEL_TONE[kind] ?? LABEL_TONE.note}`}>{title ?? LABELS[kind]}</p>
      <div className="callout-body text-[1rem] leading-relaxed [&>*+*]:mt-3">{children}</div>
    </aside>
  );
}
