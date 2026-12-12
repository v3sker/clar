"use client";
/**
 * Module 7, lessons authentication-basics and passwords-and-salt. Counts,
 * digests and error rates come from ../lib/auth/passwords (tested); this file
 * only presents them.
 */
import { useId, useState, type ReactNode } from "react";
import { Scene } from "@/components/mdx/Scene";
import { formatBigIntRo, formatNumberRo, scientificRo } from "../lib/format";
import {
  CHAR_CLASSES,
  DEMO_ACCOUNTS,
  DEMO_DICTIONARY,
  DEMO_GENUINE,
  DEMO_IMPOSTOR,
  demoRecords,
  dictionaryAttack,
  entropyOfSpace,
  errorRates,
  guessProbability,
  spaceSize,
  spaceWithEveryClass,
  triesForProbability,
} from "../lib/auth/passwords";

const FOCUS = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";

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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-separator py-2.5 first:border-t-0">
      <dt className="text-[0.9375rem] text-fg-muted">{label}</dt>
      <dd className="ml-auto text-right font-mono text-fg tabular-nums">{children}</dd>
    </div>
  );
}

/* ---------- The three factors ---------- */

export function AuthFactors() {
  const rows = [
    { y: 8, title: "Ce știi", items: "parolă, PIN, secret criptografic" },
    { y: 80, title: "Ce deții", items: "card inteligent, token, telefon" },
    { y: 152, title: "Ce ești", items: "amprentă, iris, mână, voce, față" },
  ];
  return (
    <svg viewBox="0 0 320 216" width="420" fontFamily="var(--font-sans)">
      {rows.map((r) => (
        <g key={r.title}>
          <rect x="1" y={r.y} width="318" height="58" rx="10" fill="var(--bg-sunken)" stroke="var(--separator-strong)" strokeWidth="1.5" />
          <text x="66" y={r.y + 27} fontSize="15" fontWeight="600" fill="var(--fg)">{r.title}</text>
          <text x="66" y={r.y + 46} fontSize="13" fill="var(--fg-muted)">{r.items}</text>
        </g>
      ))}
      <g fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* a password field */}
        <rect x="14" y="26" width="40" height="22" rx="5" />
        <path d="M22 37h.1M30 37h.1M38 37h.1M46 37h.1" strokeWidth="4" />
        {/* a card with a chip */}
        <rect x="14" y="95" width="40" height="28" rx="5" />
        <rect x="20" y="103" width="11" height="9" rx="2" />
        {/* a fingerprint */}
        <path d="M24 196c-3-12-1-28 10-28s13 12 11 22M30 197c-2-10-1-21 4-21s6 8 5 18M35 184v14" />
      </g>
    </svg>
  );
}

/* ---------- FAR and FRR ---------- */

const sx = (score: number) => 12 + score * 2.96;

export function ErrorRatesDemo({ threshold: initial = 60 }: { threshold?: number }) {
  const id = useId();
  const [threshold, setThreshold] = useState(initial);
  const r = errorRates(DEMO_GENUINE, DEMO_IMPOSTOR, threshold);
  const percent = (x: number) => `${formatNumberRo(x * 100, 0)} %`;
  const strip = (scores: readonly number[], y: number, wrong: (s: number) => boolean) =>
    scores.map((s) => <circle key={s} cx={sx(s)} cy={y} r="4.5" fill={wrong(s) ? "var(--danger)" : "var(--bg-elevated)"} stroke={wrong(s) ? "var(--danger)" : "var(--fg)"} strokeWidth="1.75" />);
  return (
    <Panel title="Pragul de decizie" caption="Zece încercări ale titularului și zece ale unor impostori. Scorurile sunt inventate pentru exemplu; punctele pline sunt decizii greșite.">
      <div className="px-4 pt-3 sm:px-5">
        <svg
          viewBox="0 0 320 132"
          role="img"
          aria-label={`Prag ${threshold}. Impostori acceptați: ${r.falseAccepts} din 10. Titulari respinși: ${r.falseRejects} din 10.`}
          className="mx-auto h-auto w-full max-w-[520px]"
          fontFamily="var(--font-sans)"
          fontSize="13"
        >
          <text x="6" y="16" fill="var(--fg-muted)">titular</text>
          {strip(DEMO_GENUINE, 32, (s) => s < threshold)}
          <text x="6" y="62" fill="var(--fg-muted)">impostori</text>
          {strip(DEMO_IMPOSTOR, 78, (s) => s >= threshold)}
          <line x1={sx(threshold) - 3} y1="6" x2={sx(threshold) - 3} y2="98" stroke="var(--accent)" strokeWidth="2.5" />
          <line x1="12" y1="102" x2="308" y2="102" stroke="var(--separator-strong)" />
          <g fill="var(--fg-muted)" textAnchor="middle">
            {[0, 20, 40, 60, 80, 100].map((t) => (
              <text key={t} x={sx(t)} y="118">{t}</text>
            ))}
          </g>
        </svg>
      </div>
      <div className="px-4 pb-3 sm:px-5">
        <label htmlFor={id} className="text-caption flex justify-between font-medium text-fg-muted">
          <span>Acceptă dacă scorul este cel puțin</span>
          <span className="font-mono text-fg tabular-nums">{threshold}</span>
        </label>
        <input id={id} type="range" min={20} max={90} step={1} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="stepper-slider min-h-11 w-full" />
      </div>
      <dl className="border-t border-separator bg-bg-sunken px-4 py-1.5 sm:px-5" aria-live="polite">
        <Row label="FAR: impostori acceptați">{r.falseAccepts}/10 = {percent(r.far)}</Row>
        <Row label="FRR: titulari respinși">{r.falseRejects}/10 = {percent(r.frr)}</Row>
      </dl>
    </Panel>
  );
}

/* ---------- Password-space and entropy calculator ---------- */

const TRIES = [
  { q: 10n, label: "10" },
  { q: 1000n, label: "1 000" },
  { q: 10n ** 6n, label: "10⁶" },
  { q: 10n ** 9n, label: "10⁹" },
] as const;

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const big = (n: bigint) => {
  if (n < 10n ** 12n) return formatBigIntRo(n);
  const { mantissa, exp } = scientificRo(n);
  return `≈ ${mantissa} · 10${String(exp).replace(/\d/g, (d) => SUP[Number(d)])}`;
};

function percentRo(p: number): string {
  if (p === 0) return "practic 0 %";
  if (p === 1) return "100 %";
  const v = p * 100;
  if (v >= 0.01) return `${formatNumberRo(v, 2)} %`;
  const { mantissa, exp } = scientificRo(v);
  return `${mantissa} · 10${"⁻"}${String(-exp).replace(/\d/g, (d) => SUP[Number(d)])} %`;
}

export function PasswordSpaceCalculator() {
  const id = useId();
  const [on, setOn] = useState<string[]>(["lower", "digit"]);
  const [length, setLength] = useState(6);
  const [every, setEvery] = useState(true);
  const [q, setQ] = useState<bigint>(1000n);

  const sizes = CHAR_CLASSES.filter((c) => on.includes(c.id)).map((c) => c.size);
  const c = sizes.reduce((a, b) => a + b, 0);
  const all = spaceSize(c, length);
  const N = every ? spaceWithEveryClass(sizes, length) : all;
  const toggle = (cls: string) => setOn((now) => (now.includes(cls) ? (now.length > 1 ? now.filter((x) => x !== cls) : now) : [...now, cls]));
  const chip = (active: boolean) =>
    `pressable min-h-11 rounded-[var(--radius-sm)] border px-3 text-[0.9375rem] transition-colors duration-200 ease-[var(--ease-out)] ${FOCUS} ${
      active ? "border-accent bg-accent-soft font-semibold text-fg" : "border-separator-strong bg-bg text-fg-muted"
    }`;

  return (
    <Panel title="Calculator: spațiul parolelor" caption="Alegi clasele de caractere, lungimea și regula. Parolele sunt presupuse alese uniform.">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 sm:px-5">
        <fieldset>
          <legend className="text-caption mb-1.5 font-medium text-fg-muted">Alfabetul</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {CHAR_CLASSES.map((cls) => (
              <button key={cls.id} type="button" aria-pressed={on.includes(cls.id)} onClick={() => toggle(cls.id)} className={chip(on.includes(cls.id))}>
                {cls.label} ({cls.size})
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={`${id}-n`} className="text-caption flex justify-between font-medium text-fg-muted">
            <span>Lungimea (n)</span>
            <span className="font-mono text-fg tabular-nums">{length}</span>
          </label>
          <input id={`${id}-n`} type="range" min={4} max={20} value={length} onChange={(e) => setLength(Number(e.target.value))} aria-valuetext={`${length} caractere`} className="stepper-slider min-h-11 w-full" />
        </div>
        <label className="flex min-h-11 items-center gap-3 text-[0.9375rem] text-fg">
          <input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} className={`size-5 accent-[var(--accent)] ${FOCUS}`} />
          Cel puțin un caracter din fiecare clasă aleasă
        </label>
        <fieldset>
          <legend className="text-caption mb-1.5 font-medium text-fg-muted">Încercări distincte ale atacatorului (q)</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {TRIES.map((t) => (
              <button key={t.label} type="button" aria-pressed={t.q === q} onClick={() => setQ(t.q)} className={`${chip(t.q === q)} font-mono`}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <dl className="border-t border-separator bg-bg-sunken px-4 py-1.5 sm:px-5" aria-live="polite">
        <Row label="Mărimea alfabetului (c)">{c}</Row>
        <Row label="Parole permise (N)">{big(N)}</Row>
        <Row label="Entropia H = log₂ N">{formatNumberRo(entropyOfSpace(N), 2)} biți</Row>
        {every && sizes.length > 1 && <Row label="Fără regulă: n · log₂ c">{formatNumberRo(entropyOfSpace(all), 2)} biți</Row>}
        <Row label="Șansa de ghicire în q încercări">{percentRo(guessProbability(q, N))}</Row>
        <Row label="Încercări pentru 50 %">{big(triesForProbability(N, 1n, 2n))}</Row>
      </dl>
    </Panel>
  );
}

/* ---------- The salted verifier: store and check ---------- */

export function SaltedVerifierDiagram() {
  const box = (x: number, y: number, w: number, label: string, tone: "plain" | "hash" | "db" = "plain") => (
    <g>
      <rect x={x} y={y} width={w} height="34" rx="8" fill={tone === "hash" ? "var(--accent-soft)" : "var(--bg-sunken)"} stroke={tone === "hash" ? "var(--accent)" : tone === "db" ? "var(--fg)" : "var(--separator-strong)"} strokeWidth="1.5" />
      <text x={x + w / 2} y={y + 22} textAnchor="middle" fill="var(--fg)">{label}</text>
    </g>
  );
  const arrow = (d: string) => <path d={d} fill="none" stroke="var(--fg-muted)" strokeWidth="1.5" markerEnd="url(#salt-arrow)" />;
  return (
    <svg viewBox="0 0 320 420" width="380" fontFamily="var(--font-sans)" fontSize="14">
      <defs>
        <marker id="salt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      <text x="4" y="16" fontWeight="600" fill="var(--fg)">1. Înregistrare</text>
      {box(10, 28, 130, "parola p")}
      {box(180, 28, 130, "sare r (nouă)")}
      {arrow("M75 62 L140 88")}
      {arrow("M245 62 L180 88")}
      {box(90, 90, 140, "h(p ‖ r)", "hash")}
      {arrow("M160 124 V148")}
      {box(40, 150, 240, "în tabel: ID, r, s", "db")}

      <line x1="4" y1="206" x2="316" y2="206" stroke="var(--separator-strong)" strokeDasharray="4 6" />
      <text x="4" y="230" fontWeight="600" fill="var(--fg)">2. Verificare</text>
      {box(10, 242, 130, "parola p′")}
      {box(180, 242, 130, "r din tabel")}
      {arrow("M75 276 L140 302")}
      {arrow("M245 276 L180 302")}
      {box(90, 304, 140, "h(p′ ‖ r)", "hash")}
      {arrow("M160 338 V364")}
      {box(60, 366, 200, "egal cu s din tabel?", "db")}
      <text x="160" y="416" textAnchor="middle" fill="var(--fg-muted)">da: acceptă · nu: respinge</text>
    </svg>
  );
}

/* ---------- Offline dictionary attack, unsalted against salted ---------- */

export function DictionaryAttackScene({ salted = false }: { salted?: boolean }) {
  const records = demoRecords(salted);
  const attack = dictionaryAttack(records, DEMO_DICTIONARY);
  const short = records.map((r) => r.verifier.slice(0, 8));
  const count = DEMO_DICTIONARY.length;
  return (
    <Scene
      title={salted ? "Atacul cu dicționar, cu sare" : "Atacul cu dicționar, fără sare"}
      cast={["eva", "bob"]}
      names={{ bob: "Serverul" }}
      beats={[
        {
          caption: salted
            ? `Eva fură tabelul cu săruri: ${DEMO_ACCOUNTS.map((a, i) => `${a.id} (${a.salt}, ${short[i]}…)`).join(", ")}.`
            : `Eva fură tabelul: ${DEMO_ACCOUNTS.map((a, i) => `${a.id} → ${short[i]}…`).join(", ")}.`,
          send: { from: "bob", to: "eva", label: "tabelul" },
        },
        salted
          ? { caption: "Hashurile lui ana și ion diferă, deși parolele sunt identice: sărurile sunt diferite.", say: { who: "eva", text: "Nu văd cine are aceeași parolă." }, focus: ["eva"] }
          : { caption: "ana și ion au același hash. Eva știe că au aceeași parolă, fără să fi calculat nimic.", say: { who: "eva", text: "ana și ion: aceeași parolă." }, focus: ["eva"] },
        {
          caption: salted
            ? `Pentru fiecare cuvânt calculează h(cuvânt ‖ r) cu fiecare dintre cele ${attack.salts} săruri.`
            : `Calculează h(cuvânt) o dată pentru fiecare dintre cele ${count} cuvinte și compară cu toate conturile.`,
          say: { who: "eva", text: salted ? `${count} cuvinte × ${attack.salts} săruri` : `${count} cuvinte, un singur calcul fiecare` },
          focus: ["eva"],
        },
        {
          caption: `Toate cele trei parole sunt găsite după ${attack.hashes} evaluări hash. ${salted ? "Sarea a mărit munca, dar nu a salvat parolele slabe." : "Un singur parcurs al dicționarului ajunge pentru tot tabelul."}`,
          say: { who: "eva", text: DEMO_ACCOUNTS.map((a) => `${a.id}: ${attack.found[a.id]}`).join(", ") },
          focus: ["eva"],
        },
      ]}
    />
  );
}
