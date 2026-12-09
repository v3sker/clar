import type { CourseMeta } from "@/content/schema";
import { strings } from "@/i18n";

/** "Curs de Prof. X, publicat pe Moodle USM · adaptat de studenți" (§8). */
export function attributionText(meta: CourseMeta, locale: string): string {
  const s = strings(locale);
  if (meta.attribution === "ported-with-tweaks" && meta.professor) return s.attributionPorted(meta.professor.name);
  return s.attributionOriginal(meta.authors.map((a) => a.name).join(", "));
}

export function Attribution({ meta, locale, className = "" }: { meta: CourseMeta; locale: string; className?: string }) {
  const s = strings(locale);
  const people = meta.contributors;
  return (
    <div className={`text-caption text-fg-muted ${className}`} data-attribution>
      <p>
        {meta.attribution === "ported-with-tweaks" && meta.moodle ? (
          <>
            {attributionText(meta, locale)}
            {" · "}
            <a href={meta.moodle.url} target="_blank" rel="noreferrer" className="underline decoration-separator-strong underline-offset-2 hover:text-fg">
              {s.sourceMaterials}
            </a>
          </>
        ) : (
          attributionText(meta, locale)
        )}
      </p>
      {people.length > 0 && (
        <p className="mt-1">
          {s.contributors}:{" "}
          {people.map((p, i) => (
            <span key={p.name}>
              {i > 0 && ", "}
              {p.github ? (
                <a href={`https://github.com/${p.github}`} target="_blank" rel="noreferrer" className="hover:text-fg">
                  {p.name}
                </a>
              ) : (
                p.name
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
