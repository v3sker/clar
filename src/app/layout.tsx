import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { getContentIndex } from "@/content/loader";
import { strings } from "@/i18n";
import { ProgressInit } from "@/progress/ProgressInit";
import { THEME_INIT_SCRIPT } from "@/components/ui/theme";
import { pageMetadata, SITE_URL } from "@/og/metadata";

// Inter for non-Apple platforms, self-hosted at build time. Apple devices match
// -apple-system / BlinkMacSystemFont first (see --font-sans in globals.css), so
// they never use it; preload is off so they never download it either.
const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

// metadataBase makes og:image and og:url absolute (NEXT_PUBLIC_SITE_URL, ARCHITECTURE.md §10).
// The defaults cover pages without their own metadata (404, dev showcase).
export const metadata: Metadata = {
  ...pageMetadata({ path: "/", description: strings("ro").siteTagline }),
  metadataBase: SITE_URL,
  title: { default: "Clar", template: "%s · Clar" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfd" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0d" },
  ],
};

// Pages set `lang` on their own root element when the locale is not Romanian.
export default function RootLayout({ children }: { children: ReactNode }) {
  const { redirects } = getContentIndex();
  return (
    // suppressHydrationWarning: the inline script may set data-theme before React hydrates.
    <html lang="ro" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* Applies the stored theme choice (settings menu) before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ProgressInit redirects={redirects} />
        {children}
      </body>
    </html>
  );
}
