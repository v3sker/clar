/// <reference lib="webworker" />
/**
 * PHP in a Web Worker: the page stays responsive and a script that never ends
 * can be stopped by terminating the worker (see client.ts).
 */
import { PhpBase } from "php-wasm/PhpBase";
import { createEngine, type PhpRuntime } from "./engine";
import { PHP_RUNTIME_URL, PHP_VERSION } from "./runtime";
import type { EngineInput } from "./types";

// The web build expects a page: it looks up a <canvas> for its (unused) graphics support.
const page = globalThis as unknown as { window: unknown; document: unknown };
page.window ??= globalThis;
page.document ??= { getElementById: () => null, querySelector: () => null, addEventListener() {}, removeEventListener() {} };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const url = new URL(PHP_RUNTIME_URL, scope.location.origin).href;
const runtime = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
const php = new PhpBase(runtime, { version: PHP_VERSION }) as unknown as PhpRuntime;
const run = createEngine(php);

php.binary.then(
  () => scope.postMessage({ type: "ready" }),
  (e: unknown) => scope.postMessage({ type: "failed", message: String(e) }),
);

scope.onmessage = async (e: MessageEvent<{ id: number; input: EngineInput }>) => {
  const { id, input } = e.data;
  try {
    scope.postMessage({ type: "done", id, output: await run(input) });
  } catch (err) {
    scope.postMessage({ type: "error", id, message: String(err) });
  }
};
