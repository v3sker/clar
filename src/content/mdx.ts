/**
 * MDX pipeline: one set of plugins for both rendering (pages) and analysis
 * (content:check), so what the checker sees is what the reader gets.
 */
import { compile, evaluate, type CompileOptions } from "@mdx-js/mdx";
import rehypeShiki from "@shikijs/rehype";
import type { ShikiTransformer } from "shiki";
import type { Element, Root as HastRoot } from "hast";
import type { Root as MdastRoot } from "mdast";
import type { ComponentType, ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import { parseMarks, rehypePhpFiles } from "@/php/fences";

type PluggableList = NonNullable<CompileOptions["remarkPlugins"]>;

export type TocEntry = { id: string; text: string; depth: 2 | 3 };

export type MdxAnalysis = {
  /** `##` headings in order, as plain text. */
  h2: string[];
  /** Every JSX element name used (`Callout`, `Check`, …). */
  components: string[];
  /** `q` attribute of every `<Check q="…" />`. */
  checks: string[];
  /** Every link URL (markdown links and `href` attributes). */
  links: string[];
};

function textOf(node: unknown): string {
  const n = node as { type?: string; value?: string; children?: unknown[] };
  if (n.type === "text" || n.type === "inlineCode" || n.type === "inlineMath") return n.value ?? "";
  return (n.children ?? []).map(textOf).join("");
}

function hastText(node: unknown): string {
  const n = node as { type?: string; value?: string; children?: unknown[]; properties?: { className?: unknown } };
  if (n.type === "text") return n.value ?? "";
  // KaTeX renders MathML + HTML twice; keep the annotation-free HTML half out of the TOC.
  const cls = n.properties?.className;
  if (Array.isArray(cls) && cls.includes("katex-mathml")) return "";
  return (n.children ?? []).map(hastText).join("");
}

/** remark plugin collecting the facts content:check needs. */
function remarkAnalyze(out: MdxAnalysis) {
  return () => (tree: MdastRoot) => {
    visit(tree, (node) => {
      const n = node as unknown as {
        type: string;
        depth?: number;
        url?: string;
        name?: string | null;
        attributes?: { type: string; name?: string; value?: unknown }[];
      };
      if (n.type === "heading" && n.depth === 2) out.h2.push(textOf(node).trim());
      if (n.type === "link" && n.url) out.links.push(n.url);
      if ((n.type === "mdxJsxFlowElement" || n.type === "mdxJsxTextElement") && n.name) {
        out.components.push(n.name);
        for (const a of n.attributes ?? []) {
          if (a.type !== "mdxJsxAttribute" || typeof a.value !== "string") continue;
          if (n.name === "Check" && a.name === "q") out.checks.push(a.value);
          if (a.name === "href") out.links.push(a.value);
        }
      }
    });
  };
}

/** rehype plugin collecting h2/h3 (after rehype-slug assigned ids) for the TOC. */
function rehypeToc(out: TocEntry[]) {
  return () => (tree: HastRoot) => {
    visit(tree, "element", (el: Element) => {
      if ((el.tagName === "h2" || el.tagName === "h3") && typeof el.properties?.id === "string") {
        out.push({ id: el.properties.id, text: hastText(el).trim(), depth: el.tagName === "h2" ? 2 : 3 });
      }
    });
  };
}

export const SHIKI_THEMES = { light: "github-light", dark: "github-dark" } as const;

/** ```` ```php index.php {2,4-5} ````: the listed lines get a highlight. */
const markLines: ShikiTransformer = {
  name: "clar:mark-lines",
  line(node, line) {
    if (parseMarks(this.options.meta?.__raw ?? "").has(line)) this.addClassToHast(node, "marked");
  },
};

const remarkPlugins: PluggableList = [remarkGfm, remarkMath];

function rehypePlugins(toc?: TocEntry[]): PluggableList {
  return [
    rehypeSlug,
    ...(toc ? [rehypeToc(toc)] : []),
    [rehypeKatex, { strict: "ignore", output: "htmlAndMathml" }],
    rehypePhpFiles, // wraps the fences of PHP sandboxes and named files, before they are highlighted
    [rehypeShiki, { themes: SHIKI_THEMES, defaultColor: false, transformers: [markLines] }],
  ];
}

/** Compile without running: syntax check + facts for content:check. */
export async function analyzeMdx(source: string): Promise<MdxAnalysis> {
  const out: MdxAnalysis = { h2: [], components: [], checks: [], links: [] };
  await compile(source, { remarkPlugins: [...remarkPlugins, remarkAnalyze(out)] });
  return out;
}

export type MdxComponents = Record<string, ComponentType<never> | ((props: never) => ReactNode)>;

/** Compile and run an MDX body into a React element plus its TOC (server only, build time). */
export async function renderMdx(source: string, components: MdxComponents) {
  const toc: TocEntry[] = [];
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins,
    rehypePlugins: rehypePlugins(toc),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { content: Content({ components: components as any }), toc };
}
