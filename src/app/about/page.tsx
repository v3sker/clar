import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconArrowRight, IconArrowUpRight } from "@/components/ui/icons";
import { MaterialsToLessons } from "@/components/ui/illustrations";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { pageMetadata } from "@/og/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Despre",
  description: "De ce există Clar, cine scrie cursurile, cum îi credităm pe profesori și unde se păstrează progresul tău.",
  path: "/about/",
});

const REPO = "https://github.com/v3sker/clar";

const STAGES = ["Materialele cursului", "Lecții ghidate", "Progresul, în browserul tău"];

export default function About() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-12 pb-24 sm:px-6 sm:pt-16">
        <header className="max-w-[40rem]">
          <h1 className="text-display">Despre Clar</h1>
          <p className="mt-5 text-[1.125rem] leading-relaxed text-fg-muted">
            Clar este o platformă deschisă de cursuri, făcută de studenți pentru studenți. Luăm cursuri universitare care stau de obicei în zeci de
            PDF-uri dense și le refacem în lecții pe care le poți parcurge singur, pas cu pas.
          </p>
        </header>

        <figure className="mt-10 rounded-[var(--radius-lg)] border border-separator bg-bg-sunken px-4 pt-6 pb-5 sm:px-8 sm:pt-8">
          <MaterialsToLessons className="mx-auto block w-full max-w-[48rem]" />
          <figcaption className="mx-auto mt-4 grid max-w-[48rem] grid-cols-3 gap-3 text-center">
            {STAGES.map((t) => (
              <span key={t} className="text-caption text-fg-muted">
                {t}
              </span>
            ))}
          </figcaption>
        </figure>

        <div className="mt-12 divide-y divide-separator border-y border-separator">
          <Section title="De ce">
            <p>
              Prezentările de la curs sunt scrise pentru cine a fost la prelegere. Citite singur, cu o seară înainte de examen, sar peste pași și lasă
              exemplele pe dinafară.
            </p>
            <p>
              Pe Clar, o lecție începe cu un exemplu, un desen sau o poveste și abia apoi dă regula. Algoritmii se parcurg pas cu pas în instrumente
              interactive. Fiecare lecție se încheie cu câteva întrebări de verificare, iar unele cursuri au și un examen de probă.
            </p>
          </Section>
          <Section title="Cine le scrie">
            <p>
              Studenții. Începem cu cursuri de pe Moodle-ul Universității de Stat din Moldova, rescrise de studenți care le-au urmat, și găzduim și
              cursuri scrise de la zero. Orice schimbare se propune printr-un pull request și se verifică înainte să apară pe site.
            </p>
          </Section>
          <Section title="Profesorii">
            <p>
              Un curs rămâne al profesorului care l-a predat. Numele profesorului apare pe cardul cursului, pe pagina cursului și în fiecare lecție,
              cu un link spre materialele originale de pe Moodle. Studenții care l-au adaptat sunt trecuți alături.
            </p>
            <p>
              Faptele și cifrele vin din materialele profesorului. Când un slide are o greșeală, o corectăm la vedere, într-o notă „Corectură față de
              prezentare”, cu valoarea corectă calculată și verificată prin teste.
            </p>
          </Section>
          <Section title="Progresul tău">
            <p>
              Nu ai nevoie de cont. Ce ai parcurs se salvează doar în browserul tău, pe acest dispozitiv. Din meniul de setări din bara de sus poți
              exporta progresul într-un fișier și îl poți importa pe alt dispozitiv.
            </p>
          </Section>
        </div>

        <section aria-labelledby="contribuie" className="mt-12 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)] sm:p-8">
          <h2 id="contribuie" className="text-headline">
            Contribuie
          </h2>
          <p className="mt-2 max-w-[38rem] text-fg-muted">
            Cursurile sunt fișiere MDX și YAML într-un depozit pe GitHub. Poți semnala o greșeală, propune o corectură sau un curs nou; fiecare lecție
            are și un link „Editează pe GitHub”.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={REPO}
              target="_blank"
              rel="noreferrer"
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-fg transition-opacity duration-150 hover:opacity-90"
            >
              Depozitul pe GitHub
              <IconArrowUpRight className="size-4" />
            </a>
            <Link
              href="/ro/"
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
            >
              Vezi cursurile
              <IconArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 py-8 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8">
      <h2 className="text-headline">{title}</h2>
      <div className="max-w-[40rem] space-y-4 text-[1.0625rem] leading-relaxed">{children}</div>
    </section>
  );
}
