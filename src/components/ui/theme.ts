/**
 * Manual theme choice (light / dark / follow the system). Stored per browser in
 * `localStorage`, never in progress data. "system" leaves `data-theme` unset on
 * <html> so the `prefers-color-scheme` rules in globals.css apply.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "clar:theme";
const CHANGE = "clar:theme-change";

function isForced(v: unknown): v is "light" | "dark" {
  return v === "light" || v === "dark";
}

/**
 * Runs in <head> before first paint (see layout.tsx), so a stored choice never
 * flashes the other theme. Keep it tiny and dependency-free.
 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return isForced(v) ? v : "system";
  } catch {
    return "system";
  }
}

export function setTheme(choice: ThemeChoice) {
  const html = document.documentElement;
  if (isForced(choice)) html.setAttribute("data-theme", choice);
  else html.removeAttribute("data-theme");
  try {
    if (isForced(choice)) localStorage.setItem(THEME_KEY, choice);
    else localStorage.removeItem(THEME_KEY);
  } catch {
    // Storage blocked (private mode, policy): the choice holds for this page only.
  }
  window.dispatchEvent(new Event(CHANGE));
}

/** For useSyncExternalStore: follows this tab's changes and other tabs' (storage event). */
export function subscribeTheme(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return;
    const v = readTheme();
    if (isForced(v)) document.documentElement.setAttribute("data-theme", v);
    else document.documentElement.removeAttribute("data-theme");
    onChange();
  };
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
