import type { Metadata } from "next";
import { Catalog } from "@/components/ui/Catalog";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { DEFAULT_LOCALE } from "@/content/schema";
import { strings } from "@/i18n";
import { pageMetadata } from "@/og/metadata";

export const metadata: Metadata = pageMetadata({ path: "/", description: strings(DEFAULT_LOCALE).siteTagline });

export default function Home() {
  return (
    <>
      <SiteHeader locale={DEFAULT_LOCALE} />
      <Catalog locale={DEFAULT_LOCALE} />
    </>
  );
}
