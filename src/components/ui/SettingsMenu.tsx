"use client";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { strings } from "@/i18n";
import { getProgressStore, parseExport, toExport } from "@/progress/store";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconExport,
  IconImport,
  IconMonitor,
  IconMoon,
  IconPalette,
  IconProgress,
  IconSliders,
  IconSun,
  IconTrash,
} from "./icons";
import { readTheme, setTheme, subscribeTheme, type ThemeChoice } from "./theme";

type Sub = "theme" | "progress";

/** Below `sm` there is no room for a side flyout: a submenu replaces the menu (drill-in). */
const NARROW = "(max-width: 639.98px)";
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const ITEMS = '[role="menuitem"],[role="menuitemradio"]';

/** Up/Down/Home/End move focus between the items of one panel (WAI-ARIA menu pattern). */
function moveFocus(e: ReactKeyboardEvent<HTMLElement>) {
  const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
  if (!keys.includes(e.key)) return;
  e.preventDefault();
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(ITEMS)];
  if (!items.length) return;
  const i = items.indexOf(document.activeElement as HTMLElement);
  const next =
    e.key === "Home" ? 0
    : e.key === "End" ? items.length - 1
    : e.key === "ArrowDown" ? (i + 1) % items.length
    : (i - 1 + items.length) % items.length;
  items[next].focus();
}

const panel =
  "material absolute w-64 rounded-[var(--radius-md)] p-1.5 shadow-[var(--shadow-lg)] transition-[opacity,transform,filter] duration-[var(--dur-spring)] ease-[var(--ease-spring)] data-[open=false]:pointer-events-none data-[open=false]:opacity-0 motion-reduce:transition-opacity motion-reduce:transform-none";
const row =
  "pressable flex h-11 w-full items-center gap-3 rounded-[0.625rem] px-3 text-left text-[0.9375rem] text-fg outline-offset-[-2px] hover:bg-bg-sunken focus-visible:bg-bg-sunken sm:h-9 pointer-coarse:h-11";
const icon = "size-4 shrink-0 text-fg-muted";

/** Theme choice and progress export / import / reset (§5), each in its own submenu. */
export function SettingsMenu({ locale }: { locale: string }) {
  const s = strings(locale);
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<Sub | null>(null);
  const [subTop, setSubTop] = useState(0);
  // What the submenu panel shows; kept after closing so it can fade out with its content.
  const [shown, setShown] = useState<Sub>("theme");
  const [status, setStatus] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const subPanel = useRef<HTMLDivElement>(null);
  const parents = useRef<Partial<Record<Sub, HTMLButtonElement | null>>>({});
  const file = useRef<HTMLInputElement>(null);
  // Where focus goes after the next render, once `inert` has come off the target panel.
  const focusNext = useRef<"main" | "sub" | Sub | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as ThemeChoice);
  const themes: [ThemeChoice, string, (p: { className?: string }) => ReactNode][] = [
    ["light", s.themeLight, IconSun],
    ["dark", s.themeDark, IconMoon],
    ["system", s.themeSystem, IconMonitor],
  ];

  function closeAll(refocus = false) {
    setOpen(false);
    setSub(null);
    if (refocus) trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) closeAll();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAll(root.current?.contains(document.activeElement));
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keyboard users land on the first item of whatever just opened.
  useEffect(() => {
    const where = focusNext.current;
    focusNext.current = null;
    if (where === "theme" || where === "progress") return parents.current[where]?.focus();
    const el = where === "sub" ? subPanel.current : where === "main" ? main.current : null;
    // Skip the drill-in back row: land on the first real choice.
    el?.querySelector<HTMLElement>('[role="menuitem"]:not([data-back]),[role="menuitemradio"]')?.focus();
  }, [open, sub]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function openSub(id: Sub, focus: boolean) {
    window.clearTimeout(closeTimer.current);
    setSubTop(parents.current[id]?.offsetTop ?? 0);
    setSub(id);
    setShown(id);
    if (id !== sub) setStatus(null);
    if (focus) focusNext.current = "sub";
  }

  function closeSub() {
    focusNext.current = sub;
    setSub(null);
  }

  // Desktop flyouts also open on hover, and wait a beat before closing so the
  // pointer can cross the gap between the menu and the flyout.
  const hoverable = (e: { pointerType: string }) => e.pointerType === "mouse" && !narrow;
  const keepSub = () => window.clearTimeout(closeTimer.current);
  const leaveSub = (e: { pointerType: string }) => {
    if (!hoverable(e)) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setSub(null), 300);
  };

  function exportProgress() {
    const data = JSON.stringify(toExport(getProgressStore().get()), null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `clar-progres-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importProgress(f: File) {
    try {
      getProgressStore().importDoc(parseExport(await f.text()));
      setStatus(s.importDone);
    } catch {
      setStatus(s.importFailed);
    }
  }

  const parentItem = (id: Sub, label: string, Icon: (p: { className?: string }) => ReactNode, detail?: string) => (
    <button
      ref={(el) => {
        parents.current[id] = el;
      }}
      role="menuitem"
      type="button"
      aria-haspopup="menu"
      aria-expanded={sub === id}
      aria-controls="settings-submenu"
      data-submenu={id}
      className={`${row} ${sub === id && !narrow ? "bg-bg-sunken" : ""}`}
      onClick={(e: ReactMouseEvent) => openSub(id, e.detail === 0)}
      onPointerEnter={(e) => hoverable(e) && openSub(id, false)}
      onPointerLeave={leaveSub}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          openSub(id, true);
        }
      }}
    >
      <Icon className={icon} />
      <span className="flex-1">{label}</span>
      {detail && <span className="text-[0.875rem] text-fg-muted">{detail}</span>}
      <IconChevronRight className="size-3.5 shrink-0 text-fg-subtle" />
    </button>
  );

  const subOpen = open && sub !== null;
  const mainState = !open ? "closed" : narrow && subOpen ? "behind" : "open";

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={s.settings}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          if (open) return closeAll();
          setOpen(true);
          setSub(null);
          setStatus(null);
          if (e.detail === 0) focusNext.current = "main";
        }}
        className="pressable grid size-9 place-items-center rounded-full hover:bg-bg-sunken hover:text-fg"
      >
        <IconSliders className="size-[18px]" />
      </button>

      <div
        ref={main}
        role="menu"
        aria-label={s.settings}
        data-open={mainState === "open"}
        data-state={mainState}
        onKeyDown={moveFocus}
        className={`${panel} top-11 right-0 origin-top-right data-[state=behind]:-translate-x-4 data-[state=closed]:scale-95 data-[state=closed]:blur-[2px]`}
        inert={mainState !== "open"}
      >
        {parentItem("theme", s.theme, IconPalette, themes.find(([v]) => v === theme)?.[1])}
        {parentItem("progress", s.savedProgress, IconProgress)}
      </div>

      <div
        ref={subPanel}
        id="settings-submenu"
        role="menu"
        aria-label={shown === "theme" ? s.theme : s.savedProgress}
        data-open={subOpen}
        onKeyDown={(e) => {
          moveFocus(e);
          if (e.key === "Escape" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            // The document-level Escape handler would close the whole menu.
            e.nativeEvent.stopImmediatePropagation();
            closeSub();
          }
        }}
        onPointerEnter={keepSub}
        onPointerLeave={leaveSub}
        style={narrow ? undefined : { top: `calc(2.75rem + ${subTop}px - 0.375rem)` }}
        className={`${panel} ${
          narrow
            ? "top-11 right-0 origin-top-right data-[open=false]:translate-x-4"
            : "right-[calc(16rem+0.5rem)] origin-top-right data-[open=false]:translate-x-1 data-[open=false]:scale-95"
        }`}
        inert={!subOpen}
      >
        {narrow && (
          <button
            type="button"
            role="menuitem"
            data-back
            onClick={closeSub}
            className={`${row} text-fg-muted`}
            aria-label={s.back}
          >
            <IconChevronLeft className="size-4 shrink-0" />
            <span className="flex-1 font-semibold text-fg">{shown === "theme" ? s.theme : s.savedProgress}</span>
          </button>
        )}
        {narrow && <div className="mx-3 my-1 h-px bg-separator" role="separator" />}

        {shown === "theme" &&
          themes.map(([value, label, Icon]) => (
            <button
              key={value}
              role="menuitemradio"
              type="button"
              aria-checked={theme === value}
              data-theme-choice={value}
              onClick={() => setTheme(value)}
              className={row}
            >
              <Icon className={icon} />
              <span className="flex-1">{label}</span>
              {theme === value && <IconCheck className="size-4 shrink-0 text-accent" />}
            </button>
          ))}

        {shown === "progress" && (
          <>
            <button role="menuitem" type="button" className={row} onClick={exportProgress}>
              <IconExport className={icon} />
              {s.exportProgress}
            </button>
            <button role="menuitem" type="button" className={row} onClick={() => file.current?.click()}>
              <IconImport className={icon} />
              {s.importProgress}
            </button>
            <button
              role="menuitem"
              type="button"
              className={`${row} text-danger`}
              onClick={() => {
                if (window.confirm(s.resetConfirm)) getProgressStore().reset();
              }}
            >
              <IconTrash className="size-4 shrink-0" />
              {s.resetProgress}
            </button>
            <div className="mx-3 my-1 h-px bg-separator" role="separator" />
            <p className="text-caption px-3 pt-1 pb-2 text-fg-muted" aria-live="polite">
              {status ?? s.progressHint}
            </p>
          </>
        )}
      </div>

      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importProgress(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
