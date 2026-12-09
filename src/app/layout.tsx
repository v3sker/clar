import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { getContentIndex } from "@/content/loader";
import { strings } from "@/i18n";
import { ProgressInit } from "@/progress/ProgressInit";

export const metadata: Metadata = {
  title: { default: "Clar", template: "%s · Clar" },
  description: strings("ro").siteTagline,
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
    <html lang="ro">
      <body>
        <ProgressInit redirects={redirects} />
        {children}
      </body>
    </html>
  );
}
