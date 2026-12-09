"use client";
/** Lab / individual-work checklist: tick items, stored as ids in progress (`checklists`). */
import { IconCheck } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { useCourseProgress } from "@/progress/hooks";
import { getProgressStore } from "@/progress/store";

export function Checklist({ course, itemId, items, locale }: { course: string; itemId: string; items: { id: string; text: string }[]; locale: string }) {
  const s = strings(locale);
  const progress = useCourseProgress(course);
  const ticked = new Set(progress?.checklists[itemId] ?? []);
  const done = items.filter((i) => ticked.has(i.id)).length;
  const pct = Math.round((done / items.length) * 100);

  function toggle(id: string) {
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // Keep ids that no longer exist in the content out of the stored list.
    getProgressStore().setChecklist(course, itemId, items.filter((i) => next.has(i.id)).map((i) => i.id));
  }

  return (
    <div data-checklist-root data-checklist-progress={progress ? `${done}/${items.length}` : "loading"}>
      <div className="flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-sunken"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress ? pct : undefined}
          aria-label={s.checklist}
        >
          <div className="h-full rounded-full bg-success transition-[width] duration-500 ease-[var(--ease-spring)]" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-caption shrink-0 text-fg-muted tabular-nums">{progress ? s.checklistProgress(done, items.length) : " "}</p>
      </div>
      <ul className="mt-4 flex list-none flex-col gap-2 p-0">
        {items.map((c) => {
          const on = ticked.has(c.id);
          return (
            <li key={c.id} data-checklist={c.id}>
              <label
                className={`pressable flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                  on ? "border-success bg-success-soft" : "border-separator bg-bg-elevated hover:bg-bg-sunken"
                }`}
              >
                <input type="checkbox" className="sr-only" checked={on} disabled={!progress} onChange={() => toggle(c.id)} />
                <span
                  aria-hidden
                  className={`mt-[0.2rem] grid size-[1.15rem] shrink-0 place-items-center rounded-[0.35rem] border-[1.5px] transition-colors duration-200 ${
                    on ? "border-success bg-success text-bg" : "border-separator-strong"
                  }`}
                >
                  <IconCheck
                    strokeWidth={2.4}
                    className={`size-3 transition-[transform,opacity] duration-[var(--dur-spring)] ease-[var(--ease-spring)] ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                  />
                </span>
                <span className="min-w-0 flex-1 leading-snug">{c.text}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {progress && done === items.length && <p className="text-caption mt-3 text-success">{s.checklistDone}</p>}
    </div>
  );
}
