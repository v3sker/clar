import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui/SiteHeader";

export const metadata: Metadata = { title: "Despre" };

export default function About() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[76rem] px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
        <h1 className="text-title">Despre Clar</h1>
        <div className="prose mt-8">
          <p>
            Clar este o platformă deschisă de cursuri clare și structurate, făcută de studenți pentru studenți. Cursurile universitare care de obicei
            stau în zeci de PDF-uri dense devin lecții ghidate, cu exemple practice, desene, instrumente interactive, teste și examene de probă.
          </p>
          <p>
            Începem cu cursuri de pe Moodle-ul Universității de Stat din Moldova. Fiecare curs rămâne al profesorului care l-a scris: numele lui apare
            pe pagina cursului și la finalul fiecărei lecții, alături de studenții care l-au adaptat. Platforma găzduiește și cursuri scrise de la zero.
          </p>
          <h2>Progresul tău</h2>
          <p>
            Nu ai nevoie de cont. Progresul se salvează în browserul tău; din meniul de setări îl poți exporta într-un fișier și îl poți importa pe alt
            dispozitiv.
          </p>
          <h2>Contribuie</h2>
          <p>
            Cursurile sunt fișiere MDX și YAML într-un depozit Git, revizuite prin pull request-uri. Oricine poate propune o corectură sau un curs nou.
          </p>
        </div>
      </main>
    </>
  );
}
