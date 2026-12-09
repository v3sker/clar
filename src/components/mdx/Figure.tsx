import type { ReactNode } from "react";

/**
 * Numbered figure with a caption. Wraps an original SVG (or any children).
 * Pass `description` when the picture carries information the caption does
 * not: it becomes the accessible name of the picture.
 */
export function Figure({ caption, description, id, children }: { caption?: ReactNode; description?: string; id?: string; children: ReactNode }) {
  return (
    <figure id={id} data-figure className="figure not-prose my-7 scroll-mt-24">
      <div
        role={description ? "img" : undefined}
        aria-label={description}
        className="flex justify-center overflow-x-auto rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-4 text-fg shadow-[var(--shadow-sm)] sm:p-6 [&_svg]:h-auto [&_svg]:max-w-full"
      >
        {children}
      </div>
      <figcaption className="text-caption mt-2.5 px-1 text-fg-muted">
        <span className="figure-label font-semibold text-fg" />
        {caption}
      </figcaption>
    </figure>
  );
}
