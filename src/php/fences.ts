/**
 * Code fences inside `<PhpSandbox>` / `<PhpExercise>`.
 *
 *     ```php index.php          a file of the project
 *     ```text output            expected output (shown before running, tested)
 *     ```php solution:index.php the exercise's solution
 *     ```yaml tests             the exercise's checks (see checks.ts)
 *
 * The rehype plugin wraps every such fence in `<PhpFile>` before Shiki
 * highlights it, so the component gets both the source and the coloured code.
 *
 * Any fence, inside or outside a sandbox, may mark lines: `{2,4-5}`. Outside a
 * sandbox a file name in the meta gives the block a title bar.
 */
import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

export const PHP_BLOCKS = new Set(["PhpSandbox", "PhpExercise"]);

export type FenceRole = "file" | "output" | "solution" | "tests";
export type Fence = { role: FenceRole; name: string; lang: string; source: string };

export function parseFence(lang: string, meta: string, source: string): Fence {
  const m = meta.replace(/\{[\d,\s-]+\}/, "").trim();
  const text = source.replace(/\n$/, "");
  if (m === "output") return { role: "output", name: "output", lang, source: text };
  if (m === "tests") return { role: "tests", name: "tests", lang, source: text };
  if (m.startsWith("solution:")) return { role: "solution", name: m.slice(9), lang, source: text };
  return { role: "file", name: m || "index.php", lang, source: text };
}

/** Line numbers in `{2,4-5}`. */
export function parseMarks(meta: string): Set<number> {
  const out = new Set<number>();
  for (const part of (/\{([\d,\s-]+)\}/.exec(meta)?.[1] ?? "").split(",")) {
    const [a, b = a] = part.split("-").map((n) => parseInt(n, 10));
    for (let i = a; i <= b; i++) out.add(i);
  }
  return out;
}

type Node = { type: string; name?: string; children?: Node[] };

const wrap = (name: string, props: Record<string, string>, child: Node): Node =>
  ({
    type: "mdxJsxFlowElement",
    name,
    attributes: Object.entries(props).map(([key, value]) => ({ type: "mdxJsxAttribute", name: key, value })),
    children: [child],
  }) as Node;

/** Meta string, language and source of a `<pre><code>` node. */
function fenceOf(node: Node) {
  const pre = node as unknown as Element;
  const code = pre.type === "element" && pre.tagName === "pre" ? (pre.children[0] as Element & { data?: { meta?: string } }) : undefined;
  if (code?.type !== "element" || code.tagName !== "code") return;
  const cls = (code.properties?.className as string[] | undefined) ?? [];
  return {
    lang: cls.find((c) => c.startsWith("language-"))?.slice(9) ?? "text",
    meta: code.data?.meta ?? "",
    source: code.children.map((c) => ("value" in c ? c.value : "")).join(""),
  };
}

export function rehypePhpFiles() {
  return (tree: Root) => {
    visit(tree as unknown as Node, (node: Node) => {
      if (!node.children) return;
      const sandbox = PHP_BLOCKS.has(node.name ?? "");
      if (node.name === "PhpFile" || node.name === "CodeBlock") return;
      node.children = node.children.map((child) => {
        const f = fenceOf(child);
        if (!f) return child;
        const { role, name, lang, source } = parseFence(f.lang, f.meta, f.source);
        if (sandbox) return wrap("PhpFile", { role, name, lang, source }, child);
        // Plain fences keep the bare look unless they name a file.
        return f.meta.replace(/\{[^}]*\}/, "").trim() ? wrap("CodeBlock", { name, source }, child) : child;
      });
    });
  };
}
