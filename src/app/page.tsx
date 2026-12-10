import type { Metadata } from "next";
import { Home } from "@/components/ui/Home";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { DEFAULT_LOCALE } from "@/content/schema";
import { strings } from "@/i18n";
import { pageMetadata } from "@/og/metadata";

export const metadata: Metadata = pageMetadata({ path: "/", description: strings(DEFAULT_LOCALE).siteTagline });

export default function HomePage() {
  return (
    <>
      <SiteHeader locale={DEFAULT_LOCALE} />
      <Home locale={DEFAULT_LOCALE} />
    </>
  );
}
