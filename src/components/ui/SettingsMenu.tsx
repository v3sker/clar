"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { strings } from "@/i18n";
import { getProgressStore, parseExport, toExport } from "@/progress/store";
import { IconSliders } from "./icons";
import { readTheme, setTheme, subscribeTheme, type ThemeChoice } from "./theme";

/** Theme choice, then progress export / import / reset (§5): the no-account answer to "I switched laptops". */
export function SettingsMenu({ locale }: { locale: string }) {
  const s = strings(locale);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as ThemeChoice);
  const themes: [ThemeChoice, string][] = [
    ["system", s.themeSystem],
    ["light", s.themeLight],
    ["dark", s.themeDark],
  ];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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

  const item = "pressable w-full rounded-[0.625rem] px-3 py-2 text-left text-[0.9375rem] text-fg hover:bg-bg-sunken";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={s.settings}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setOpen((o) => !o);
          setStatus(null);
        }}
        className="pressable grid size-9 place-items-center rounded-full hover:bg-bg-sunken hover:text-fg"
      >
        <IconSliders className="size-[18px]" />
      </button>
      <div
        role="menu"
        data-open={open}
        className="material absolute top-11 right-0 w-72 origin-top-right rounded-[var(--radius-md)] p-1.5 shadow-[var(--shadow-lg)] transition-[opacity,transform,filter] duration-[var(--dur-spring)] ease-[var(--ease-spring)] data-[open=false]:pointer-events-none data-[open=false]:scale-95 data-[open=false]:opacity-0 data-[open=false]:blur-[2px] motion-reduce:transition-opacity motion-reduce:data-[open=false]:scale-100"
        inert={!open}
      >
        <p id="settings-theme" className="text-caption px-3 pt-2 pb-1 font-semibold text-fg-muted">
          {s.theme}
        </p>
        <div role="group" aria-labelledby="settings-theme" className="mx-1.5 mb-2 grid grid-cols-3 gap-0.5 rounded-[0.625rem] bg-bg-sunken p-0.5">
          {themes.map(([value, label]) => (
            <button
              key={value}
              role="menuitemradio"
              type="button"
              aria-checked={theme === value}
              data-theme-choice={value}
              onClick={() => setTheme(value)}
              className="pressable h-11 rounded-[0.5rem] px-1 text-[0.875rem] font-medium text-fg-muted transition-[background-color,color,box-shadow] duration-200 ease-[var(--ease-out)] hover:text-fg aria-checked:bg-bg-elevated aria-checked:text-fg aria-checked:shadow-[var(--shadow-sm)]"
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-caption px-3 pt-2 pb-1 font-semibold text-fg-muted">{s.progress}</p>
        <button role="menuitem" type="button" className={item} onClick={exportProgress}>
          {s.exportProgress}
        </button>
        <button role="menuitem" type="button" className={item} onClick={() => file.current?.click()}>
          {s.importProgress}
        </button>
        <button
          role="menuitem"
          type="button"
          className={`${item} text-danger`}
          onClick={() => {
            if (window.confirm(s.resetConfirm)) getProgressStore().reset();
          }}
        >
          {s.resetProgress}
        </button>
        <p className="text-caption px-3 pt-2 pb-2 text-fg-muted" aria-live="polite">
          {status ?? s.progressHint}
        </p>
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
    </div>
  );
}
