/**
 * Copies the PHP runtime (WebAssembly, from the `php-wasm` package, used under
 * Apache-2.0) into public/, so the site serves it itself and nothing is loaded
 * from a third party. Called by next.config.ts; the copy is not committed.
 */
import fs from "node:fs";
import path from "node:path";

/** Keep in sync with PHP_RUNTIME_URL in src/php/runtime.ts (a test checks it). */
export const RUNTIME_DIR = "php/8.3-0.2.0";

export function copyPhpRuntime(root = process.cwd()) {
  const from = path.join(root, "node_modules/php-wasm");
  const to = path.join(root, "public", RUNTIME_DIR);
  const loader = fs.readFileSync(path.join(from, "php8.3-web.mjs"), "utf8");
  const wasm = [...new Set(loader.match(/[0-9a-f]{40}\.wasm/g))];
  fs.mkdirSync(to, { recursive: true });
  // `.js`, because not every static host serves `.mjs` as JavaScript.
  for (const [src, dest] of [["php8.3-web.mjs", "php8.3-web.js"], ["LICENSE", "LICENSE.txt"], ["NOTICE", "NOTICE.txt"], ...wasm.map((w) => [w, w])]) {
    const target = path.join(to, dest);
    if (!fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(path.join(from, src)).size) fs.copyFileSync(path.join(from, src), target);
  }
}
