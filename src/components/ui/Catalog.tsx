import Link from "next/link";
import { countedItems, getContentIndex, localize, type CourseEntry } from "@/content/loader";
import { strings } from "@/i18n";
import { attributionText } from "./Attribution";
import { CourseCover } from "./CourseCover";
import { REPO_URL } from "@/site";
import { IconArrowUpRight, IconClock } from "./icons";
import { ProgressBar } from "./progress";

/** Universities known by their Moodle host; the badge names the school a ported course comes from. */
const MOODLE_HOSTS: Record<string, string> = { "elearning.usm.md": "USM" };

/** Context badges for a catalog card, all read from course.yaml: university, Moodle, study year. */
type Badge = { label: string; tone: string };
const TONE = {
  school: "bg-success-soft text-success",
  moodle: "bg-accent-soft text-accent",
  neutral: "bg-bg-sunken text-fg-muted",
};

export function courseBadges(meta: CourseEntry["meta"], locale: string): Badge[] {
  const s = strings(locale);
  const badges: Badge[] = [];
  if (meta.moodle) {
    const school = MOODLE_HOSTS[new URL(meta.moodle.url).hostname];
    if (school) badges.push({ label: school, tone: TONE.school });
    badges.push({ label: "Moodle", tone: TONE.moodle });
  }
  // The sample course's year is a placeholder, not a fact.
  if (meta.year && !meta.sample) badges.push({ label: s.studyYear(meta.year), tone: TONE.neutral });
  return badges;
}

/** Courses shown for a locale: real courses first, the sample course last. */
export function catalogCourses(locale: string) {
  return getContentIndex()
    .courses.filter((c) => c.meta.locales.includes(locale as never))
    .sort((a, b) => Number(a.meta.sample) - Number(b.meta.sample));
}

/** Announced courses for a locale (content/upcoming.yaml): shown after the real courses, not linked. */
export function upcomingCourses(locale: string) {
  return getContentIndex().upcoming.filter((u) => u.locales.includes(locale as never));
}

/** Catalog page (`/<locale>/`): every course with its cover and progress (DESIGN.md §6). */
export function Catalog({ locale }: { locale: string }) {
  const s = strings(locale);
  const courses = catalogCourses(locale);
  const upcoming = upcomingCourses(locale);
  const real = courses.filter((c) => !c.meta.sample);
  const sample = courses.filter((c) => c.meta.sample);
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 pt-12 pb-24 sm:px-6 sm:pt-16">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-separator pb-5">
        <div className="max-w-[40rem]">
          <h1 className="text-title">{s.catalog}</h1>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-fg-muted">{s.catalogLead}</p>
        </div>
        <p className="text-caption text-fg-muted tabular-nums">
          {s.courseCount(courses.length)}
          {upcoming.length > 0 && ` · ${s.upcomingCount(upcoming.length)}`}
        </p>
      </header>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {real.map(card)}
        {upcoming.map((u) => (
          <li key={u.id} data-upcoming={u.id}>
            <article className="flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated">
              <CourseCover course={{ slug: u.id, cover: u.cover }} className="border-b border-separator opacity-60" />
              <div className="flex flex-1 flex-col p-5">
                <p className="text-caption mb-3 inline-flex items-center gap-1 self-start rounded-full bg-bg-sunken px-2.5 py-0.5 font-medium text-fg-muted">
                  <IconClock className="size-3.5" />
                  {s.upcomingBadge}
                </p>
                <h2 className="text-headline text-fg-muted">{localize(u.title, locale)}</h2>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">
                {u.attribution === "original" ? s.upcomingOriginal : s.upcomingPorted} {s.upcomingHelpLead}
              </p>
              <div className="mt-auto pt-3">
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="pressable inline-flex min-h-11 items-center gap-1.5 self-start text-[0.9375rem] font-medium text-accent hover:underline"
                >
                  {s.upcomingHelp}
                  <IconArrowUpRight className="size-4" />
                </a>
              </div>
              </div>
            </article>
          </li>
        ))}
        {sample.map(card)}
      </ul>
    </main>
  );

  function card(c: (typeof courses)[number]) {
    const ids = countedItems(c).map((i) => i.id);
    const badges = courseBadges(c.meta, locale);
    return (
      <li key={c.slug}>
        <Link
          href={`/${locale}/${c.slug}/`}
          className="pressable flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)] transition-shadow duration-200 hover:shadow-[var(--shadow-md)]"
        >
          <CourseCover course={c} className="border-b border-separator" />
          <div className="flex flex-1 flex-col p-5">
            {(c.meta.sample || badges.length > 0) && (
              <ul aria-label={s.courseContext} className="mb-3 flex flex-wrap gap-1.5">
                {c.meta.sample && <li className="text-caption rounded-full bg-note-soft px-2.5 py-0.5 font-medium text-note">{s.sampleBadge}</li>}
                {badges.map((b) => (
                  <li key={b.label} className={`text-caption rounded-full px-2.5 py-0.5 font-medium ${b.tone}`}>
                    {b.label}
                  </li>
                ))}
              </ul>
            )}
            <h2 className="text-headline">{localize(c.meta.title, locale)}</h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg">{localize(c.meta.description, locale)}</p>
            <p className="text-caption mt-3 text-fg-muted">{attributionText(c.meta, locale)}</p>
            <div className="mt-auto pt-5">
              <p className="text-caption mb-2 text-fg-muted tabular-nums">
                {s.modules(c.modules.length)} · {s.items(ids.length)}
              </p>
              <ProgressBar course={c.slug} ids={ids} locale={locale} />
            </div>
          </div>
        </Link>
      </li>
    );
  }
}
