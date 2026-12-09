"use client";
import { useEffect, useState } from "react";
import type { TocEntry } from "@/content/mdx";

/** Right-side "on this page" list; highlights the section being read. */
export function Toc({ entries, title }: { entries: TocEntry[]; title: string }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = entries.map((e) => document.getElementById(e.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const onScroll = () => {
      // The active section is the last heading above 30% of the viewport.
      const line = window.innerHeight * 0.3;
      let current = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive(atBottom ? els[els.length - 1].id : current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [entries]);

  if (!entries.length) return null;
  return (
    <nav aria-label={title} className="text-[0.875rem]">
      <p className="text-caption mb-3 font-semibold text-fg">{title}</p>
      <ul className="space-y-0.5 border-l border-separator">
        {entries.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              aria-current={active === e.id ? "location" : undefined}
              className={`-ml-px block border-l-2 py-1 leading-snug transition-colors duration-200 ${e.depth === 3 ? "pl-6" : "pl-3.5"} ${
                active === e.id ? "border-accent font-medium text-fg" : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              {e.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
