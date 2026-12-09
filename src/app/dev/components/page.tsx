import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sharedComponents } from "@/components/mdx";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { renderMdx, type MdxComponents } from "@/content/mdx";
import { EuclidDemo } from "./EuclidDemo";

export const metadata: Metadata = {
  title: "Componente MDX",
  robots: { index: false, follow: false },
};

/** Developer showcase of the shared MDX vocabulary. Not linked from the catalog. */
export default async function Showcase() {
  const source = await readFile(path.join(process.cwd(), "src/app/dev/components/showcase.mdx"), "utf8");
  const { content } = await renderMdx(source, { ...sharedComponents, EuclidDemo } as unknown as MdxComponents);
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-12 pb-24 sm:px-6 sm:pt-16">
        <p className="text-caption font-medium text-fg-muted">Dezvoltare · nu apare în catalog</p>
        <h1 className="text-title mt-1">Componentele MDX comune</h1>
        <div className="prose mt-8">{content}</div>
      </main>
    </>
  );
}
