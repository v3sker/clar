"use client";
import { useId, useState } from "react";
import { BitGrid } from "@/components/mdx/BitGrid";
import { Ct } from "@/components/mdx/Math";
import { caesarEncrypt, diffPositions, lettersOnly } from "../lib/caesar";
import { bitDistance, sha256, toBin } from "../lib/sha256";

/** Bits shown in the grid; the count below covers all 256. */
const SHOWN_BITS = 64;

type Range = [number, number];
const ranges = (idx: number[]): Range[] => idx.map((i) => [i, i]);
const enc = (s: string) => new TextEncoder().encode(s);

function Field({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label htmlFor={id} className="grid gap-1.5">
      <span className="text-caption font-medium text-fg-muted">{label}</span>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={60}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 font-mono text-[1rem] text-fg uppercase outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
      />
    </label>
  );
}

/**
 * Two messages that differ a little, side by side under Caesar (k = 3) and
 * under SHA-256: Caesar changes only the letters you changed (no diffusion),
 * SHA-256 changes about half of its 256 output bits (avalanche).
 */
export function AvalancheDemo({ a: initialA = "MAINE DIN NOU LA STUDII", b: initialB = "MAINE DIN NOU LA STUDIU", k = 3 }: { a?: string; b?: string; k?: number }) {
  const id = useId();
  const [a, setA] = useState(initialA);
  const [b, setB] = useState(initialB);
  const A = a.toUpperCase();
  const B = b.toUpperCase();

  const inDiff = diffPositions(A, B).length;
  // Ct ignores spaces, so the Caesar row shows letters only (as on slide 74).
  const ca = caesarEncrypt(lettersOnly(A), k);
  const cb = caesarEncrypt(lettersOnly(B), k);
  const caesarDiff = diffPositions(ca, cb);

  const ha = sha256(enc(A));
  const hb = sha256(enc(B));
  const binA = toBin(ha).slice(0, SHOWN_BITS);
  const binB = toBin(hb).slice(0, SHOWN_BITS);
  const shownDiff = diffPositions(binA, binB).length;
  const bits = bitDistance(ha, hb);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]"
    >
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-title`} className="text-headline m-0 font-semibold text-fg">
          Schimbi puțin la intrare. Cât se schimbă la ieșire?
        </h3>
        <p className="text-caption mt-1 text-fg-muted">Modifică o literă în al doilea mesaj. Pozițiile diferite sunt marcate.</p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
        <Field id={`${id}-a`} label="Mesajul 1" value={a} onChange={setA} />
        <Field id={`${id}-b`} label="Mesajul 2" value={b} onChange={setB} />
      </div>
      <p className="text-caption px-4 pb-3 text-fg-muted sm:px-5" aria-live="polite">
        Mesajele diferă în {inDiff} {inDiff === 1 ? "poziție" : "poziții"}.
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-separator bg-bg-sunken px-4 py-4 sm:px-5" aria-live="polite">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 [&_[data-ct]]:my-0">
          <h4 className="m-0 text-[0.9375rem] font-semibold text-fg">Cifrul Caesar, k = {k}</h4>
          <Ct block value={ca} />
          <Ct block value={cb} highlight={ranges(caesarDiff)} />
          <p className="text-caption text-fg-muted">
            Se schimbă {caesarDiff.length} {caesarDiff.length === 1 ? "literă" : "litere"} din {cb.length}, în aceleași poziții ca în textul clar.
          </p>
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 [&_[data-ct]]:my-0">
          <h4 className="m-0 text-[0.9375rem] font-semibold text-fg">SHA-256, primii {SHOWN_BITS} de biți</h4>
          <BitGrid
            wrap={16}
            rows={[
              { label: "H(1)", value: binA },
              { label: "H(2)", value: binB },
            ]}
            diff={["H(1)", "H(2)"]}
          />
          <p className="text-caption text-fg-muted">
            Aici diferă {shownDiff} din {SHOWN_BITS} de biți. Pe toată ieșirea se schimbă{" "}
            <span className="font-semibold text-fg tabular-nums">{bits}</span> biți din 256.
          </p>
        </div>
      </div>
    </section>
  );
}
