import type { ReactNode } from "react";

/** Collapsed worked solution. Native <details>: works without JavaScript. */
export function Solution({ title = "Soluție", children }: { title?: string; children: ReactNode }) {
  return (
    <details className="group my-6 rounded-[var(--radius-md)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <summary className="pressable flex cursor-pointer list-none items-center gap-2 px-5 py-3.5 font-medium select-none [&::-webkit-details-marker]:hidden">
        <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 text-fg-muted transition-transform duration-300 ease-[var(--ease-spring)] group-open:rotate-90">
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {title}
      </summary>
      <div className="border-t border-separator px-5 py-4 [&>*+*]:mt-3">{children}</div>
    </details>
  );
}
