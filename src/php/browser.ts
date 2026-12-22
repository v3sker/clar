/**
 * A tiny browser + web server around the PHP engine: routes a URL to a file,
 * keeps a cookie jar, follows redirects and remembers what the server wrote to
 * disk (session files, JSON storage). Used by the sandbox UI and by tests.
 */
import type { EngineOutput, FileMap, RunPhp } from "./types";

export type HttpRequest = { method?: "GET" | "POST"; url: string; /** Form fields, in document order. */ form?: [string, string][] };

export type Cookie = { name: string; value: string; attributes: string[] };

export type Exchange = {
  method: string;
  url: string;
  form: [string, string][];
  /** Cookie header that was sent. */
  cookie: string;
  status: number;
  headers: string[];
  body: string;
};

export type Visit = {
  /** Every request of this navigation: more than one when the server redirected. */
  exchanges: Exchange[];
  /** The last response, the one the page shows. */
  final: Exchange;
};

const MAX_REDIRECTS = 5;

export const STATUS_TEXT: Record<number, string> = {
  200: "OK", 201: "Created", 204: "No Content", 301: "Moved Permanently", 302: "Found", 303: "See Other", 304: "Not Modified", 307: "Temporary Redirect",
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 419: "Page Expired", 422: "Unprocessable Content", 500: "Internal Server Error",
};

const TYPES: Record<string, string> = { css: "text/css", js: "text/javascript", json: "application/json", txt: "text/plain; charset=UTF-8", html: "text/html; charset=UTF-8" };

export class PhpBrowser {
  files: FileMap;
  sessions: Record<string, string> = {};
  /** Last known content of each session, for display. */
  sessionData: Record<string, unknown> = {};
  cookies = new Map<string, Cookie>();
  /** Files as authored or edited, to tell what PHP itself wrote. */
  private authored: FileMap;

  constructor(
    private run: RunPhp,
    files: FileMap,
    /** Folder served to the browser (document root), e.g. `public`. */
    private root = "",
  ) {
    this.files = { ...files };
    this.authored = { ...files };
  }

  /** The student edited the code: new sources, same cookies, sessions and written files. */
  setSources(files: FileMap) {
    for (const [name, content] of Object.entries(files)) {
      if (this.authored[name] !== content) this.files[name] = content;
    }
    this.authored = { ...files };
  }

  /** Files PHP created or changed. */
  written(): FileMap {
    return Object.fromEntries(Object.entries(this.files).filter(([n, c]) => this.authored[n] !== c));
  }

  async visit(request: HttpRequest): Promise<Visit> {
    const exchanges: Exchange[] = [];
    let req = request;
    for (;;) {
      const ex = await this.send(req);
      exchanges.push(ex);
      const location = headerValue(ex.headers, "Location");
      if (ex.status < 300 || ex.status > 399 || !location || exchanges.length > MAX_REDIRECTS) return { exchanges, final: ex };
      req = { method: "GET", url: resolveUrl(ex.url, location) };
    }
  }

  private async send(request: HttpRequest): Promise<Exchange> {
    const method = request.method ?? "GET";
    const url = resolveUrl("/", request.url);
    const [path, query = ""] = url.split("#")[0].split("?", 2);
    const form = request.form ?? [];
    const cookie = [...this.cookies.values()].map((c) => `${c.name}=${c.value}`).join("; ");
    const base = { method, url, form, cookie };

    const file = this.route(decodeURIComponent(path));
    if (!file) {
      return { ...base, status: 404, headers: ["Content-Type: text/html; charset=UTF-8"], body: `<h1>404 Not Found</h1>\n<p>${escapeHtml(path)}</p>` };
    }
    const ext = file.split(".").pop()!;
    if (ext !== "php") return { ...base, status: 200, headers: [`Content-Type: ${TYPES[ext] ?? "application/octet-stream"}`], body: this.files[file] };

    const res = await this.run({
      files: this.files,
      sessions: this.sessions,
      script: file,
      method,
      uri: url,
      query,
      body: encodeForm(form),
      cookie,
    });
    this.absorb(res);
    const headers = res.headers.some((h) => /^content-type:/i.test(h)) ? res.headers : ["Content-Type: text/html; charset=UTF-8", ...res.headers];
    return { ...base, status: res.status, headers, body: res.body };
  }

  private route(path: string): string | undefined {
    const prefix = this.root ? `${this.root}/` : "";
    const clean = path.split("/").filter((p) => p && p !== "." && p !== "..").join("/");
    const candidates = clean ? [prefix + clean, `${prefix}${clean}/index.php`] : [`${prefix}index.php`, `${prefix}index.html`];
    return candidates.find((c) => c in this.files);
  }

  private absorb(res: EngineOutput) {
    this.files = res.files;
    this.sessions = res.sessions;
    if (res.session) this.sessionData[res.session.id] = res.session.data;
    for (const id of Object.keys(this.sessionData)) if (!(id in res.sessions)) delete this.sessionData[id];
    for (const h of res.headers) {
      const m = /^set-cookie:\s*([^=;]+)=([^;]*)(.*)$/i.exec(h);
      if (!m) continue;
      const [, name, value, rest] = m;
      const attributes = rest.split(";").map((a) => a.trim()).filter(Boolean);
      const maxAge = attributes.find((a) => /^max-age=/i.test(a))?.split("=")[1];
      const expires = attributes.find((a) => /^expires=/i.test(a))?.split("=")[1];
      const gone = maxAge !== undefined ? Number(maxAge) <= 0 : expires !== undefined && Date.parse(expires) <= Date.now();
      if (gone || value === "deleted") this.cookies.delete(name);
      else this.cookies.set(name, { name, value, attributes });
    }
  }
}

export const headerValue = (headers: string[], name: string) =>
  headers.find((h) => h.toLowerCase().startsWith(`${name.toLowerCase()}:`))?.slice(name.length + 1).trim();

export const encodeForm = (form: [string, string][]) => new URLSearchParams(form).toString();

const ORIGIN = "http://localhost:8000";

/** Resolve a link the way a browser does; always returns a path starting with `/`. */
export function resolveUrl(from: string, to: string): string {
  const u = new URL(to, new URL(from, ORIGIN));
  return u.pathname + u.search + u.hash;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type Diagnostic = { level: "error" | "warning"; label: string; message: string; file: string; line: number };

/** PHP's own error messages found in a response, so the UI can point at the line. */
export function findDiagnostics(body: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  const re = /(?:^|\n)(Warning|Notice|Deprecated|Fatal error|Parse error): ([\s\S]*?) in \/app\/([^\s:]+?)(?::(\d+)| on line (\d+))(?=\s|$)/g;
  for (const m of body.matchAll(re)) {
    const [, label, message, file, a, b] = m;
    out.push({ level: /error/.test(label) ? "error" : "warning", label, message: message.replaceAll("/app/", ""), file, line: Number(a ?? b) });
  }
  return out;
}
