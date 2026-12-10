"use client";
/**
 * Lesson page frame (Odin): a course sidebar on the left that stays put while
 * the lesson scrolls, and the lesson area on the right.
 * - lg and up: the sidebar is a sticky full-height column; the toggle collapses
 *   it (remembered per browser).
 * - Below lg: the sidebar is a drawer from the left over a scrim.
 * Exposes `--sidebar-w` so fixed layers (LessonBar) can centre on the lesson area.
 */
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { IconSidebar } from "./icons";

const KEY = "clar:sidebar";
const WIDTH = "18rem";
const MQ = "(min-width: 64rem)";
const EVENT = "clar:sidebar";

function readCollapsed() {
  try {
    return localStorage.getItem(KEY) === "collapsed";
  } catch {
    return false;
  }
}
function subscribeStored(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function subscribeMq(cb: () => void) {
  const mq = window.matchMedia(MQ);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function LessonShell({
  sidebar,
  children,
  labels,
}: {
  sidebar: ReactNode;
  children: ReactNode;
  labels: { show: string; hide: string };
}) {
  const collapsed = useSyncExternalStore(subscribeStored, readCollapsed, () => false);
  const desktop = useSyncExternalStore(subscribeMq, () => window.matchMedia(MQ).matches, () => true);
  const [drawer, setDrawer] = useState(false);
  const [animate, setAnimate] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // A new lesson closes the drawer.
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setDrawer(false);
  }

  // Transitions only after the first paint, so a restored "collapsed" doesn't animate.
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Bring the current item into view inside the sidebar.
  useEffect(() => {
    const box = scrollRef.current;
    const el = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (box && el) {
      const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
  }, [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    asideRef.current?.querySelector<HTMLElement>("a, summary")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggle = useCallback(() => {
    if (window.matchMedia(MQ).matches) {
      try {
        localStorage.setItem(KEY, readCollapsed() ? "open" : "collapsed");
      } catch {}
      window.dispatchEvent(new Event(EVENT));
    } else {
      setDrawer((d) => !d);
    }
  }, []);

  const open = !collapsed;
  const shown = desktop ? open : drawer;
  const label = shown ? labels.hide : labels.show;
  const motion = animate ? "duration-[var(--dur-spring)] ease-[var(--ease-spring)] motion-reduce:duration-0" : "duration-0";

  return (
    <div className="lg:flex" style={{ "--sidebar-w": open ? WIDTH : "0px" } as CSSProperties} data-sidebar={open ? "open" : "collapsed"}>
      {/* Scrim for the mobile drawer. */}
      <div
        aria-hidden
        onClick={() => setDrawer(false)}
        className={`fixed inset-0 z-40 bg-[var(--scrim)] transition-opacity lg:hidden ${motion} ${drawer ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        ref={asideRef}
        id="course-sidebar"
        className={`max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-[min(20rem,88vw)] max-lg:bg-bg-elevated max-lg:shadow-[var(--shadow-lg)] max-lg:transition-[transform,visibility] ${motion} ${
          drawer ? "max-lg:translate-x-0" : "max-lg:invisible max-lg:-translate-x-full"
        } lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:overflow-hidden lg:border-separator lg:transition-[width,visibility] ${
          open ? "lg:w-[var(--sidebar-w)] lg:border-r" : "lg:invisible lg:w-0"
        }`}
      >
        <div ref={scrollRef} className="h-full overflow-y-auto overscroll-contain max-lg:w-full lg:w-[18rem]">
          {sidebar}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="px-4 pt-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={toggle}
            aria-controls="course-sidebar"
            aria-expanded={shown}
            aria-label={label}
            title={label}
            className="pressable -ml-2 grid size-11 place-items-center rounded-[var(--radius-sm)] text-fg-muted hover:bg-bg-sunken hover:text-fg"
          >
            <IconSidebar className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
