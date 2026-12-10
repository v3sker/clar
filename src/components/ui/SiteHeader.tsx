import Link from "next/link";
import { strings } from "@/i18n";
import { SettingsMenu } from "./SettingsMenu";

/**
 * Top bar. Sticky and translucent by default (content scrolls underneath);
 * `sticky={false}` on lesson pages, where it scrolls away like Odin's and the
 * course sidebar takes over navigation.
 */
export function SiteHeader({ locale = "ro", sticky = true }: { locale?: string; sticky?: boolean }) {
  const s = strings(locale);
  return (
    <header className={`relative z-30 border-b border-separator ${sticky ? "sticky top-0" : "bg-bg"}`}>
      {/* The material sits on its own layer: an element with backdrop-filter clips the
          backdrop of everything inside it, so the settings menu could not blur the page. */}
      {sticky && <div aria-hidden className="material absolute inset-0 -z-10" />}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-md focus:bg-bg-elevated focus:px-3 focus:py-2">
        {s.skipToContent}
      </a>
      <div className={`flex h-14 items-center gap-6 px-4 sm:px-6 ${sticky ? "mx-auto max-w-[76rem]" : "lg:px-8"}`}>
        <Link href="/" className="pressable flex items-center gap-2 text-[1.0625rem] font-semibold tracking-[-0.01em]">
          <Logo />
          Clar
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-[0.9375rem] text-fg-muted">
          <Link href={`/${locale}/`} className="pressable rounded-full px-3 py-1.5 hover:bg-bg-sunken hover:text-fg">
            {s.catalog}
          </Link>
          <Link href="/about/" className="pressable rounded-full px-3 py-1.5 hover:bg-bg-sunken hover:text-fg">
            {s.about}
          </Link>
          <SettingsMenu locale={locale} />
        </nav>
      </div>
    </header>
  );
}

/** A lens: a clear circle with a highlight. */
function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <circle cx="12" cy="12" r="10" fill="var(--accent)" />
      <circle cx="12" cy="12" r="6.25" fill="none" stroke="var(--accent-fg)" strokeWidth="2.25" />
      <path d="M9.2 9.6a3.6 3.6 0 0 1 2.7-1.4" fill="none" stroke="var(--accent-fg)" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
