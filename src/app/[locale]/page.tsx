import type { Metadata } from "next";
import { Catalog } from "@/components/ui/Catalog";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getContentIndex } from "@/content/loader";
import { strings } from "@/i18n";
import { pageMetadata } from "@/og/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  const locales = new Set(getContentIndex().courses.flatMap((c) => c.meta.locales));
  locales.add("ro");
  return [...locales].map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ path: `/${locale}/`, locale, description: strings(locale).siteTagline });
}

export default async function LocaleHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <div lang={locale}>
      <SiteHeader locale={locale} />
      <Catalog locale={locale} />
    </div>
  );
}
