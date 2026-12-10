import Link from "next/link";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { strings } from "@/i18n";

export default function NotFound() {
  const s = strings("ro");
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-20 pb-24 sm:px-6">
        <h1 className="text-title">{s.notFound}</h1>
        <Link href="/ro/" className="mt-6 inline-block text-accent">
          {s.catalog}
        </Link>
      </main>
    </>
  );
}
