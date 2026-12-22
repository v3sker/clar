/**
 * Runs PHP (compiled to WebAssembly by `php-wasm`) for one simulated request
 * at a time. The engine keeps nothing between requests: files and sessions
 * come in with the request and go back out, so every sandbox is isolated and a
 * killed worker loses nothing.
 */
import { APP, buildProgram, REPORT, SESSIONS } from "./prelude";
import type { EngineInput, EngineOutput, FileMap, RunPhp } from "./types";

type EmscriptenFs = {
  analyzePath(path: string): { exists: boolean };
  chdir(path: string): void;
  mkdir(path: string): void;
  rmdir(path: string): void;
  unlink(path: string): void;
  readdir(path: string): string[];
  stat(path: string): { mode: number };
  isDir(mode: number): boolean;
  readFile(path: string): Uint8Array;
  writeFile(path: string, data: Uint8Array): void;
};

/** The part of php-wasm's PhpBase that is used here. */
export type PhpRuntime = EventTarget & {
  binary: Promise<{ FS: EmscriptenFs }>;
  run(code: string): Promise<number>;
  refresh(): Promise<void>;
  flush(): void;
};

/** A runaway `echo` must not fill the page's memory. */
const MAX_OUTPUT = 200_000;

export function createEngine(php: PhpRuntime): RunPhp {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let out = "";
  const collect = (e: Event) => {
    if (out.length < MAX_OUTPUT) out += (e as CustomEvent<string[]>).detail.join("");
  };
  php.addEventListener("output", collect);
  php.addEventListener("error", collect);

  let queue: Promise<unknown> = Promise.resolve();

  async function run(input: EngineInput): Promise<EngineOutput> {
    const { FS } = await php.binary;
    FS.chdir("/"); // the last script's folder may be about to go
    clear(FS, APP);
    clear(FS, SESSIONS);
    if (FS.analyzePath(REPORT).exists) FS.unlink(REPORT);
    for (const [name, content] of Object.entries(input.files)) writeFile(FS, `${APP}/${name}`, encoder.encode(content));
    for (const [id, data] of Object.entries(input.sessions)) FS.writeFile(`${SESSIONS}/sess_${id}`, encoder.encode(data));

    out = "";
    try {
      await php.run(buildProgram(input));
    } finally {
      php.flush();
      await php.refresh(); // ends the request: destructors, session files, report
      php.flush();
    }

    type Report = { status: number; headers: string[]; id: string; data: unknown };
    const report: Report = FS.analyzePath(REPORT).exists
      ? JSON.parse(decoder.decode(FS.readFile(REPORT)))
      : { status: 200, headers: [], id: "", data: null };
    const sessions: Record<string, string> = {};
    for (const f of FS.readdir(SESSIONS)) if (f.startsWith("sess_")) sessions[f.slice(5)] = decoder.decode(FS.readFile(`${SESSIONS}/${f}`));
    return {
      body: tidy(out),
      status: report.status,
      headers: report.headers,
      session: report.id ? { id: report.id, data: report.data } : null,
      files: readTree(FS, APP, decoder),
      sessions,
    };
  }

  return (input) => {
    const next = queue.then(() => run(input));
    queue = next.catch(() => undefined);
    return next;
  };
}

/** Wording that only exists because PHP is embedded, not run by a web server. */
const tidy = (s: string) => s.replaceAll("PHP Request Startup: ", "").replaceAll("php-wasm run script(1)", "server(1)");

function writeFile(FS: EmscriptenFs, path: string, data: Uint8Array) {
  const parts = path.split("/").slice(1, -1);
  let dir = "";
  for (const p of parts) {
    dir += `/${p}`;
    if (!FS.analyzePath(dir).exists) FS.mkdir(dir);
  }
  FS.writeFile(path, data);
}

/** Empty a folder, creating it if needed. */
function clear(FS: EmscriptenFs, dir: string) {
  if (!FS.analyzePath(dir).exists) return void FS.mkdir(dir);
  for (const name of FS.readdir(dir)) {
    if (name === "." || name === "..") continue;
    const p = `${dir}/${name}`;
    if (FS.isDir(FS.stat(p).mode)) {
      clear(FS, p);
      FS.rmdir(p);
    } else FS.unlink(p);
  }
}

function readTree(FS: EmscriptenFs, root: string, decoder: TextDecoder, prefix = ""): FileMap {
  const out: FileMap = {};
  for (const name of FS.readdir(root)) {
    if (name === "." || name === "..") continue;
    const p = `${root}/${name}`;
    if (FS.isDir(FS.stat(p).mode)) Object.assign(out, readTree(FS, p, decoder, `${prefix}${name}/`));
    else out[prefix + name] = decoder.decode(FS.readFile(p));
  }
  return out;
}
