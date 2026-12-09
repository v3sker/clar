"use client";
import Link from "next/link";
import { useEffect } from "react";
import { strings } from "@/i18n";

/** Static redirect for a renamed slug: meta refresh + client replace + a visible link. */
export function RedirectPage({ href }: { href: string }) {
  useEffect(() => {
    window.location.replace(href);
  }, [href]);
  return (
    <main className="mx-auto max-w-[76rem] px-6 pt-20">
      <meta httpEquiv="refresh" content={`0; url=${href}`} />
      <link rel="canonical" href={href} />
      <p>
        {strings("ro").redirecting} <Link href={href}>{href}</Link>
      </p>
    </main>
  );
}
