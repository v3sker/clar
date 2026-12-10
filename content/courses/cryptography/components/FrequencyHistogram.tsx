"use client";
import { useId, useState } from "react";
import { LATIN, lettersOnly } from "../lib/classical/alphabet";
import { caesarDecrypt, caesarEncrypt } from "../lib/classical/substitution";
import { crackCaesar, letterCounts, referenceProfile } from "../lib/classical/frequency";

const W = 26 * 14;
const H = 120;

function Bars({ counts, compare, label }: { counts: number[]; compare?: number[]; label: string }) {
  const total = counts.reduce((s, x) => s + x, 0) || 1;
  const rel = counts.map((x) => x / total);
  const max = Math.max(...rel, ...(compare ?? []), 0.01);
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} width="100%" role="img" aria-label={label}>
      {rel.map((f, i) => {
        const h = (f / max) * H;
        const g = compare ? (compare[i] / max) * H : 0;
        return (
          <g key={i}>
            {compare && <rect x={i * 14 + 1} y={H - g} width={12} height={g} fill="none" stroke="var(--fg-subtle)" strokeDasharray="2 2" />}
            <rect x={i * 14 + 2} y={H - h} width={10} height={h} rx={2} fill="var(--accent)" style={{ transition: "y 300ms var(--ease-out), height 300ms var(--ease-out)" }} />
            <text x={i * 14 + 7} y={H + 14} textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-muted)">
              {LATIN[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Letter-frequency histogram with a crack-the-shift demo (module 2). The
 * ciphertext histogram (bars) against the reference profile (dashed),
 * computed from an original Romanian paragraph in ../lib/classical/frequency.
 * Move the shift until the bars sit in the dashed outlines.
 */
export function FrequencyHistogram({ text: t0 = "Mâine dimineață plecăm spre munte cu toată echipa de la facultate", secret = 11 }: { text?: string; secret?: number }) {
  const id = useId();
  const [text, setText] = useState(t0);
  const [guess, setGuess] = useState(0);
  const plain = lettersOnly(text);
  const cipher = caesarEncrypt(plain, secret);
  const trial = caesarDecrypt(cipher, guess);
  const best = cipher ? crackCaesar(cipher)[0] : null;
  const profile = referenceProfile();

  return (
    <section aria-labelledby={`${id}-t`} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-t`} className="text-headline m-0 font-semibold text-fg">
          Histograma frecvențelor: sparge deplasarea
        </h3>
        <p className="text-caption mt-1 text-fg-muted">
          Textul tău e criptat cu Caesar, cu o cheie pe care nu o vezi. Barele: literele după decriptarea cu deplasarea ta. Conturul punctat: profilul textului de referință.
        </p>
      </header>
      <div className="grid gap-4 px-4 py-4 sm:px-5">
        <label className="grid gap-1.5">
          <span className="text-caption font-medium text-fg-muted">Text clar (ascuns de Eva)</span>
          <input
            type="text"
            value={text}
            maxLength={200}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 text-[1rem] text-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
        <p className="m-0 font-mono text-[0.9375rem] break-all text-fg-muted">Text criptat: {cipher || "—"}</p>
        <Bars counts={letterCounts(trial)} compare={profile} label={`Histograma textului decriptat cu deplasarea ${guess}`} />
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-s`} className="text-caption flex justify-between font-medium text-fg-muted">
            <span>Deplasarea încercată</span>
            <span className="font-mono text-fg tabular-nums">{guess}</span>
          </label>
          <input id={`${id}-s`} type="range" min={0} max={25} value={guess} onChange={(e) => setGuess(Number(e.target.value))} className="stepper-slider min-h-11 w-full" />
        </div>
        <p className="m-0 font-mono text-[1rem] break-all text-fg" aria-live="polite">
          {trial || "—"}
        </p>
      </div>
      <p className="text-caption border-t border-separator px-4 py-2.5 text-fg-muted sm:px-5">
        Scorul de potrivire (Σ număr · frecvență de referință) alege deplasarea {best ? best.shift : "—"}
        {best && guess === best.shift ? ": exact cea pe care ai găsit-o." : "."} Cu un text de câteva cuvinte scorul poate greși; cu cât textul e mai lung, cu atât histograma seamănă mai bine cu profilul.
      </p>
    </section>
  );
}
