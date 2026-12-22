/** Shapes shared by the PHP engine (worker / Node), the simulated browser and the UI. */

/** Path relative to the project folder → text content. */
export type FileMap = Record<string, string>;

/** One HTTP request, already routed to a script, plus everything the "server" has on disk. */
export type EngineInput = {
  files: FileMap;
  /** Session files by session id (raw PHP session format). */
  sessions: Record<string, string>;
  /** Script to run, relative to the project folder. */
  script: string;
  method: string;
  /** Path and query as typed in the address bar, e.g. `/index.php?nume=Ana`. */
  uri: string;
  query: string;
  /** urlencoded form body (POST). */
  body: string;
  /** Value of the Cookie header. */
  cookie: string;
};

export type EngineOutput = {
  body: string;
  status: number;
  headers: string[];
  /** Session open at the end of the request. */
  session: { id: string; data: unknown } | null;
  files: FileMap;
  sessions: Record<string, string>;
};

/** Runs one request. Node and the browser worker provide the same function. */
export type RunPhp = (input: EngineInput) => Promise<EngineOutput>;

/** Thrown by a runner that had to stop the script (infinite loop). */
export class PhpTimeoutError extends Error {
  constructor(readonly seconds: number) {
    super(`PHP stopped after ${seconds} s`);
    this.name = "PhpTimeoutError";
  }
}
