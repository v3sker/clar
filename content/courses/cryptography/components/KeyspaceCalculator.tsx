"use client";
import { useId, useState, type ReactNode } from "react";
import { averageTries, keySpaceBits, keySpaceSize, minLengthForBits, secondsFor } from "../lib/keyspace";
import { formatBigIntRo, formatDurationRo, formatNumberRo, scientificRo } from "../lib/format";

const ALPHABETS = [
  { size: 2, label: "2 simboluri (biți: 0 și 1)" },
  { size: 10, label: "10 cifre (0–9)" },
  { size: 26, label: "26 de litere mici (a–z)" },
  { size: 52, label: "52 de litere mici și mari" },
  { size: 62, label: "62 de litere și cifre" },
  { size: 95, label: "95 de caractere ASCII tipăribile" },
  { size: 256, label: "256 de valori (un octet)" },
] as const;

const RATES = [
  { rate: 1e3, label: "10³" },
  { rate: 1e6, label: "10⁶" },
  { rate: 1e9, label: "10⁹" },
  { rate: 1e12, label: "10¹²" },
] as const;

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) => String(n).replace(/./g, (c) => SUP[c] ?? c);

/** Exact below 10^15, otherwise m · 10^e. */
function Big({ n }: { n: bigint }) {
  if (n < 10n ** 15n) return <>{formatBigIntRo(n)}</>;
  const { mantissa, exp } = scientificRo(n);
  return (
    <>
      ≈ {mantissa} · 10{sup(exp)}
    </>
  );
}

function Row({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-separator py-2.5 first:border-t-0">
      <dt className="text-[0.9375rem] text-fg-muted">{label}</dt>
      <dd className={`text-right font-mono tabular-nums ${strong ? "font-semibold text-fg" : "text-fg"}`}>{children}</dd>
    </div>
  );
}

/**
 * Key-space and brute-force calculator (module 1, slides 48 and 110–111).
 * |K| = a^ℓ, log₂|K| = ℓ·log₂ a, worst case N tries, average (N + 1)/2,
 * time = tries / rate. All arithmetic lives in ../lib (tested).
 */
export function KeyspaceCalculator({
  alphabet: initialAlphabet = 26,
  length: initialLength = 8,
  rate: initialRate = 1e9,
  maxLength = 64,
}: {
  alphabet?: number;
  length?: number;
  rate?: number;
  maxLength?: number;
}) {
  const id = useId();
  const [alphabet, setAlphabet] = useState(initialAlphabet);
  const [length, setLength] = useState(Math.min(initialLength, maxLength));
  const [rate, setRate] = useState(initialRate);

  const n = keySpaceSize(alphabet, length);
  const bits = keySpaceBits(alphabet, length);
  const worst = formatDurationRo(secondsFor(n, rate));
  const average = formatDurationRo(averageTries(n) / rate);
  const min128 = minLengthForBits(alphabet, 128);
  const rateLabel = RATES.find((r) => r.rate === rate)?.label ?? formatNumberRo(rate);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]"
    >
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-title`} className="text-headline m-0 font-semibold text-fg">
          Calculator: spațiul cheilor și forța brută
        </h3>
        <p className="text-caption mt-1 text-fg-muted">Alegi alfabetul, lungimea cheii și viteza atacatorului.</p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 sm:px-5">
        <label className="grid gap-1.5">
          <span className="text-caption font-medium text-fg-muted">Alfabetul (a)</span>
          <select
            value={alphabet}
            onChange={(e) => setAlphabet(Number(e.target.value))}
            className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 text-[1rem] text-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {ALPHABETS.map((a) => (
              <option key={a.size} value={a.size}>
                {a.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-1.5">
          <label htmlFor={`${id}-len`} className="text-caption flex justify-between font-medium text-fg-muted">
            <span>Lungimea (ℓ)</span>
            <span className="font-mono text-fg tabular-nums">{length}</span>
          </label>
          <input
            id={`${id}-len`}
            type="range"
            min={1}
            max={maxLength}
            step={1}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            aria-valuetext={`${length} simboluri`}
            className="stepper-slider min-h-11 w-full"
          />
        </div>

        <fieldset className="grid gap-1.5">
          <legend className="text-caption mb-1.5 font-medium text-fg-muted">Viteza atacatorului (chei pe secundă)</legend>
          <div className="grid grid-cols-4 gap-1 rounded-[var(--radius-sm)] bg-bg-sunken p-1">
            {RATES.map((r) => {
              const on = r.rate === rate;
              return (
                <button
                  key={r.rate}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setRate(r.rate)}
                  className={`pressable min-h-11 rounded-[calc(var(--radius-sm)-2px)] font-mono text-[0.9375rem] tabular-nums transition-colors duration-200 ease-[var(--ease-out)] outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent ${
                    on ? "bg-bg-elevated text-fg shadow-[var(--shadow-sm)]" : "text-fg-muted"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <dl className="border-t border-separator bg-bg-sunken px-4 py-1.5 sm:px-5" aria-live="polite">
        <Row label={<>Spațiul cheilor |K| = {alphabet}{sup(length)}</>} strong>
          <Big n={n} />
        </Row>
        <Row label="În biți: ℓ · log₂ a">{formatNumberRo(bits, 2)} biți</Row>
        <Row label="Încercări în cel mai rău caz (N)">
          <Big n={n} />
        </Row>
        <Row label="Încercări în medie, (N + 1)/2">
          {n < 10n ** 15n ? formatNumberRo(averageTries(n), 1) : <Big n={(n + 1n) / 2n} />}
        </Row>
        <Row label={<>Timp în cel mai rău caz, la {rateLabel} chei/s</>} strong>
          {worst}
        </Row>
        <Row label="Timp în medie">{average}</Row>
        <Row label={<>Lungimea minimă pentru 2¹²⁸ chei cu acest alfabet</>}>ℓ ≥ {min128}</Row>
      </dl>
      <p className="text-caption border-t border-separator px-4 py-2.5 text-fg-muted sm:px-5">
        Un an = 365 de zile. Viteza e o ipoteză pe care o alegi tu, nu măsurătoarea unui calculator anume.
      </p>
    </section>
  );
}
