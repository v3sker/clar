"use client";
/**
 * The PHP sandbox: files on top (highlighted at build time, editable on
 * demand), below them either the plain output or a small browser that talks to
 * the simulated server. With `checks` it is an exercise.
 *
 * Without JavaScript and in print the reader still gets every file and the
 * expected output.
 */
import { lazy, Suspense, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { IconCheck, IconPencil, IconRotate, IconTrash, IconX } from "@/components/ui/icons";
import { strings } from "@/i18n";
import { encodeForm, findDiagnostics, PhpBrowser, STATUS_TEXT, type Exchange, type HttpRequest, type Visit } from "@/php/browser";
import type { Check, ChecksRun } from "@/php/checks";
import { PHP_TIMEOUT_SECONDS } from "@/php/runtime";
import { PhpTimeoutError, type FileMap } from "@/php/types";
import { CopyButton } from "./CopyButton";
import { Preview } from "./Preview";

const loadEditor = () => import("./CodeEditor");
const CodeEditor = lazy(loadEditor);

export type SourceFile = { name: string; lang: string; source: string; highlighted: ReactNode };
type View = "page" | "html" | "http" | "state";

export type WorkbenchProps = {
  files: SourceFile[];
  /** Show the response as a page in a small browser instead of plain output. */
  page?: boolean;
  /** First address to open. */
  url?: string;
  root?: string;
  /** Tab open after a run in page mode. */
  view?: View;
  /** Output shown before the first run (and in print). */
  expected?: string;
  checks?: Check[];
  /** After the checks ran: verdict and the code they ran on. `null` when the code changed since. */
  onChecked?: (result: { passed: boolean; sources: FileMap } | null) => void;
  /** Lock the code (a question that was already graded). */
  readOnly?: boolean;
  label?: string;
  /** Text of the button that runs the checks. */
  checkLabel?: string;
  locale?: string;
};

type Status = "idle" | "starting" | "running" | "checking";
type Problem = { kind: "timeout" | "start" };

export function Workbench({ files, page = false, url, root = "", view: firstView = "page", expected, checks, onChecked, readOnly, label, checkLabel, locale = "ro" }: WorkbenchProps) {
  const s = strings(locale).php;
  const id = useId();
  const original = useMemo(() => Object.fromEntries(files.map((f) => [f.name, f.source])) as FileMap, [files]);
  const [sources, setSources] = useState<FileMap>(original);
  const [active, setActive] = useState(files[0].name);
  const [editing, setEditing] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<{ x: number; y: number } | { line: number } | undefined>();
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [visitResult, setVisit] = useState<Visit | null>(null);
  const [results, setResults] = useState<ChecksRun | null>(null);
  const [view, setView] = useState<View>(firstView);
  const [address, setAddress] = useState(url ?? defaultUrl(files[0].name, root));
  const browser = useRef<PhpBrowser | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>({ cookies: [], sessions: [], written: {}, files: original });

  const busy = status !== "idle";
  const dirty = files.some((f) => sources[f.name] !== f.source);
  const final = visitResult?.final;
  const diagnostics = final ? findDiagnostics(final.body) : [];

  /** Start PHP if needed, then do something with it. */
  async function withPhp(kind: "running" | "checking", work: (run: typeof import("@/php/client").runPhp) => Promise<void>) {
    setProblem(null);
    setStatus("starting");
    let client: typeof import("@/php/client");
    try {
      client = await import("@/php/client");
      await client.warmUp();
    } catch (e) {
      console.error(e);
      setProblem({ kind: "start" });
      setStatus("idle");
      return;
    }
    setStatus(kind);
    try {
      await work(client.runPhp);
    } catch (e) {
      if (!(e instanceof PhpTimeoutError)) console.error(e);
      setProblem({ kind: e instanceof PhpTimeoutError ? "timeout" : "start" });
      setVisit(null);
    } finally {
      setStatus("idle");
    }
  }

  function open(request: HttpRequest) {
    if (busy) return;
    void withPhp("running", async (run) => {
      const b = (browser.current ??= new PhpBrowser(run, sources, root));
      b.setSources(sources);
      const v = await b.visit(request);
      setVisit(v);
      setAddress(v.final.url);
      setSnapshot(snap(b));
    });
  }

  function runEntry() {
    open({ url: page ? address : defaultUrl(files[0].name, root) });
  }

  function verify() {
    if (busy || !checks) return;
    void withPhp("checking", async (run) => {
      const { runChecks } = await import("@/php/checks");
      const tested = sources;
      const r = await runChecks(run, tested, checks, { root, entry: files[0].name });
      setResults(r);
      onChecked?.({ passed: r.passed, sources: tested });
    });
  }

  function change(name: string, value: string) {
    setSources((cur) => ({ ...cur, [name]: value }));
    if (results) setResults(null);
    onChecked?.(null);
  }

  function edit(at?: { x: number; y: number } | { line: number }, name = active) {
    if (readOnly) return;
    setCursor(at);
    setActive(name);
    setEditing((cur) => new Set(cur).add(name));
  }

  function reset() {
    setSources(original);
    setEditing(new Set());
    setVersion((v) => v + 1);
    setVisit(null);
    setResults(null);
    setProblem(null);
    setAddress(url ?? defaultUrl(files[0].name, root));
    onChecked?.(null);
    forget();
  }

  function forget() {
    browser.current = null;
    setSnapshot({ cookies: [], sessions: [], written: {}, files: original });
  }

  function onTabKey(e: KeyboardEvent, names: string[], current: string, pick: (n: string) => void, prefix: string) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = names[(names.indexOf(current) + step + names.length) % names.length];
    pick(next);
    document.getElementById(`${id}-${prefix}-${names.indexOf(next)}`)?.focus();
  }

  const names = files.map((f) => f.name);
  const views: [View, string][] = [["page", s.viewPage], ["html", s.viewHtml], ["http", s.viewHttp], ["state", s.viewState]];

  return (
    <div
      data-php-workbench
      data-status={status}
      onPointerEnter={() => void loadEditor()}
      className="php-code overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-md)]"
    >
      {/* Files */}
      <div className="flex min-h-12 items-center gap-1 border-b border-separator bg-bg-sunken pr-2 pl-1.5">
        <div role="tablist" aria-label={s.files} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto py-1.5 [scrollbar-width:none]">
          {files.map((f, i) => (
            <button
              key={f.name}
              id={`${id}-file-${i}`}
              role="tab"
              type="button"
              aria-selected={f.name === active}
              aria-controls={`${id}-code`}
              tabIndex={f.name === active ? 0 : -1}
              onClick={() => {
                setCursor(undefined);
                setActive(f.name);
              }}
              onKeyDown={(e) => onTabKey(e, names, active, setActive, "file")}
              className={`pressable flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-3 font-mono text-[0.8125rem] max-sm:h-11 ${
                f.name === active ? "bg-bg-elevated font-medium text-fg shadow-[var(--shadow-sm)]" : "text-fg-muted hover:text-fg"
              }`}
            >
              {f.name}
              {sources[f.name] !== f.source && <span aria-hidden className="size-1.5 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center print:hidden">
          {dirty && !readOnly && (
            <IconButton label={s.reset} onClick={reset}>
              <IconRotate className="size-4" />
            </IconButton>
          )}
          {!readOnly && !editing.has(active) && (
            <IconButton label={s.edit} onClick={() => edit()}>
              <IconPencil className="size-4" />
            </IconButton>
          )}
          <CopyButton text={sources[active]} locale={locale} />
        </div>
      </div>

      <div id={`${id}-code`} role="tabpanel" aria-label={active} className="max-h-[34rem] overflow-auto print:max-h-none">
        {files.map((f) => {
          const live = editing.has(f.name) || (sources[f.name] !== f.source && !readOnly);
          const still = (
            <div
              onClick={(e: MouseEvent) => {
                if (!window.getSelection()?.toString()) edit({ x: e.clientX, y: e.clientY }, f.name);
              }}
              className={readOnly ? undefined : "cursor-text"}
            >
              {sources[f.name] === f.source ? f.highlighted : <pre><code>{sources[f.name]}</code></pre>}
            </div>
          );
          return (
            <div key={f.name} hidden={f.name !== active} className="print:!block">
              {live && f.name === active ? (
                <Suspense fallback={still}>
                  <CodeEditor
                    key={`${f.name}-${version}-${cursor && "line" in cursor ? cursor.line : ""}`}
                    value={sources[f.name]}
                    lang={f.lang}
                    label={s.editor(f.name)}
                    onChange={(v) => change(f.name, v)}
                    onRun={checks ? verify : runEntry}
                    at={cursor}
                  />
                </Suspense>
              ) : (
                still
              )}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-separator px-3 py-2.5 print:hidden">
        {checks && !readOnly && (
          <button type="button" data-php-check onClick={verify} disabled={busy} className="pressable inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-fg hover:opacity-90 disabled:opacity-60 max-sm:h-11">
            <IconCheck className="size-4" strokeWidth={2.2} />
            {status === "checking" ? s.checking : (checkLabel ?? s.check)}
          </button>
        )}
        <button
          type="button"
          data-php-run
          onClick={runEntry}
          disabled={busy}
          className={`pressable inline-flex h-9 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium disabled:opacity-60 max-sm:h-11 ${
            checks && !readOnly ? "border border-separator-strong text-fg hover:bg-bg-sunken" : "bg-accent text-accent-fg hover:opacity-90"
          }`}
        >
          <IconRun />
          {status === "starting" ? s.starting : status === "running" ? s.running : final ? s.runAgain : s.run}
        </button>
        <span role="status" className="text-caption min-w-0 flex-1 text-fg-muted">
          {status === "starting" ? s.startingHint : ""}
        </span>
      </div>

      {problem && (
        <p role="alert" className="border-t border-separator bg-danger-soft px-4 py-3 text-[0.9375rem]">
          {problem.kind === "timeout" ? s.timeout(PHP_TIMEOUT_SECONDS) : s.startFailed}
        </p>
      )}

      {diagnostics.length > 0 && (
        <ul data-php-diagnostics className="flex list-none flex-col gap-1.5 border-t border-separator px-3 py-3">
          {diagnostics.slice(0, 4).map((d, i) => (
            <li key={i}>
              <button
                type="button"
                disabled={!names.includes(d.file) || readOnly}
                onClick={() => edit({ line: d.line }, d.file)}
                className={`pressable flex w-full items-baseline gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left text-[0.875rem] ${d.level === "error" ? "bg-danger-soft" : "bg-warn-soft"}`}
              >
                <span className={`shrink-0 font-semibold tabular-nums ${d.level === "error" ? "text-danger" : "text-warn"}`}>
                  {names.length > 1 ? `${d.file}, ${s.line(d.line).toLowerCase()}` : s.line(d.line)}
                </span>
                <span className="min-w-0 font-mono text-[0.8125rem] wrap-anywhere">
                  {d.label}: {d.message.split("\nStack trace")[0]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {results && <Results run={results} locale={locale} />}

      {/* Result */}
      {page ? (
        <div data-php-browser className="border-t border-separator">
          <div className="flex flex-wrap items-center gap-2 bg-bg-sunken px-3 py-2 print:hidden">
            <div
              className="flex h-9 min-w-48 flex-1 items-center gap-2 rounded-full border border-separator bg-bg-elevated px-3 max-sm:h-11 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
            >
              <span aria-hidden className="font-mono text-[0.75rem] text-fg-subtle max-sm:hidden">
                localhost:8000
              </span>
              <input
                aria-label={s.address}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault(); // the sandbox may sit inside a quiz form
                  open({ url: address });
                }}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="go"
                className="min-w-0 flex-1 bg-transparent font-mono text-[0.8125rem] outline-none"
              />
              {final && <StatusPill status={final.status} />}
            </div>
            <div role="tablist" aria-label={s.output} className="flex rounded-full bg-separator p-0.5 max-sm:w-full">
              {views.map(([v, name], i) => (
                <button
                  key={v}
                  id={`${id}-view-${i}`}
                  role="tab"
                  type="button"
                  aria-selected={view === v}
                  aria-controls={`${id}-result`}
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                  onKeyDown={(e) => onTabKey(e, views.map((x) => x[0]), view, (n) => setView(n as View), "view")}
                  className={`pressable h-8 rounded-full px-3 text-[0.8125rem] font-medium max-sm:h-10 max-sm:flex-1 ${view === v ? "bg-bg-elevated text-fg shadow-[var(--shadow-sm)]" : "text-fg-muted hover:text-fg"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div id={`${id}-result`} role="tabpanel" aria-label={views.find((v) => v[0] === view)![1]} className={busy && final ? "opacity-60 transition-opacity" : undefined}>
            {view === "state" ? (
              <State snapshot={snapshot} onForget={forget} locale={locale} />
            ) : !final ? (
              expected !== undefined ? (
                <Output label={s.expectedOutput} text={expected} />
              ) : (
                <p className="px-4 py-8 text-center text-[0.9375rem] text-fg-muted print:hidden">{s.openPage}</p>
              )
            ) : view === "page" ? (
              <Preview key={`${final.url}-${final.body.length}`} html={final.body} url={final.url} files={snapshot.files} root={root} title={`${label ? `${label}: ` : ""}${s.pageTitle}`} onNavigate={open} />
            ) : view === "html" ? (
              <Output text={final.body} empty={s.noOutput} />
            ) : (
              <Http exchanges={visitResult!.exchanges} locale={locale} />
            )}
          </div>
        </div>
      ) : final ? (
        <div data-php-output className="border-t border-separator">
          <Output label={s.output} text={final.body} empty={s.noOutput} />
        </div>
      ) : expected !== undefined ? (
        <div data-php-expected className="border-t border-separator">
          <Output label={s.expectedOutput} text={expected} />
        </div>
      ) : null}
    </div>
  );
}

const defaultUrl = (file: string, root: string) => `/${root && file.startsWith(`${root}/`) ? file.slice(root.length + 1) : file}`;

type Snapshot = { cookies: { name: string; value: string; attributes: string[] }[]; sessions: [string, unknown][]; written: FileMap; files: FileMap };
const snap = (b: PhpBrowser): Snapshot => ({ cookies: [...b.cookies.values()], sessions: Object.entries(b.sessionData), written: b.written(), files: b.files });

const IconRun = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="currentColor">
    <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.4-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
  </svg>
);

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="pressable grid size-8 place-items-center rounded-full text-fg-muted hover:bg-separator hover:text-fg max-sm:size-11">
      {children}
    </button>
  );
}

function Output({ label, text, empty }: { label?: string; text: string; empty?: string }) {
  return (
    <div className="px-4 py-3">
      {label && <p className="text-caption mb-1.5 font-medium text-fg-muted">{label}</p>}
      {text.trim() === "" && empty ? (
        <p className="text-[0.9375rem] text-fg-muted">{empty}</p>
      ) : (
        <pre tabIndex={0} className="max-h-96 overflow-auto font-mono text-[0.875rem] leading-[1.6] whitespace-pre-wrap wrap-anywhere">{text}</pre>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: number }) {
  const tone = status >= 400 ? "bg-danger-soft text-danger" : status >= 300 ? "bg-warn-soft text-warn" : "bg-success-soft text-success";
  return (
    <span data-http-status={status} title={STATUS_TEXT[status]} className={`shrink-0 rounded-full px-2 py-0.5 text-[0.75rem] font-semibold tabular-nums ${tone}`}>
      {status}
    </span>
  );
}

/** What travelled: one block per request, so a redirect shows as two. */
function Http({ exchanges, locale }: { exchanges: Exchange[]; locale: string }) {
  const s = strings(locale).php;
  return (
    <ol data-php-http className="list-none divide-y divide-separator">
      {exchanges.map((e, i) => (
        <li key={i} className="px-4 py-3">
          <p className="flex flex-wrap items-center gap-2 font-mono text-[0.8125rem]">
            <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-semibold text-accent">{e.method}</span>
            <span className="min-w-0 wrap-anywhere">{e.url}</span>
            <StatusPill status={e.status} />
            <span className="text-fg-muted">{STATUS_TEXT[e.status]}</span>
          </p>
          <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <Lines title={s.request} lines={[`${e.method} ${e.url.split("#")[0]} HTTP/1.1`, "Host: localhost:8000", ...(e.cookie ? [`Cookie: ${e.cookie}`] : []), ...(e.method === "POST" ? ["Content-Type: application/x-www-form-urlencoded", "", encodeForm(e.form)] : [])]} />
            <Lines title={s.response} lines={[`HTTP/1.1 ${e.status} ${STATUS_TEXT[e.status] ?? ""}`, ...e.headers]} strong={/^(location|set-cookie):/i} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Lines({ title, lines, strong }: { title: string; lines: string[]; strong?: RegExp }) {
  return (
    <div className="min-w-0">
      <p className="text-caption font-medium text-fg-muted">{title}</p>
      <pre className="mt-1 font-mono text-[0.78rem] leading-[1.6] whitespace-pre-wrap wrap-anywhere">
        {lines.map((l, i) => (
          <span key={i} className={strong?.test(l) ? "font-semibold text-accent" : undefined}>
            {l}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}

/** The two memories side by side: cookies live in the browser, sessions and files on the server. */
function State({ snapshot, onForget, locale }: { snapshot: Snapshot; onForget: () => void; locale: string }) {
  const s = strings(locale).php;
  const written = Object.entries(snapshot.written);
  return (
    <div data-php-state className="grid gap-4 px-4 py-4 sm:grid-cols-2">
      <section className="min-w-0">
        <h4 className="text-caption font-semibold text-fg-muted">{s.cookies}</h4>
        {snapshot.cookies.length === 0 && <p className="mt-1.5 text-[0.9rem] text-fg-muted">{s.noCookies}</p>}
        <ul className="mt-1.5 flex list-none flex-col gap-2">
          {snapshot.cookies.map((c) => (
            <li key={c.name} className="rounded-[var(--radius-sm)] bg-bg-sunken px-3 py-2 font-mono text-[0.8125rem] wrap-anywhere">
              <strong className="font-semibold">{c.name}</strong> = {c.value}
              {c.attributes.length > 0 && <span className="mt-0.5 block text-[0.75rem] text-fg-muted">{c.attributes.join("; ")}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="min-w-0">
        <h4 className="text-caption font-semibold text-fg-muted">{s.sessions}</h4>
        {snapshot.sessions.length === 0 && <p className="mt-1.5 text-[0.9rem] text-fg-muted">{s.noSessions}</p>}
        <ul className="mt-1.5 flex list-none flex-col gap-2">
          {snapshot.sessions.map(([sid, data]) => (
            <li key={sid} className="rounded-[var(--radius-sm)] bg-bg-sunken px-3 py-2 font-mono text-[0.8125rem] wrap-anywhere">
              <strong className="font-semibold">{sid.slice(0, 8)}…</strong>
              <pre className="mt-1 whitespace-pre-wrap">{JSON.stringify(data, null, 2)}</pre>
            </li>
          ))}
        </ul>
      </section>
      {written.length > 0 && (
        <section className="min-w-0 sm:col-span-2">
          <h4 className="text-caption font-semibold text-fg-muted">{s.written}</h4>
          <ul className="mt-1.5 flex list-none flex-col gap-2">
            {written.map(([name, text]) => (
              <li key={name} className="rounded-[var(--radius-sm)] bg-bg-sunken px-3 py-2 font-mono text-[0.8125rem]">
                <strong className="font-semibold">{name}</strong>
                <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap wrap-anywhere">{text}</pre>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(snapshot.cookies.length > 0 || snapshot.sessions.length > 0) && (
        <button type="button" onClick={onForget} className="pressable inline-flex h-9 items-center gap-2 justify-self-start rounded-full border border-separator-strong px-4 text-[0.875rem] font-medium hover:bg-bg-sunken max-sm:h-11 sm:col-span-2">
          <IconTrash className="size-4" />
          {s.forget}
        </button>
      )}
    </div>
  );
}

function Results({ run, locale }: { run: ChecksRun; locale: string }) {
  const s = strings(locale).php;
  const ok = run.results.filter((r) => r.passed).length;
  return (
    <div role="status" data-php-results={run.passed ? "passed" : "failed"} className="border-t border-separator px-4 py-4">
      <p className={`font-semibold ${run.passed ? "text-success" : ""}`}>{run.passed ? s.passed(ok) : s.failed(ok, run.results.length)}</p>
      <ul className="mt-3 flex list-none flex-col gap-2">
        {run.results.map((r) => (
          <li key={r.name} data-check-state={r.passed ? "passed" : "failed"} className="flex gap-3">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${r.passed ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
              {r.passed ? <IconCheck className="size-3" strokeWidth={2.4} /> : <IconX className="size-3" strokeWidth={2.4} />}
            </span>
            <div className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
              {r.name}
              {!r.passed && (r.expected ?? r.actual) !== undefined && (
                <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[0.8125rem]">
                  {r.expected !== undefined && (
                    <>
                      <dt className="text-fg-muted">{s.expected}</dt>
                      <dd className="font-mono whitespace-pre-wrap wrap-anywhere">{r.expected}</dd>
                    </>
                  )}
                  {r.actual !== undefined && (
                    <>
                      <dt className="text-fg-muted">{s.actual}</dt>
                      <dd className="max-h-32 overflow-auto font-mono whitespace-pre-wrap wrap-anywhere">{r.actual}</dd>
                    </>
                  )}
                </dl>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
