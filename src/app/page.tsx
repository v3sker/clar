import { Catalog } from "@/components/ui/Catalog";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { DEFAULT_LOCALE } from "@/content/schema";

export default function Home() {
  return (
    <>
      <SiteHeader locale={DEFAULT_LOCALE} />
      <Catalog locale={DEFAULT_LOCALE} />
    </>
  );
}
