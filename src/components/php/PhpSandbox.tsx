/**
 * MDX components `<PhpSandbox>` and `<PhpExercise>`: authored as code fences
 * (see src/php/fences.ts and docs/AUTHORING.md), turned into the interactive
 * `Workbench` with everything already highlighted at build time.
 */
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import YAML from "yaml";
import { strings } from "@/i18n";
import { checksSchema } from "@/php/checks";
import type { Fence } from "@/php/fences";
import { Workbench, type SourceFile, type WorkbenchProps } from "./Workbench";

/** A fence with its highlighted code. Inserted by the MDX pipeline, never written by hand. */
export function PhpFile({ children }: Fence & { children: ReactNode }) {
  return <>{children}</>;
}

function split(children: ReactNode) {
  const fences: (Fence & { highlighted: ReactNode })[] = [];
  const text: ReactNode[] = [];
  for (const c of Children.toArray(children)) {
    if (isValidElement(c) && c.type === PhpFile) {
      const { children: highlighted, ...f } = (c as ReactElement<Fence & { children: ReactNode }>).props;
      fences.push({ ...f, highlighted });
    } else text.push(c);
  }
  const files = (role: Fence["role"]): SourceFile[] => fences.filter((f) => f.role === role).map(({ name, lang, source, highlighted }) => ({ name, lang, source, highlighted }));
  const one = (role: Fence["role"]) => fences.find((f) => f.role === role)?.source;
  return { text, files: files("file"), solution: files("solution"), expected: one("output"), tests: one("tests") };
}

type Props = Pick<WorkbenchProps, "page" | "url" | "root" | "view"> & {
  title?: string;
  /** The code is meant to fail (tests then require an error instead of forbidding it). */
  error?: boolean;
  children: ReactNode;
};

export function PhpSandbox({ title, children, ...rest }: Props) {
  const { text, files, expected } = split(children);
  if (files.length === 0) throw new Error("<PhpSandbox> needs at least one ```php file.php fence");
  return (
    <figure data-php-sandbox className="not-prose my-7">
      {title && <figcaption className="mb-2 px-1 font-semibold">{title}</figcaption>}
      {text.length > 0 && <div className="mb-3 px-1 text-[1rem] leading-relaxed [&>*+*]:mt-2">{text}</div>}
      <Workbench files={files} expected={expected} label={title} {...rest} />
    </figure>
  );
}

export function PhpExercise({ title, children, ...rest }: Props) {
  const s = strings("ro").php;
  const { text, files, solution, expected, tests } = split(children);
  if (!tests || files.length === 0) throw new Error("<PhpExercise> needs a ```php file.php fence and a ```yaml tests fence");
  const checks = checksSchema.parse(YAML.parse(tests));
  return (
    <section data-php-exercise className="not-prose my-8">
      <p className="text-caption px-1 font-semibold text-accent">{s.exercise}</p>
      {title && <h3 className="text-headline mt-0.5 px-1">{title}</h3>}
      <div className="php-task mt-2 mb-4 px-1 text-[1.0625rem] leading-relaxed [&>*+*]:mt-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">{text}</div>
      <Workbench files={files} checks={checks} expected={expected} label={title} {...rest} />
      {solution.length > 0 && (
        <details className="mt-3 rounded-[var(--radius-md)] border border-separator">
          <summary className="cursor-pointer px-4 py-3 text-[0.9375rem] font-medium">{s.solution}</summary>
          <div className="php-code border-t border-separator">
            {solution.map((f) => (
              <div key={f.name}>
                {solution.length > 1 && <p className="px-4 pt-3 font-mono text-[0.8125rem] text-fg-muted">{f.name}</p>}
                {f.highlighted}
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
