"use client";
/**
 * Module 5, lessons key-distribution and trapdoor-functions. Counts and
 * searches come from ../lib/pk/keycount (tested); this file only presents them.
 */
import { useId, useState, type ReactNode } from "react";
import { Scene } from "@/components/mdx/Scene";
import { formatNumberRo } from "../lib/format";
import { addedSymmetricKeys, DEMO_DIGITS, demoPrimes, symmetricKeys, trialDivision, userPairs } from "../lib/pk/keycount";

const FOCUS = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";

/** "66 de chei", "12 chei", "1 cheie": Romanian puts "de" after 20, 21, …, 100, 120, … */
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${formatNumberRo(n)} ${n === 0 || (n % 100 > 0 && n % 100 < 20) ? "" : "de "}${many}`);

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

/* ---------- The key graph against the public-key directory ---------- */

const SIZE = 260;
const C = SIZE / 2;
const spot = (i: number, n: number): [number, number] => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return [Math.round((C + 106 * Math.cos(a)) * 100) / 100, Math.round((C + 106 * Math.sin(a)) * 100) / 100];
};

function Users({ n }: { n: number }) {
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = spot(i, n);
    const last = i === n - 1;
    return (
      <g key={i}>
        <circle cx={x} cy={y} r="15" fill="var(--bg-elevated)" stroke={last ? "var(--accent)" : "var(--fg)"} strokeWidth={last ? 2.5 : 1.75} />
        <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="600" fill={last ? "var(--accent)" : "var(--fg)"}>{i + 1}</text>
      </g>
    );
  });
}

/** One line per secret key on the left, one line per published key on the right; the last user is highlighted. */
export function KeyNetwork({ initial = 5, max = 12 }: { initial?: number; max?: number }) {
  const id = useId();
  const [n, setN] = useState(initial);
  const keys = symmetricKeys(n);
  const added = addedSymmetricKeys(n - 1, 1);
  const line = (last: boolean) => ({ stroke: last ? "var(--accent)" : "var(--separator-strong)", strokeWidth: last ? 2.25 : 1.5 });
  return (
    <Panel title="Câte chei are rețeaua?" caption="Mută cursorul. Utilizatorul colorat este ultimul venit, împreună cu cheile pe care le aduce.">
      <div className="px-4 pt-3 sm:px-5">
        <label htmlFor={id} className="text-caption flex justify-between font-medium text-fg-muted">
          <span>Utilizatori (n)</span>
          <span className="font-mono text-fg tabular-nums">{n}</span>
        </label>
        <input id={id} type="range" min={2} max={max} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} aria-valuetext={`${n} utilizatori`} className="stepper-slider min-h-11 w-full" />
      </div>
      <div className="grid gap-6 px-4 pt-2 pb-4 sm:grid-cols-2 sm:px-5 sm:pb-5">
        <figure className="m-0 text-center">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${n} utilizatori uniți fiecare cu fiecare: ${count(keys, "linie", "linii")}, câte una pentru fiecare cheie secretă.`} className="mx-auto h-auto w-full max-w-[260px]" fontFamily="var(--font-sans)">
            {userPairs(n).map(([i, j]) => {
              const [[x1, y1], [x2, y2]] = [spot(i, n), spot(j, n)];
              return <line key={`${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} {...line(j === n - 1)} />;
            })}
            <Users n={n} />
          </svg>
          <figcaption className="mt-2 text-[0.9375rem] leading-snug text-fg-muted" aria-live="polite">
            <span className="block text-[1.0625rem] font-semibold text-fg">Simetric: {count(keys, "cheie", "chei")}</span>
            Ultimul venit a adus {count(added, "cheie nouă", "chei noi")}.
          </figcaption>
        </figure>
        <figure className="m-0 text-center">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${n} utilizatori în jurul unui director de chei publice; fiecare publică acolo o singură cheie.`} className="mx-auto h-auto w-full max-w-[260px]" fontFamily="var(--font-sans)">
            {Array.from({ length: n }, (_, i) => {
              const [x, y] = spot(i, n);
              return <line key={i} x1={C} y1={C} x2={x} y2={y} {...line(i === n - 1)} />;
            })}
            <rect x={C - 48} y={C - 25} width="96" height="50" rx="10" fill="var(--bg-elevated)" stroke="var(--fg)" strokeWidth="1.75" />
            <text textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--fg)">
              <tspan x={C} y={C - 3}>Director de</tspan>
              <tspan x={C} y={C + 14}>chei publice</tspan>
            </text>
            <Users n={n} />
          </svg>
          <figcaption className="mt-2 text-[0.9375rem] leading-snug text-fg-muted">
            <span className="block text-[1.0625rem] font-semibold text-fg">Cu cheie publică: {count(n, "pereche", "perechi")}</span>
            Ultimul venit a adus 1 pereche nouă.
          </figcaption>
        </figure>
      </div>
    </Panel>
  );
}

/* ---------- Hybrid encryption ---------- */

export function HybridScene() {
  return (
    <Scene
      title="Un fișier mare, de la Alice la Bob"
      cast={["alice", "eva", "bob"]}
      beats={[
        { caption: "Bob își publică cheia publică. O vede și Eva, dar cu ea se poate doar cripta.", send: { from: "bob", to: "alice", label: "cheia publică", seenBy: "eva" } },
        { caption: "Alice verifică întâi că această cheie este chiar a lui Bob, nu a altcuiva.", say: { who: "alice", text: "E cheia lui Bob?" }, focus: ["alice"] },
        { caption: "Alice generează o cheie de sesiune k, nouă și aleatoare, și criptează fișierul M cu ea, simetric.", say: { who: "alice", text: "Fișierul îl criptez cu k." }, focus: ["alice"] },
        { caption: "Alice criptează și cheia scurtă k, cu cheia publică a lui Bob. Trimite ambele componente.", send: { from: "alice", to: "bob", label: "k și M", sealed: true, seenBy: "eva" } },
        { caption: "Bob recuperează k cu cheia lui privată. Eva nu o are, deci se oprește aici.", say: { who: "bob", text: "Am aflat k." }, focus: ["bob"] },
        { caption: "Cu k, Bob decriptează repede fișierul M.", say: { who: "bob", text: "Am fișierul." }, focus: ["bob"] },
      ]}
    />
  );
}

/* ---------- Multiply two primes, then find them again ---------- */

function Line({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) {
  return (
    <div className="border-t border-separator py-3 first:border-t-0">
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="m-0">
        <span className="block font-mono text-[1rem] break-words text-fg tabular-nums">{value}</span>
        <span className="text-[0.9375rem] text-fg-muted">{note}</span>
      </dd>
    </div>
  );
}

export function FactorDemo({ initial = 3 }: { initial?: number }) {
  const [digits, setDigits] = useState(initial);
  const [found, setFound] = useState<ReturnType<typeof trialDivision> | null>(null);
  const { p, q, n } = demoPrimes(digits);
  // Non-breaking groups: a long number moves to the next line whole.
  const f = (x: number) => formatNumberRo(x).replace(/ /g, "\u00a0");
  return (
    <Panel title="Înmulțește, apoi desfă" caption="Alege câte cifre au cele două numere prime. Browserul tău face căutarea pe loc.">
      <fieldset className="px-4 pb-4 sm:px-5">
        <legend className="text-caption mb-1.5 pt-3 font-medium text-fg-muted">Cifrele lui p și q</legend>
        <div className="grid grid-cols-6 gap-1 rounded-[var(--radius-sm)] bg-bg-sunken p-1">
          {DEMO_DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={d === digits}
              aria-label={`${d} cifre`}
              onClick={() => { setDigits(d); setFound(null); }}
              className={`pressable min-h-11 rounded-[calc(var(--radius-sm)-2px)] font-mono text-[1rem] tabular-nums transition-colors duration-200 ease-[var(--ease-out)] ${FOCUS} ${d === digits ? "bg-bg-elevated text-fg shadow-[var(--shadow-sm)]" : "text-fg-muted"}`}
            >
              {d}
            </button>
          ))}
        </div>
      </fieldset>
      <dl className="m-0 border-t border-separator bg-bg-sunken px-4 py-1 sm:px-5" aria-live="polite">
        <Line label="Înainte: p · q" value={`${f(p)} · ${f(q)} = ${f(n)}`} note="O singură înmulțire." />
        <Line
          label={`Înapoi: factorii lui ${f(n)}`}
          value={found ? `${f(found.p)} · ${f(found.q)}` : "? · ?"}
          note={found ? `Găsiți după ${count(found.divisions, "împărțire", "împărțiri")}: la 2, 3, 5, 7, 9 și așa mai departe.` : "Uită că știi p și q. Ai doar produsul."}
        />
      </dl>
      <div className="border-t border-separator px-4 py-3 sm:px-5">
        <button type="button" onClick={() => setFound(trialDivision(n))} className={`pressable min-h-11 rounded-[var(--radius-sm)] bg-accent px-4 text-[1rem] font-medium text-accent-fg ${FOCUS}`}>
          Caută factorii
        </button>
      </div>
    </Panel>
  );
}

/* ---------- A function with a trapdoor ---------- */

export function TrapdoorMap() {
  const arrow = (id: string, color: string) => (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 10 5 0 10z" fill={color} />
    </marker>
  );
  return (
    <svg viewBox="0 0 340 250" width="440" fontFamily="var(--font-sans)" fontSize="14" textAnchor="middle">
      <defs>
        {arrow("trap-go", "var(--accent)")}
        {arrow("trap-hard", "var(--danger)")}
        {arrow("trap-key", "var(--success)")}
      </defs>
      <g fill="var(--bg-sunken)" stroke="var(--fg)" strokeWidth="1.75">
        <circle cx="34" cy="125" r="28" />
        <circle cx="306" cy="125" r="28" />
      </g>
      <g fill="var(--fg)" fontSize="18" fontWeight="600">
        <text x="34" y="131">x</text>
        <text x="306" y="131">y</text>
      </g>
      <g fill="none" strokeWidth="2.25">
        <path d="M50 96 C 100 38, 240 38, 290 96" stroke="var(--accent)" markerEnd="url(#trap-go)" />
        <path d="M274 125 H 68" stroke="var(--danger)" strokeDasharray="3 7" markerEnd="url(#trap-hard)" />
        <path d="M290 154 C 240 212, 100 212, 50 154" stroke="var(--success)" markerEnd="url(#trap-key)" />
      </g>
      <g fontWeight="600">
        <text x="170" y="36" fill="var(--accent)">ușor: calculezi y = f(x)</text>
        <text x="170" y="114" fill="var(--danger)">greu, fără trapă</text>
        <text x="170" y="222" fill="var(--success)">ușor, cu trapa t</text>
      </g>
    </svg>
  );
}
