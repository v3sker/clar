/** Every PHP sandbox and exercise of an MDX page, as data, for tests. */
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import type { Position } from "unist";
import YAML from "yaml";
import { checksSchema, type Check } from "./checks";
import { parseFence, PHP_BLOCKS, type Fence } from "./fences";
import type { FileMap } from "./types";

export type PhpBlock = {
  component: string;
  line: number;
  attributes: Record<string, string | true>;
  files: FileMap;
  entry: string;
  output?: string;
  solution: FileMap;
  checks?: Check[];
};

type Node = {
  type: string;
  name?: string;
  lang?: string | null;
  meta?: string | null;
  value?: string;
  children?: Node[];
  position?: Position;
  attributes?: { type: string; name: string; value?: string | null | { value: string } }[];
};

export async function extractPhpBlocks(source: string): Promise<{ blocks: PhpBlock[]; snippets: { line: number; code: string }[] }> {
  const blocks: PhpBlock[] = [];
  const snippets: { line: number; code: string }[] = [];
  const collect = () => (tree: unknown) => {
    const inside = new Set<Node>();
    visit(tree as Node, "mdxJsxFlowElement", (el: Node) => {
      if (!PHP_BLOCKS.has(el.name ?? "")) return;
      const code = (el.children ?? []).filter((c) => c.type === "code");
      code.forEach((c) => inside.add(c));
      const fences: Fence[] = code.map((c) => parseFence(c.lang ?? "text", c.meta ?? "", c.value ?? ""));
      const byRole = (r: Fence["role"]) => Object.fromEntries(fences.filter((f) => f.role === r).map((f) => [f.name, f.source]));
      const files = byRole("file");
      const tests = fences.find((f) => f.role === "tests");
      blocks.push({
        component: el.name!,
        line: el.position?.start.line ?? 0,
        attributes: Object.fromEntries((el.attributes ?? []).map((a) => [a.name, typeof a.value === "object" && a.value ? a.value.value : (a.value ?? true)])),
        files,
        entry: Object.keys(files)[0] ?? "index.php",
        output: fences.find((f) => f.role === "output")?.source,
        solution: byRole("solution"),
        ...(tests ? { checks: checksSchema.parse(YAML.parse(tests.source)) } : {}),
      });
    });
    visit(tree as Node, "code", (c: Node) => {
      if (!inside.has(c) && c.lang === "php" && c.value) snippets.push({ line: c.position?.start.line ?? 0, code: c.value });
    });
  };
  await compile(source, { remarkPlugins: [remarkGfm, remarkMath, collect] });
  return { blocks, snippets };
}
