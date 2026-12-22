/**
 * One PHP worker per page, shared by every sandbox and started on first use
 * (about 3 MB, cached by the browser afterwards).
 */
import { PHP_TIMEOUT_SECONDS } from "./runtime";
import { PhpTimeoutError, type EngineInput, type EngineOutput, type RunPhp } from "./types";

type Message = { type: "ready" } | { type: "failed"; message: string } | { type: "done"; id: number; output: EngineOutput } | { type: "error"; id: number; message: string };

type Instance = { worker: Worker; ready: Promise<void> };

let instance: Instance | null = null;
let nextId = 0;
let queue: Promise<unknown> = Promise.resolve();

function start(): Instance {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const ready = new Promise<void>((resolve, reject) => {
    worker.addEventListener("message", (e: MessageEvent<Message>) => {
      if (e.data.type === "ready") resolve();
      if (e.data.type === "failed") reject(new Error(e.data.message));
    });
    worker.addEventListener("error", (e) => reject(new Error(e.message || "worker failed")));
  });
  const created = { worker, ready };
  // A failed start (offline, blocked file) must not stick: the next run tries again.
  ready.catch(() => {
    worker.terminate();
    if (instance === created) instance = null;
  });
  return created;
}

/** Download and start PHP ahead of the first run. */
export function warmUp(): Promise<void> {
  return (instance ??= start()).ready;
}

async function runOnce(input: EngineInput): Promise<EngineOutput> {
  const current = (instance ??= start());
  await current.ready; // the download does not count against the time limit
  const id = ++nextId;
  return new Promise<EngineOutput>((resolve, reject) => {
    const finish = (then: () => void) => {
      clearTimeout(timer);
      current.worker.removeEventListener("message", onMessage);
      then();
    };
    const onMessage = (e: MessageEvent<Message>) => {
      const m = e.data;
      if (m.type === "done" && m.id === id) finish(() => resolve(m.output));
      if (m.type === "error" && m.id === id) finish(() => reject(new Error(m.message)));
    };
    const timer = setTimeout(() => {
      current.worker.terminate();
      if (instance === current) instance = null;
      finish(() => reject(new PhpTimeoutError(PHP_TIMEOUT_SECONDS)));
    }, PHP_TIMEOUT_SECONDS * 1000);
    current.worker.addEventListener("message", onMessage);
    current.worker.postMessage({ id, input });
  });
}

export const runPhp: RunPhp = (input) => {
  const next = queue.then(() => runOnce(input));
  queue = next.catch(() => undefined);
  return next;
};
