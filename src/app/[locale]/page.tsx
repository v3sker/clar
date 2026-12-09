import { Catalog } from "@/components/ui/Catalog";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getContentIndex } from "@/content/loader";

export const dynamicParams = false;

export function generateStaticParams() {
  const locales = new Set(getContentIndex().courses.flatMap((c) => c.meta.locales));
  locales.add("ro");
  return [...locales].map((locale) => ({ locale }));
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
