"use client";
import { useId, useMemo, useState } from "react";
import { RICHELIEU_HOLES, RICHELIEU_TABLE, coverage, orientations, type Cell } from "../lib/classical/cardano";

const N = 6;
const S = 40; // cell size in SVG units
const PAD = 6;

function key(c: Cell) {
  return `${c[0]},${c[1]}`;
}

/**
 * The rotating Cardano grille (module 2, Tema 2 slides 20–24). The card turns
 * 90° clockwise; the letters under its holes are read row by row. In "your
 * card" mode the student punches holes and sees whether the four
 * orientations cover every cell exactly once. All logic: ../lib/classical/cardano.
 */
export function CardanoGrille() {
  const id = useId();
  const [mode, setMode] = useState<"example" | "own">("example");
  const [turns, setTurns] = useState(0); // cumulative quarter turns, for a continuous rotation
  const [own, setOwn] = useState<Cell[]>([[0, 0], [0, 4], [1, 2], [2, 4], [3, 1], [3, 3], [4, 0], [4, 5], [5, 2]]);
  const holes = mode === "example" ? RICHELIEU_HOLES : own;
  const k = ((turns % 4) + 4) % 4;
  const orients = useMemo(() => orientations(holes, N), [holes]);
  const cov = useMemo(() => coverage(holes, N), [holes]);
  const valid = cov.every((r) => r.every((v) => v === 1));
  const table = RICHELIEU_TABLE;
  const groups = orients.map((o) => o.map(([r, c]) => table[r * N + c]).join(""));
  const visible = new Set(orients[k].map(key));
  const size = N * S + 2 * PAD;

  const toggle = (c: Cell) => {
    if (mode !== "own") return;
    setTurns(0);
    setOwn((h) => (h.some((x) => key(x) === key(c)) ? h.filter((x) => key(x) !== key(c)) : [...h, c]));
  };

  return (
    <section aria-labelledby={`${id}-t`} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-t`} className="text-headline m-0 font-semibold text-fg">
          Grila Cardano rotativă
        </h3>
        <p className="text-caption mt-1 text-fg-muted">
          {mode === "example"
            ? "Cartonul Richelieu peste tabloul cu textul EMINESCU A FOST UN MARE POET NATIONAL. Rotește-l și citește literele din găuri."
            : "Apasă pe celule ca să faci sau să astupi o gaură. O grilă bună acoperă fiecare celulă exact o dată în cele patru poziții."}
        </p>
        <div role="group" aria-label="Mod" className="mt-3 grid grid-cols-2 gap-1 rounded-[var(--radius-sm)] bg-bg-sunken p-1">
          {(["example", "own"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setTurns(0);
              }}
              className={`pressable min-h-11 rounded-[calc(var(--radius-sm)-2px)] text-[0.9375rem] transition-colors duration-200 outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent ${
                mode === m ? "bg-bg-elevated text-fg shadow-[var(--shadow-sm)]" : "text-fg-muted"
              }`}
            >
              {m === "example" ? "Exemplul din curs" : "Grila ta"}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-col items-center gap-4 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width="100%"
          style={{ maxWidth: 280 }}
          role="img"
          aria-label={`Tablou 6×6, cartonul în poziția ${k + 1}; prin găuri se văd: ${groups[k].replace(/_/g, "␣")}`}
        >
          {/* the table */}
          {[...table].map((ch, i) => {
            const r = Math.floor(i / N);
            const c = i % N;
            const seen = visible.has(`${r},${c}`);
            return (
              <g key={i} onClick={() => toggle([r, c])} style={{ cursor: mode === "own" ? "pointer" : undefined }}>
                <rect x={PAD + c * S} y={PAD + r * S} width={S} height={S} fill="var(--bg)" stroke="var(--separator-strong)" />
                <text
                  x={PAD + c * S + S / 2}
                  y={PAD + r * S + S / 2 + 6}
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="17"
                  fontWeight={seen ? 700 : 400}
                  fill={seen ? "var(--accent)" : "var(--fg-subtle)"}
                >
                  {ch === "_" ? "␣" : ch}
                </text>
              </g>
            );
          })}
          {/* the card, rotating around the centre */}
          <g
            style={{
              transform: `rotate(${turns * 90}deg)`,
              transformOrigin: `${size / 2}px ${size / 2}px`,
              transition: "transform var(--dur-spring, 450ms) var(--ease-spring, ease-out)",
              pointerEvents: "none",
            }}
            className="motion-reduce:!transition-none"
          >
            <path
              fillRule="evenodd"
              fill="var(--fg)"
              fillOpacity={0.78}
              d={
                `M${PAD} ${PAD}h${N * S}v${N * S}h${-N * S}z ` +
                holes.map(([r, c]) => `M${PAD + c * S + 4} ${PAD + r * S + 4}h${S - 8}v${S - 8}h${-(S - 8)}z`).join(" ")
              }
            />
            <circle cx={PAD + 10} cy={PAD + 10} r={4} fill="var(--bg)" />
          </g>
        </svg>

        <div className="grid w-full gap-3 sm:max-w-[16rem]">
          <button
            type="button"
            onClick={() => setTurns((t) => t + 1)}
            className="pressable min-h-11 rounded-[var(--radius-sm)] bg-accent px-4 text-[1rem] font-medium text-accent-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
          >
            Rotește 90° în sensul acelor de ceasornic
          </button>
          <ol className="grid gap-1.5 font-mono text-[0.9375rem]" aria-live="polite">
            {groups.map((g, i) => (
              <li key={i} className={`flex justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 ${i === k ? "bg-accent-soft text-fg" : "text-fg-muted"}`}>
                <span className="font-sans text-[0.875rem]">Poziția {i + 1}</span>
                <span>{g.replace(/_/g, "␣")}</span>
              </li>
            ))}
          </ol>
          {mode === "own" && (
            <p className={`text-caption m-0 ${valid ? "text-success" : "text-danger"}`}>
              {valid
                ? "Grilă validă: fiecare celulă apare exact o dată."
                : `Grilă nevalidă: ${holes.length} găuri (trebuie 9), ${cov.flat().filter((v) => v === 0).length} celule nu sunt acoperite niciodată, ${cov.flat().filter((v) => v > 1).length} sunt acoperite de mai multe ori.`}
            </p>
          )}
        </div>
      </div>
      <p className="text-caption border-t border-separator px-4 py-2.5 text-fg-muted sm:px-5">
        Textul criptat este concatenarea celor patru grupuri{mode === "own" && !valid ? ", dar numai pentru o grilă validă" : ""}: <span className="font-mono text-fg">{(mode === "example" || valid) ? groups.join("").replace(/_/g, "␣") : "—"}</span>
      </p>
    </section>
  );
}
