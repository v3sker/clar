import Link from "next/link";
import { countedItems, getContentIndex, localize } from "@/content/loader";
import { strings } from "@/i18n";
import { attributionText } from "./Attribution";
import { ProgressBar } from "./progress";

export function Catalog({ locale }: { locale: string }) {
  const s = strings(locale);
  const courses = getContentIndex().courses.filter((c) => c.meta.locales.includes(locale as never));
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <h1 className="text-display max-w-[38rem]">{s.siteTagline}</h1>
      <h2 className="text-headline mt-14 mb-5 text-fg-muted">{s.catalog}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => {
          const ids = countedItems(c).map((i) => i.id);
          return (
            <li key={c.slug}>
              <Link
                href={`/${locale}/${c.slug}/`}
                className="pressable flex h-full flex-col rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-6 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)]"
              >
                {c.meta.sample && (
                  <span className="text-caption mb-3 self-start rounded-full bg-note-soft px-2.5 py-0.5 font-medium text-note">{s.sampleBadge}</span>
                )}
                <h3 className="text-headline">{localize(c.meta.title, locale)}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{localize(c.meta.description, locale)}</p>
                <p className="text-caption mt-3 text-fg-subtle">{attributionText(c.meta, locale)}</p>
                <div className="mt-auto pt-6">
                  <p className="text-caption mb-2 text-fg-muted">
                    {s.modules(c.modules.length)} · {s.items(ids.length)}
                  </p>
                  <ProgressBar course={c.slug} ids={ids} locale={locale} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
