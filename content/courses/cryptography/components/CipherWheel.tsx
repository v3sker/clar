"use client";
import { useId, useState } from "react";
import { LATIN, lettersOnly } from "../lib/classical/alphabet";
import { gcd, modInverse } from "../lib/classical/modular";
import { affineAlphabet, affineCollisions, affineEncrypt } from "../lib/classical/substitution";

const R_OUT = 118;
const R_IN = 86;
const C = 150;

/**
 * Caesar / affine wheel (module 2): the outer ring is the plain alphabet, the
 * inner ring shows E(x) = (a·x + b) mod 26 under each letter. With a = 1 it
 * is a Caesar wheel and the inner ring turns; with gcd(a, 26) ≠ 1 the ring
 * repeats letters and the collisions are listed. Logic: ../lib/classical.
 */
export function CipherWheel({ a: a0 = 1, b: b0 = 3, text: t0 = "PRIMAVARA", lockA = false }: { a?: number; b?: number; text?: string; lockA?: boolean }) {
  const id = useId();
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  const [text, setText] = useState(t0);
  const [focus, setFocus] = useState<number | null>(null);
  const valid = gcd(a, 26) === 1;
  const alpha = affineAlphabet(a, b);
  const plain = lettersOnly(text);
  const inv = modInverse(a, 26);
  const collisions = valid ? [] : [...affineCollisions(a, b)].slice(0, 4);
  const angle = (i: number) => ((i * 360) / 26 - 90) * (Math.PI / 180);
  const pt = (r: number, i: number) => [C + r * Math.cos(angle(i)), C + r * Math.sin(angle(i))];
  const used = new Set([...plain].map((ch) => LATIN.indexOf(ch)));

  return (
    <section aria-labelledby={`${id}-t`} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-t`} className="text-headline m-0 font-semibold text-fg">
          Roata cifrului {a === 1 ? "Caesar" : "afin"}
        </h3>
        <p className="text-caption mt-1 text-fg-muted">
          Inelul exterior: litera clară x. Inelul interior: E(x) = ({a}·x + {b}) mod 26.
        </p>
      </header>
      <div className="flex flex-col items-center gap-4 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
        <svg viewBox="0 0 300 300" width="100%" style={{ maxWidth: 300 }} role="img" aria-label={`Roata: alfabetul clar peste alfabetul criptat ${alpha}`}>
          <circle cx={C} cy={C} r={R_OUT + 16} fill="var(--bg-sunken)" stroke="var(--separator)" />
          <circle cx={C} cy={C} r={R_IN + 14} fill="var(--bg)" stroke="var(--separator)" />
          {[...LATIN].map((ch, i) => {
            const [x, y] = pt(R_OUT, i);
            const [x2, y2] = pt(R_IN, i);
            const hot = focus === i || (focus === null && used.has(i));
            return (
              <g key={ch} onMouseEnter={() => setFocus(i)} onMouseLeave={() => setFocus(null)}>
                <text x={x} y={y + 5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="14" fill={hot ? "var(--fg)" : "var(--fg-muted)"} fontWeight={hot ? 700 : 400}>
                  {ch}
                </text>
                <text x={x2} y={y2 + 5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="14" fill={hot ? "var(--accent)" : "var(--fg-subtle)"} fontWeight={hot ? 700 : 400}>
                  {alpha[i]}
                </text>
              </g>
            );
          })}
          <text x={C} y={C - 4} textAnchor="middle" fontSize="13" fill="var(--fg-muted)">
            a = {a}, b = {b}
          </text>
          <text x={C} y={C + 14} textAnchor="middle" fontSize="12" fill={valid ? "var(--success)" : "var(--danger)"}>
            {valid ? `a⁻¹ = ${inv}` : "a nu e inversabil"}
          </text>
        </svg>

        <div className="grid w-full gap-3 sm:max-w-[17rem]">
          {!lockA && (
            <label className="grid gap-1.5">
              <span className="text-caption font-medium text-fg-muted">Multiplicatorul a</span>
              <select
                value={a}
                onChange={(e) => setA(Number(e.target.value))}
                className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 text-[1rem] text-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {Array.from({ length: 25 }, (_, i) => i + 1).map((v) => (
                  <option key={v} value={v}>
                    {v}
                    {gcd(v, 26) === 1 ? "" : " (nevalid)"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-b`} className="text-caption flex justify-between font-medium text-fg-muted">
              <span>{a === 1 ? "Deplasarea k = b" : "Deplasarea b"}</span>
              <span className="font-mono text-fg tabular-nums">{b}</span>
            </label>
            <input id={`${id}-b`} type="range" min={0} max={25} value={b} onChange={(e) => setB(Number(e.target.value))} className="stepper-slider min-h-11 w-full" />
          </div>
          <label className="grid gap-1.5">
            <span className="text-caption font-medium text-fg-muted">Text clar</span>
            <input
              type="text"
              value={text}
              maxLength={40}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setText(e.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 font-mono text-[1rem] text-fg uppercase outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
            />
          </label>
          <p className="m-0 font-mono text-[1rem] break-all text-fg" aria-live="polite">
            {plain ? affineEncrypt(plain, a, b) : "—"}
          </p>
          {!valid && (
            <p className="text-caption m-0 text-danger">
              cmmdc({a}, 26) = {gcd(a, 26)}. Coliziuni: {collisions.map(([y, xs]) => `${xs.join(", ")} → ${y}`).join("; ")}
              {collisions.length ? "; …" : ""}. Decriptarea unică e imposibilă.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
