import type { ReactNode } from "react";
import { CopyButton } from "./CopyButton";

/** A highlighted fence with a title bar: ```` ```php index.php ````. Made by the MDX pipeline. */
export function CodeBlock({ name, source, children }: { name: string; source: string; children: ReactNode }) {
  return (
    <figure data-code-block className="php-code not-prose my-6 overflow-hidden rounded-[var(--radius-md)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <figcaption className="flex h-10 items-center justify-between border-b border-separator bg-bg-sunken pr-1.5 pl-4">
        <span className="font-mono text-[0.8125rem] font-medium text-fg-muted">{name}</span>
        <CopyButton text={source} />
      </figcaption>
      {children}
    </figure>
  );
}
