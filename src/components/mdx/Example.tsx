import type { ReactNode } from "react";

/**
 * Worked example: a numbered card ("Exemplu 1") that sets a concrete case
 * apart from the rule around it. The number is a CSS counter that restarts in
 * every lesson, so authors never number by hand.
 */
export function Example({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section data-example className="example not-prose my-6 rounded-[var(--radius-md)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="flex items-center gap-2 border-b border-separator px-5 py-2.5">
        <span className="example-badge text-caption rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent" />
        {title && <h4 className="text-[0.975rem] font-semibold tracking-[-0.005em]">{title}</h4>}
      </header>
      <div className="example-body px-5 py-4 text-[1rem] leading-relaxed [&>*+*]:mt-3">{children}</div>
    </section>
  );
}
