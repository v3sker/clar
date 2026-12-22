/**
 * Shared MDX vocabulary, available to every course (ARCHITECTURE.md §3.4).
 *
 * Registration:
 * - Shared components: add to `sharedComponents` below and to `names.ts`.
 * - Course-specific components: export them from
 *   `content/courses/<id>/components/index.ts(x)` and register that module in
 *   `src/content/course-components.ts`.
 * - Components that need build-time data (like `Check`, which resolves a quiz
 *   question) are bound per page in `buildMdxComponents`.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { localizeHref } from "@/content/links";
import type { MdxComponents } from "@/content/mdx";
import { CheckCard } from "@/assess/CheckCard";
import { prepareQuestion } from "@/assess/inline";
import type { Question } from "@/content/schema";
import { CodeBlock } from "@/components/php/CodeBlock";
import { PhpExercise, PhpFile, PhpSandbox } from "@/components/php/PhpSandbox";
import { BitGrid } from "./BitGrid";
import { Callout } from "./Callout";
import { Example } from "./Example";
import { Figure } from "./Figure";
import { LetterGrid } from "./LetterGrid";
import { Ct, Eq, Num } from "./Math";
import { Scene } from "./Scene";
import { Solution } from "./Solution";
import { Step, Stepper, Steps } from "./Stepper";

function Table({ children }: { children: ReactNode }) {
  return (
    <div className="my-6 overflow-x-auto">
      <table>{children}</table>
    </div>
  );
}

function Anchor({ href = "", locale = "ro", children, ...rest }: ComponentProps<"a"> & { locale?: string }) {
  if (href.startsWith("/")) {
    return (
      <Link href={localizeHref(href, locale)} {...rest}>
        {children}
      </Link>
    );
  }
  if (href.startsWith("#")) return <a href={href} {...rest}>{children}</a>;
  return (
    <a href={href} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  );
}

export const sharedComponents = {
  Callout,
  Example,
  Solution,
  Figure,
  Stepper,
  Steps,
  Step,
  Scene,
  Ct,
  Num,
  Eq,
  LetterGrid,
  BitGrid,
  PhpSandbox,
  PhpExercise,
  // Inserted by the MDX pipeline around code fences (src/php/fences.ts).
  PhpFile,
  CodeBlock,
  Table,
  table: Table,
  a: Anchor,
};

export function buildMdxComponents(opts: {
  resolveQuestion: (ref: string) => Question | undefined;
  /** Progress key of the course (for Check answers). */
  course: string;
  /** Locale of the page; internal links get this prefix. */
  locale: string;
  courseComponents?: MdxComponents;
}): MdxComponents {
  function Check({ q }: { q: string }) {
    const question = opts.resolveQuestion(q);
    // content:check guarantees the reference exists; this is a dev-time guard.
    if (!question) throw new Error(`<Check q="${q}"> does not match a quiz question`);
    return <CheckCard course={opts.course} quizId={q.split("#")[0]} prepared={prepareQuestion(question)} locale={opts.locale} />;
  }
  const locale = opts.locale;
  function a(props: ComponentProps<"a">) {
    return <Anchor {...props} locale={locale} />;
  }
  return { ...sharedComponents, ...(opts.courseComponents ?? {}), Check, a } as MdxComponents;
}
