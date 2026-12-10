/**
 * Odin's lesson sidebar: back to course, course title, progress, then every
 * module as a disclosure with its items (kind icon, title, done state).
 * The module holding the current item starts open; the current item is
 * marked with aria-current. Works without JavaScript (<details>).
 * The top block (back link, title, progress) stays put; only the module list
 * scrolls, in its own container with a hidden scrollbar (`sidebar-scroll`).
 */
import Link from "next/link";
import type { ItemKind } from "@/content/schema";
import { strings } from "@/i18n";
import { IconBook, IconChevronDown, IconChevronLeft, IconExam, IconFlask, IconPencil } from "./icons";
import { ItemStatus, ProgressBar } from "./progress";

export type SidebarModule = {
  slug: string;
  label: string;
  title: string;
  items: { id: string; href: string; title: string; kind: ItemKind; draft: boolean }[];
};

const KIND_ICON = { lesson: IconBook, quiz: IconExam, problems: IconPencil, lab: IconFlask, individual: IconFlask } satisfies Record<ItemKind, unknown>;

export function CourseSidebar({
  locale,
  course,
  title,
  courseHref,
  countedIds,
  modules,
  currentId,
}: {
  locale: string;
  course: string;
  title: string;
  courseHref: string;
  countedIds: string[];
  modules: SidebarModule[];
  currentId: string;
}) {
  const s = strings(locale);
  return (
    <nav aria-label={s.courseContents} className="flex h-full flex-col">
      <div className="shrink-0 px-5 pt-6">
        <Link href={courseHref} className="pressable -ml-1 inline-flex items-center gap-1 rounded-full px-1 py-1 text-[0.9375rem] text-fg-muted hover:text-fg">
          <IconChevronLeft className="size-4" />
          {s.backToCourse}
        </Link>
        <p className="text-headline mt-3">{title}</p>
        <ProgressBar course={course} ids={countedIds} locale={locale} className="mt-3" />
      </div>

      <div data-sidebar-scroll className="sidebar-scroll mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-10">
        <ul className="border-t border-separator">
          {modules.map((m) => {
            const open = m.items.some((i) => i.id === currentId);
            return (
              <li key={m.slug} className="border-b border-separator">
                <details open={open} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] px-2 py-2.5 hover:bg-bg-sunken [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="text-caption block text-fg-subtle">{m.label}</span>
                      <span className="block text-[0.9375rem] leading-snug font-semibold">{m.title}</span>
                    </span>
                    <IconChevronDown className="size-4 shrink-0 text-fg-subtle transition-transform duration-200 ease-[var(--ease-out)] group-open:rotate-180" />
                  </summary>
                  <ul className="pb-2">
                    {m.items.map((i) => {
                      const Icon = KIND_ICON[i.kind];
                      const current = i.id === currentId;
                      return (
                        <li key={i.id}>
                          <Link
                            href={i.href}
                            aria-current={current ? "page" : undefined}
                            data-sidebar-item={i.id}
                            className={`flex min-h-11 items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-[0.9375rem] leading-snug hover:bg-bg-sunken ${
                              current ? "bg-bg-sunken font-semibold text-fg" : i.draft ? "text-fg-subtle" : "text-fg-muted hover:text-fg"
                            }`}
                          >
                            <Icon className="size-4 shrink-0 text-fg-subtle" />
                            <span className="min-w-0 flex-1 truncate" title={i.title}>
                              {i.title}
                            </span>
                            <span className="origin-right scale-[0.82]">
                              <ItemStatus course={course} id={i.id} draft={i.draft} />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
