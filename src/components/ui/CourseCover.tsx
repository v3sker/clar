import type { CourseEntry } from "@/content/loader";
import { coverPattern } from "./cover-pattern";

/**
 * A course's cover drawing (DESIGN.md §6): its own `assets/cover.svg`, inlined
 * so it follows the theme tokens, or a pattern generated from the slug.
 * Always decorative; the card's title carries the meaning.
 */
export function CourseCover({ course, className = "" }: { course: Pick<CourseEntry, "slug" | "cover">; className?: string }) {
  const box = `aspect-[2/1] overflow-hidden bg-bg-sunken text-fg-muted [&>svg]:block [&>svg]:size-full ${className}`;
  if (course.cover) return <div aria-hidden className={box} dangerouslySetInnerHTML={{ __html: course.cover }} />;
  return (
    <div aria-hidden className={box}>
      <svg viewBox="0 0 480 240" focusable="false">
        {coverPattern(course.slug).map((c) => (
          <rect
            key={`${c.x}-${c.y}`}
            x={c.x * 24 + 5}
            y={c.y * 24 + 5}
            width={14}
            height={14}
            rx={3}
            fill={c.on ? "var(--accent)" : "currentColor"}
            opacity={c.on ? 0.85 : 0.1}
          />
        ))}
      </svg>
    </div>
  );
}
