import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/Figure";

type Value = string | number | boolean | null | Value[] | { [key: string]: Value };
const literal = (v: Value) => (typeof v === "string" ? `"${v}"` : String(v));
const entries = (v: Value[] | { [k: string]: Value }) => (Array.isArray(v) ? v.map((x, i) => [i, x] as const) : Object.entries(v));

/** An array as a cabinet of labelled drawers; nested arrays open inside their drawer. */
export function ArrayDrawers({ value, caption, highlight }: { value: Value[] | { [k: string]: Value }; caption?: ReactNode; /** Path of the element to mark, e.g. "1.nume". */ highlight?: string }) {
  return (
    <Figure caption={caption}>
      <Drawers value={value} path="" highlight={highlight} />
    </Figure>
  );
}

function Drawers({ value, path, highlight }: { value: Value[] | { [k: string]: Value }; path: string; highlight?: string }) {
  return (
    <ul className="flex w-full max-w-md list-none [&>li]:!mt-0 flex-col gap-1.5 rounded-[var(--radius-md)] border border-separator-strong bg-bg-sunken !p-2">
      {entries(value).map(([k, v]) => {
        const here = `${path}${k}`;
        const on = highlight === here;
        const nested = v !== null && typeof v === "object";
        return (
          <li key={k} className={`flex overflow-hidden rounded-[var(--radius-sm)] border bg-bg-elevated font-mono text-[0.8125rem] ${on ? "border-accent shadow-[0_0_0_3px_var(--accent-soft)]" : "border-separator"}`}>
            <span className="flex min-w-14 shrink-0 items-center justify-center bg-accent-soft px-2.5 py-2 font-semibold text-accent">{typeof k === "number" ? k : `"${k}"`}</span>
            <span className="flex min-w-0 flex-1 items-center px-3 py-2 wrap-anywhere">{nested ? <Drawers value={v} path={`${here}.`} highlight={highlight} /> : literal(v)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Text with labelled parts: an HTTP request, a URL, a password hash. */
export function Anatomy({ parts, caption, block = false }: { parts: { text: string; label?: string; tone?: "accent" | "success" | "warn" | "note" | "danger" }[]; caption?: ReactNode; /** One part per line. */ block?: boolean }) {
  return (
    <Figure caption={caption}>
      <div className="w-full">
        <div className={`rounded-[var(--radius-md)] bg-bg-sunken p-4 font-mono text-[0.875rem] leading-8 wrap-anywhere ${block ? "flex flex-col items-start gap-1" : ""}`}>
          {parts.map((p, i) => (
            <span key={i} className="rounded-[0.3em] px-1 py-0.5 whitespace-pre-wrap" style={p.tone ? { background: `var(--${p.tone}-soft)`, color: `var(--${p.tone})`, fontWeight: 600 } : undefined}>
              {p.text}
            </span>
          ))}
        </div>
        <ul className="mt-3 flex list-none [&>li]:!mt-0 !pl-0 flex-wrap gap-x-5 gap-y-1.5 text-[0.875rem]">
          {parts.filter((p) => p.label).map((p) => (
            <li key={p.label} className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: `var(--${p.tone})` }} />
              {p.label}
            </li>
          ))}
        </ul>
      </div>
    </Figure>
  );
}

/** Boxes in a row with arrows: input → work → result. */
export function Pipeline({ stages, caption }: { stages: { title: string; text: string; code?: string }[]; caption?: ReactNode }) {
  return (
    <Figure caption={caption}>
      <ol className="flex w-full list-none [&>li]:!mt-0 !pl-0 flex-col items-stretch gap-2 sm:flex-row">
        {stages.map((s, i) => (
          <li key={s.title} className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:flex-row">
            <div className="h-full w-full min-w-0 flex-1 rounded-[var(--radius-md)] border border-separator bg-bg-sunken px-3 py-2.5">
              <p className="text-caption font-semibold text-accent">{i + 1}. {s.title}</p>
              <p className="mt-0.5 text-[0.8125rem] leading-snug">{s.text}</p>
              {s.code && <code className="mt-1 block font-mono text-[0.75rem] wrap-anywhere text-fg-muted">{s.code}</code>}
            </div>
            {i < stages.length - 1 && (
              <svg viewBox="0 0 12 12" width="12" aria-hidden className="shrink-0 max-sm:rotate-90" fill="none" stroke="var(--fg-subtle)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 1.5 8.5 6 4 10.5" />
              </svg>
            )}
          </li>
        ))}
      </ol>
    </Figure>
  );
}

/** Global scope and a function's own scope: a wall between them. */
export function ScopeWalls() {
  return (
    <Figure caption="Funcția are propriul ei spațiu. Datele intră prin parametri și ies prin return." description="Domeniul global conține $x = 40. Domeniul funcției conține $y = 50. Între ele este un perete cu două porți: parametri și return.">
      <svg viewBox="0 0 520 190" width="520" role="presentation" fontFamily="var(--font-mono)" fontSize="14">
        <rect x="6" y="6" width="190" height="178" rx="14" fill="var(--bg-sunken)" stroke="var(--separator-strong)" strokeWidth="1.5" />
        <rect x="324" y="6" width="190" height="178" rx="14" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
        <g fontFamily="var(--font-sans)" fontSize="13" fontWeight="600">
          <text x="22" y="32" fill="var(--fg-muted)">Domeniul global</text>
          <text x="340" y="32" fill="var(--accent)">function exemplu()</text>
        </g>
        <g fill="var(--bg-elevated)" stroke="var(--separator-strong)">
          <rect x="22" y="78" width="118" height="38" rx="8" />
          <rect x="380" y="78" width="118" height="38" rx="8" />
        </g>
        <g fill="var(--fg)" textAnchor="middle">
          <text x="81" y="102">$x = 40</text>
          <text x="439" y="102">$y = 50</text>
        </g>
        <g fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M202 70h112M307 64l7 6-7 6" stroke="var(--accent)" />
          <path d="M318 132H206M213 126l-7 6 7 6" stroke="var(--success)" />
        </g>
        <g textAnchor="middle" fontFamily="var(--font-sans)" fontSize="13">
          <text x="260" y="58" fill="var(--accent)">parametri</text>
          <text x="260" y="154" fill="var(--success)">return</text>
        </g>
      </svg>
    </Figure>
  );
}

/** Two memories: what the browser keeps and what the server keeps. */
export function TwoMemories({ caption }: { caption?: ReactNode }) {
  const col = (title: string, items: [string, string][], tone: string) => (
    <div className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-separator p-3" style={{ background: `var(--${tone}-soft)` }}>
      <p className="font-semibold" style={{ color: `var(--${tone})` }}>{title}</p>
      <ul className="mt-2 flex list-none [&>li]:!mt-0 !pl-0 flex-col gap-2">
        {items.map(([k, v]) => (
          <li key={k} className="rounded-[var(--radius-sm)] bg-bg-elevated px-3 py-2">
            <p className="font-mono text-[0.8125rem] font-semibold wrap-anywhere">{k}</p>
            <p className="text-[0.8125rem] text-fg-muted">{v}</p>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <Figure caption={caption}>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        {col("În browser", [["theme = dark", "cookie: o preferință"], ["PHPSESSID = 7f3a…", "cookie: identificatorul sesiunii"]], "accent")}
        {col("Pe server", [["$_SESSION", "sesiunea: cine e conectat acum"], ["users.json", "fișier: conturile, pe termen lung"], ["$name", "variabilă: dispare la finalul cererii"]], "success")}
      </div>
    </Figure>
  );
}
