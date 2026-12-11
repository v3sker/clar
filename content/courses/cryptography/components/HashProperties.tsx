"use client";
/**
 * Module 6a (hash-functions: integrity and security properties). Logic lives in
 * ../lib/hash/birthday and ../lib/hash/truncated (tested); this file presents it.
 */
import { useId, useState, type ReactNode } from "react";
import { Ct } from "@/components/mdx/Math";
import { formatNumberRo } from "../lib/format";
import { collisionApprox, collisionProbability, triesApprox } from "../lib/hash/birthday";
import { arrangements, asciiSum, findCollision, findSecondPreimage } from "../lib/hash/truncated";
import { sha256, toBin } from "../lib/sha256";

const FOCUS = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";
const BTN = `min-h-11 rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3.5 text-[0.9375rem] font-medium text-fg transition-colors active:bg-bg-sunken ${FOCUS}`;
const enc = (s: string) => new TextEncoder().encode(s);

function Panel({ title, caption, children }: { title: string; caption?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={id} className="text-headline m-0 font-semibold text-fg">{title}</h3>
        {caption && <p className="text-caption mt-1 text-fg-muted">{caption}</p>}
      </header>
      {children}
    </section>
  );
}

/* ---------- Integrity flows (S 9–11) ---------- */

type Flow = "clear" | "encrypted" | "channel";

const FLOWS: Record<Flow, { label: string; height: number; description: string }> = {
  clear: {
    label: "Digest în clar",
    height: 330,
    description: "Alice trimite mesajul x și digestul h(x) pe un canal obișnuit. Eva le interceptează, schimbă x în x′ și pune în loc h(x′). Bob calculează h(x′), vede că se potrivește și acceptă mesajul fals.",
  },
  encrypted: {
    label: "Hash, apoi criptare",
    height: 330,
    description: "Alice calculează h(x), lipește digestul de mesaj, criptează totul cu cheia K și trimite E_K(x ‖ h(x)). Eva nu are K, deci nu poate pune o pereche x′, h(x′) care să se decripteze corect. Bob decriptează și compară digestul primit cu h(x′).",
  },
  channel: {
    label: "Digest pe canal sigur",
    height: 330,
    description: "Alice trimite mesajul x pe un canal obișnuit, pe care Eva îl poate schimba, și digestul h(x) pe un canal sigur, pe care Eva nu poate scrie. Bob calculează h(x′) din mesajul primit și îl compară cu digestul sigur.",
  },
};

function Box({ x, y, w, h = 46, tone = "plain", children }: { x: number; y: number; w: number; h?: number; tone?: "plain" | "accent" | "warn" | "danger"; children: ReactNode }) {
  const t = { plain: ["var(--bg-sunken)", "var(--fg-muted)"], accent: ["var(--accent-soft)", "var(--accent)"], warn: ["var(--warn-soft)", "var(--warn)"], danger: ["var(--danger-soft)", "var(--danger)"] }[tone];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" fill={t[0]} stroke={t[1]} strokeWidth="1.5" />
      <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="600" fill="var(--fg)">{children}</text>
    </g>
  );
}

function Down({ x, y1, y2, label, secure }: { x: number; y1: number; y2: number; label?: string; secure?: boolean }) {
  const c = secure ? "var(--accent)" : "var(--fg-muted)";
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2 - 6} stroke={c} strokeWidth={secure ? 3.5 : 1.75} />
      <path d={`M${x - 6} ${y2 - 9}L${x} ${y2}L${x + 6} ${y2 - 9}`} fill="none" stroke={c} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      {label && (
        <text x={x + 12} y={(y1 + y2) / 2} dominantBaseline="central" fontSize="12.5" fill="var(--fg-muted)">{label}</text>
      )}
    </g>
  );
}

/** The three ways of checking integrity from slides 9–11, drawn top to bottom. */
export function IntegrityFlow({ initial = "clear" }: { initial?: Flow }) {
  const [flow, setFlow] = useState<Flow>(initial);
  const f = FLOWS[flow];
  return (
    <Panel title="Cine poate schimba mesajul?" caption="Alege cum ajunge digestul la Bob și urmărește ce poate face Eva.">
      <div role="group" aria-label="Schema de verificare" className="flex flex-wrap gap-2 px-4 pt-3 sm:px-5">
        {(Object.keys(FLOWS) as Flow[]).map((k) => (
          <button key={k} type="button" aria-pressed={flow === k} onClick={() => setFlow(k)} className={`${BTN} ${flow === k ? "!border-accent !bg-accent-soft text-accent" : ""}`}>
            {FLOWS[k].label}
          </button>
        ))}
      </div>
      <div className="flex justify-center px-4 py-4 sm:px-5">
        <svg viewBox={`0 0 360 ${f.height}`} role="img" aria-label={f.description} className="h-auto w-full max-w-[360px]" fontFamily="var(--font-sans)">
          {flow === "clear" && (
            <>
              <Box x={30} y={10} w={300} tone="accent">Alice: x ‖ h(x)</Box>
              <Down x={180} y1={56} y2={100} label="canal obișnuit" />
              <Box x={30} y={100} w={300} tone="warn">Eva: x → x′, h(x) → h(x′)</Box>
              <Down x={180} y1={146} y2={190} label="x′ ‖ h(x′)" />
              <Box x={30} y={190} w={300}>Bob calculează h(x′)</Box>
              <Down x={180} y1={236} y2={274} />
              <Box x={30} y={274} w={300} tone="danger">se potrivesc: acceptă falsul</Box>
            </>
          )}
          {flow === "encrypted" && (
            <>
              <Box x={30} y={10} w={300} tone="accent">Alice: x ‖ h(x)</Box>
              <Down x={180} y1={56} y2={100} label="criptează cu K" />
              <Box x={30} y={100} w={300}>E_K(x ‖ h(x))</Box>
              <Down x={180} y1={146} y2={190} label="canal obișnuit" />
              <Box x={30} y={190} w={300} tone="warn">Eva: fără K, nu poate</Box>
              <Down x={180} y1={236} y2={274} label="decriptează cu K" />
              <Box x={30} y={274} w={300} tone="accent">Bob: h(x′) = digestul primit?</Box>
            </>
          )}
          {flow === "channel" && (
            <>
              <Box x={10} y={10} w={160} tone="accent">Alice: x</Box>
              <Box x={190} y={10} w={160} tone="accent">Alice: h(x)</Box>
              <Down x={90} y1={56} y2={100} />
              <Down x={270} y1={56} y2={190} secure />
              <text x={282} y={110} fontSize="12.5" fill="var(--accent)">canal sigur</text>
              <Box x={10} y={100} w={160} tone="warn">Eva: x → x′</Box>
              <Down x={90} y1={146} y2={190} label="canal obișnuit" />
              <Box x={10} y={190} w={340}>Bob: h(x′) = h(x)?</Box>
              <Down x={180} y1={236} y2={274} />
              <Box x={10} y={274} w={340} tone="accent">diferit: detectează schimbarea</Box>
            </>
          )}
        </svg>
      </div>
    </Panel>
  );
}

/* ---------- The sum-of-ASCII toy hash (S 154–156) ---------- */

/** Every ordering of a short password under h(x) = (sum of ASCII codes) mod 256. */
export function ToyHash({ initial = "abc" }: { initial?: string }) {
  const id = useId();
  const [text, setText] = useState(initial);
  const s = text.slice(0, 6);
  const all = s ? arrangements(s) : [];
  return (
    <Panel title="Suma codurilor ASCII ca „hash”" caption="Scrie până la 6 caractere. Fiecare ordine posibilă primește aceeași valoare.">
      <div className="px-4 py-3 sm:px-5">
        <label htmlFor={id} className="grid gap-1.5">
          <span className="text-caption font-medium text-fg-muted">Parola</span>
          <input id={id} type="text" value={text} maxLength={6} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setText(e.target.value)} className={`min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 font-mono text-[1rem] text-fg ${FOCUS}`} />
        </label>
      </div>
      <div className="border-t border-separator bg-bg-sunken px-4 py-4 sm:px-5" aria-live="polite">
        {all.length > 0 ? (
          <>
            <p className="m-0 text-[0.9375rem] text-fg">
              h(„{s}”) = <span className="font-mono font-semibold tabular-nums">{asciiSum(s)}</span>. Aceleași caractere se pot aranja în{" "}
              <span className="font-semibold tabular-nums">{formatNumberRo(all.length, 0)}</span> {all.length === 1 ? "mod" : "moduri"}, toate cu digestul {asciiSum(s)}.
            </p>
            <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0">
              {all.slice(0, 24).map((w) => (
                <li key={w} className="rounded-[var(--radius-sm)] border border-separator bg-bg-elevated px-2 py-1 font-mono text-[0.875rem] text-fg">{w}</li>
              ))}
            </ul>
            {all.length > 24 && <p className="text-caption mt-2 mb-0 text-fg-muted">Primele 24 din {formatNumberRo(all.length, 0)}.</p>}
          </>
        ) : (
          <p className="m-0 text-[0.9375rem] text-fg-muted">Scrie cel puțin un caracter.</p>
        )}
      </div>
    </Panel>
  );
}

/* ---------- Birthday calculator ---------- */

const SIZES = [16, 32, 64, 128, 160, 256];

/** 0,0000012 → "1,2 · 10⁻⁶"; 0,3935 → "39,35 %". */
function fmtProb(p: number): string {
  if (p >= 0.9999) return p >= 1 - 1e-12 ? "aproape 100 %" : "99,99 %";
  if (p >= 0.0001) return `${formatNumberRo(p * 100, 2)} %`;
  if (p === 0) return "0 %";
  const exp = Math.floor(Math.log10(p));
  const sup = String(Math.abs(exp)).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]);
  return `${formatNumberRo(p / 10 ** exp, 1)} · 10⁻${sup}`;
}

const fmtTries = (e: number) => (e <= 40 ? formatNumberRo(2 ** e, 0) : `2^${e}`);

/** P(collision) for q = 2^e tries against an n-bit digest. */
export function BirthdayCalculator({ n: n0 = 32 }: { n?: number }) {
  const id = useId();
  const [n, setN] = useState(n0);
  const [e, setE] = useState(Math.min(n0 / 2, n0));
  const ee = Math.min(e, n);
  const N = 2 ** n;
  const q = 2 ** ee;
  const p = q <= 1e5 ? collisionProbability(q, N) : collisionApprox(q, N);
  const half = Math.log2(triesApprox(0.5, N));
  return (
    <Panel title="Calculatorul zilelor de naștere" caption="Alegi mărimea digestului și numărul de încercări. Vezi cât de repede apare o coliziune.">
      <div role="group" aria-label="Biți de digest" className="flex flex-wrap gap-2 px-4 pt-3 sm:px-5">
        {SIZES.map((s) => (
          <button key={s} type="button" aria-pressed={n === s} onClick={() => setN(s)} className={`${BTN} tabular-nums ${n === s ? "!border-accent !bg-accent-soft text-accent" : ""}`}>
            n = {s}
          </button>
        ))}
      </div>
      <div className="px-4 pt-3 sm:px-5">
        <label htmlFor={id} className="text-caption flex justify-between font-medium text-fg-muted">
          <span>Încercări (q)</span>
          <span className="font-mono text-fg tabular-nums">2^{ee}</span>
        </label>
        <input id={id} type="range" min={0} max={n} step={1} value={ee} onChange={(ev) => setE(Number(ev.target.value))} aria-valuetext={`2 la puterea ${ee}`} className="stepper-slider min-h-11 w-full" />
      </div>
      <div className="grid gap-1 border-t border-separator bg-bg-sunken px-4 py-4 sm:px-5" aria-live="polite">
        <p className="m-0 text-[0.9375rem] text-fg">
          q = <span className="font-mono tabular-nums">{fmtTries(ee)}</span> încercări, digest de {n} biți.
        </p>
        <p className="m-0 text-[1.0625rem] font-semibold text-fg">Probabilitatea unei coliziuni: <span className="tabular-nums">{fmtProb(p)}</span></p>
        <p className="text-caption m-0 text-fg-muted">
          Pentru 50 % ajung aproximativ 2^({formatNumberRo(half, 1)}) încercări, adică 1,18 · 2^({n / 2}). O preimagine ar cere în medie cam 2^({n}) încercări.
        </p>
      </div>
    </Panel>
  );
}

/* ---------- Collision and second-preimage search on SHA-256 cut to b bits ---------- */

const SHOWN = 24;
const bits24 = (m: string) => toBin(sha256(enc(m))).slice(0, SHOWN);

/** The lab's experiment 2 in miniature: keep only the first b bits of SHA-256 and search. */
export function CollisionSearch({ b: b0 = 16 }: { b?: number }) {
  const id = useId();
  const [b, setB] = useState(b0);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<
    | { kind: "collision"; b: number; a: string; c: string; tries: number }
    | { kind: "preimage"; b: number; a: string; c: string; tries: number }
    | { kind: "none"; b: number }
    | null
  >(null);

  const label = run === 0 ? "m" : `m${run}`;
  const doCollision = () => {
    const r = findCollision(b, label, 1 << 22);
    setResult(r ? { kind: "collision", b, a: r.a, c: r.b, tries: r.tries } : { kind: "none", b });
    setRun((x) => x + 1);
  };
  const doPreimage = () => {
    const target = `${label}-0`;
    const r = findSecondPreimage(target, Math.min(b, 16), `${label}x`, 1 << 21);
    setResult(r ? { kind: "preimage", b: Math.min(b, 16), a: target, c: r.x, tries: r.tries } : { kind: "none", b });
    setRun((x) => x + 1);
  };

  return (
    <Panel title="Caută o coliziune în mic" caption="Păstrăm doar primii b biți din SHA-256. Calculatorul încearcă mesaje m-0, m-1, m-2, … până găsește două cu aceiași biți.">
      <div className="px-4 pt-3 sm:px-5">
        <label htmlFor={id} className="text-caption flex justify-between font-medium text-fg-muted">
          <span>Biți păstrați (b)</span>
          <span className="font-mono text-fg tabular-nums">{b}</span>
        </label>
        <input id={id} type="range" min={4} max={20} step={1} value={b} onChange={(ev) => setB(Number(ev.target.value))} aria-valuetext={`${b} biți`} className="stepper-slider min-h-11 w-full" />
        <div className="flex flex-wrap gap-2 pt-1 pb-3">
          <button type="button" onClick={doCollision} className={BTN}>Caută o coliziune</button>
          <button type="button" onClick={doPreimage} className={BTN}>Caută a doua preimagine{b > 16 ? " (cu b = 16)" : ""}</button>
        </div>
      </div>
      <div className="border-t border-separator bg-bg-sunken px-4 py-4 sm:px-5" aria-live="polite">
        {result === null && <p className="m-0 text-[0.9375rem] text-fg-muted">Apasă un buton. Pentru comparație: o coliziune cere cam 2^(b/2) încercări, o a doua preimagine cam 2^b.</p>}
        {result?.kind === "none" && <p className="m-0 text-[0.9375rem] text-fg">Nu s-a găsit nimic în limita de încercări.</p>}
        {result && result.kind !== "none" && (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 [&_[data-ct]]:my-0">
            <p className="m-0 text-[0.9375rem] text-fg">
              {result.kind === "collision" ? "Coliziune" : "A doua preimagine"} pe primii {result.b} biți, după{" "}
              <span className="font-semibold tabular-nums">{formatNumberRo(result.tries, 0)}</span> încercări (2^{result.kind === "collision" ? result.b / 2 : result.b} = {formatNumberRo(2 ** (result.kind === "collision" ? result.b / 2 : result.b), 0)}).
            </p>
            <p className="text-caption m-0 text-fg-muted">Primii {SHOWN} de biți din SHA-256; cei {result.b} păstrați sunt marcați.</p>
            <div className="font-mono text-[0.875rem] text-fg">„{result.a}”</div>
            <Ct block value={bits24(result.a)} group={8} highlight={`0-${result.b - 1}`} />
            <div className="font-mono text-[0.875rem] text-fg">„{result.c}”</div>
            <Ct block value={bits24(result.c)} group={8} highlight={`0-${result.b - 1}`} />
          </div>
        )}
      </div>
    </Panel>
  );
}
