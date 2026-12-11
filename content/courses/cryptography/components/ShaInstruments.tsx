"use client";
/**
 * Module 6d (hash-functions), SHA-1 and SHA-2 instruments. Every value comes
 * from ../lib/hash/sha1 and ../lib/hash/sha2 (tested against FIPS vectors and
 * node:crypto); these components only lay it out. The lab message `abc` is not
 * used here: the lab asks students to work it out themselves.
 */
import { useId, useState } from "react";
import { BitGrid } from "@/components/mdx/BitGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { sha1F, sha1K, sha1Trace } from "../lib/hash/sha1";
import { bigSigma0_256, bigSigma1_256, ch32, maj32, sha256Trace, smallSigma0_256, smallSigma1_256 } from "../lib/hash/sha2";
import { hex32, utf8 } from "../lib/hash/words";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const bin32 = (x: number) => (x >>> 0).toString(2).padStart(32, "0");
const REG1 = ["a", "b", "c", "d", "e"];
const REG2 = ["a", "b", "c", "d", "e", "f", "g", "h"];

function WordTable({ words, title, firstRow }: { words: number[]; title: string; firstRow?: number }) {
  const per = 4;
  const rows = Array.from({ length: Math.ceil(words.length / per) }, (_, r) => words.slice(per * r, per * r + per));
  return (
    <div className="my-6 overflow-x-auto rounded-[var(--radius-md)] border border-separator bg-bg-elevated">
      <table className="w-full border-collapse font-mono text-caption">
        <caption className="px-3 py-2 text-left font-sans text-caption font-medium text-fg-muted">{title}</caption>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-separator">
              <th scope="row" className="px-3 py-1.5 text-left font-sans font-medium text-fg-muted">
                W{sub(per * i)}–{sub(per * i + per - 1)}
              </th>
              {r.map((w, j) => {
                const t = per * i + j;
                return (
                  <td key={j} className={"px-3 py-1.5 " + (t < (firstRow ?? 16) ? "text-fg" : "text-accent")}>
                    {hex32(w)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** W₀ … W₇₉ of the first block: the first 16 words are the message, the rest are computed. */
export function Sha1ScheduleTable({ message = "hash" }: { message?: string }) {
  const tr = sha1Trace(utf8(message));
  return <WordTable title={`Cuvintele W₀ … W₇₉ pentru „${message}” (negru: mesajul completat; albastru: calculate)`} words={tr.blocks[0].W} />;
}

/** The expansion rule on W₁₆ … W₁₆₊ₙ₋₁. */
export function Sha1ExpansionSteps({ message = "hash", from = 16, count = 3 }: { message?: string; from?: number; count?: number }) {
  const W = sha1Trace(utf8(message)).blocks[0].W;
  const steps: StepData[] = Array.from({ length: count }, (_, i) => {
    const t = from + i;
    const x = (W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16]) >>> 0;
    return {
      title: `W${sub(t)} din patru cuvinte anterioare`,
      values: { cuvânt: `W${sub(t)} = ${hex32(W[t])}` },
      detail: (
        <>
          XOR între W{sub(t - 3)}, W{sub(t - 8)}, W{sub(t - 14)} și W{sub(t - 16)} dă {hex32(x)}; rotirea la stânga cu 1 poziție dă W{sub(t)} = {hex32(W[t])}. Fără rotire ar ieși {hex32(x)}: așa se calculează SHA-0.
        </>
      ),
      visual: (
        <BitGrid
          group={8}
          wrap={32}
          rows={[
            { label: `W${sub(t - 3)}`, value: bin32(W[t - 3]) },
            { label: `W${sub(t - 8)}`, value: bin32(W[t - 8]), op: "xor" },
            { label: `W${sub(t - 14)}`, value: bin32(W[t - 14]), op: "xor" },
            { label: `W${sub(t - 16)}`, value: bin32(W[t - 16]), op: "xor" },
            { label: "XOR", value: bin32(x), result: true },
            { label: `W${sub(t)}`, value: bin32(W[t]), op: "rol", tone: "accent" },
          ]}
        />
      ),
    };
  });
  return <Stepper title="Extinderea mesajului în SHA-1" steps={steps} />;
}

/** One SHA-1 step t of the first block. */
export function Sha1RoundSteps({ message = "hash", t = 0 }: { message?: string; t?: number }) {
  const s = sha1Trace(utf8(message)).blocks[0].steps[t];
  const [a, b, c, d, e] = s.before;
  const [na, nb, nc, nd, ne] = s.after;
  const reg = (xs: number[]) => xs.map((x, i) => `${REG1[i]} = ${hex32(x)}`).join(", ");
  const steps: StepData[] = [
    { title: "Registrele înainte", values: { a: hex32(a), b: hex32(b), c: hex32(c), d: hex32(d), e: hex32(e) }, detail: <>Pasul {t} pornește de la {reg(s.before)}.</> },
    {
      title: `Funcția f${sub(t)}`,
      values: { f: hex32(s.f) },
      detail: <>Pentru t = {t} funcția este {t < 20 ? "Ch(b, c, d)" : t < 40 || t >= 60 ? "b ⊕ c ⊕ d" : "Maj(b, c, d)"}. Rezultat: {hex32(s.f)}.</>,
      visual: <BitGrid group={8} wrap={32} rows={[{ label: "b", value: bin32(b) }, { label: "c", value: bin32(c) }, { label: "d", value: bin32(d) }, { label: "f", value: bin32(sha1F(t, b, c, d)), result: true, tone: "accent" }]} />,
    },
    {
      title: "Suma de cinci termeni",
      values: { "ROTL⁵(a)": hex32((a << 5 | a >>> 27) >>> 0), K: hex32(sha1K(t)), W: hex32(s.W), temp: hex32(s.temp) },
      detail: <>temp = ROTL⁵(a) + f + e + K{sub(t)} + W{sub(t)} (mod 2³²) = {hex32(s.temp)}. Constanta K este {hex32(s.K)}.</>,
    },
    {
      title: "Deplasarea registrelor",
      values: { a: hex32(na), b: hex32(nb), c: hex32(nc), d: hex32(nd), e: hex32(ne) },
      detail: <>Noul a este temp; b primește vechiul a; c primește ROTL³⁰(b); d primește vechiul c; e primește vechiul d. Rezultat: {reg(s.after)}.</>,
    },
  ];
  return <Stepper title={`SHA-1, pasul t = ${t}`} steps={steps} />;
}

export function Sha256ScheduleTable({ message = "clar" }: { message?: string }) {
  const tr = sha256Trace(utf8(message));
  return <WordTable title={`Cuvintele W₀ … W₆₃ pentru „${message}” (negru: mesajul completat; albastru: calculate)`} words={tr.blocks[0].W} />;
}

/** The expansion rule of SHA-256 on W₁₆ … . */
export function Sha256ExpansionSteps({ message = "clar", from = 16, count = 2 }: { message?: string; from?: number; count?: number }) {
  const W = sha256Trace(utf8(message)).blocks[0].W;
  const steps: StepData[] = Array.from({ length: count }, (_, i) => {
    const t = from + i;
    const s1 = smallSigma1_256(W[t - 2]);
    const s0 = smallSigma0_256(W[t - 15]);
    return {
      title: `W${sub(t)} din patru cuvinte`,
      values: { "σ₁(W)": hex32(s1), "σ₀(W)": hex32(s0), cuvânt: `W${sub(t)} = ${hex32(W[t])}` },
      detail: (
        <>
          W{sub(t)} = σ₁(W{sub(t - 2)}) + W{sub(t - 7)} + σ₀(W{sub(t - 15)}) + W{sub(t - 16)} (mod 2³²) = {hex32(s1)} + {hex32(W[t - 7])} + {hex32(s0)} + {hex32(W[t - 16])} = {hex32(W[t])}. Aici adunarea înlocuiește XOR-ul din SHA-1.
        </>
      ),
    };
  });
  return <Stepper title="Extinderea mesajului în SHA-256" steps={steps} />;
}

/** One SHA-256 round t of the first block, with the registers a…h. */
export function Sha256RoundSteps({ message = "clar", t = 0 }: { message?: string; t?: number }) {
  const s = sha256Trace(utf8(message)).blocks[0].steps[t];
  const [a, b, c, d, e, f, g, h] = s.before;
  const regs = (xs: number[]) => Object.fromEntries(REG2.map((r, i) => [r, hex32(xs[i])]));
  const steps: StepData[] = [
    { title: "Registrele înainte", values: regs(s.before), detail: <>Runda {t} pornește de la cele opt registre a … h.</> },
    {
      title: "T₁ din partea dreaptă",
      values: { "Σ₁(e)": hex32(bigSigma1_256(e)), "Ch(e,f,g)": hex32(ch32(e, f, g)), K: hex32(s.K), W: hex32(s.W), T1: hex32(s.T1) },
      detail: <>T₁ = h + Σ₁(e) + Ch(e, f, g) + K{sub(t)} + W{sub(t)} (mod 2³²) = {hex32(s.T1)}.</>,
      visual: <BitGrid group={8} wrap={32} rows={[{ label: "e", value: bin32(e) }, { label: "f", value: bin32(f) }, { label: "g", value: bin32(g) }, { label: "Ch", value: bin32(ch32(e, f, g)), result: true, tone: "accent" }]} />,
    },
    {
      title: "T₂ din partea stângă",
      values: { "Σ₀(a)": hex32(bigSigma0_256(a)), "Maj(a,b,c)": hex32(maj32(a, b, c)), T2: hex32(s.T2) },
      detail: <>T₂ = Σ₀(a) + Maj(a, b, c) (mod 2³²) = {hex32(s.T2)}.</>,
      visual: <BitGrid group={8} wrap={32} rows={[{ label: "a", value: bin32(a) }, { label: "b", value: bin32(b) }, { label: "c", value: bin32(c) }, { label: "Maj", value: bin32(maj32(a, b, c)), result: true, tone: "accent" }]} />,
    },
    {
      title: "Deplasarea registrelor",
      values: regs(s.after),
      detail: <>Noul a = T₁ + T₂ = {hex32(s.after[0])}, noul e = d + T₁ = {hex32(s.after[4])}. Celelalte șase registre se mută cu o poziție: b ← a, c ← b, d ← c, f ← e, g ← f, h ← g. Doar două cuvinte sunt calculate; restul sunt copii.</>,
    },
  ];
  void d; void h;
  return <Stepper title={`SHA-256, runda t = ${t}`} steps={steps} />;
}

/** Ch and Maj bit by bit on 8-bit words the student chooses. */
export function ChMajInspector({ x: x0 = "B6", y: y0 = "3C", z: z0 = "E1" }: { x?: string; y?: string; z?: string }) {
  const id = useId();
  const [v, setV] = useState({ x: x0, y: y0, z: z0 });
  const num = (s: string) => (/^[0-9a-f]{1,2}$/i.test(s) ? parseInt(s, 16) : null);
  const [x, y, z] = [num(v.x), num(v.y), num(v.z)];
  const ok = x !== null && y !== null && z !== null;
  const b8 = (n: number) => (n & 255).toString(2).padStart(8, "0");
  const field = (k: "x" | "y" | "z") => (
    <label key={k} htmlFor={`${id}-${k}`} className="grid gap-1.5">
      <span className="text-caption font-medium text-fg-muted">{k} (2 cifre hex)</span>
      <input
        id={`${id}-${k}`}
        value={v[k]}
        maxLength={2}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
        className="min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 font-mono text-[1rem] text-fg uppercase outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
      />
    </label>
  );
  const ch = ok ? ch32(x, y, z) & 255 : 0;
  const maj = ok ? maj32(x, y, z) & 255 : 0;
  return (
    <div className="my-6 grid gap-4 rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-4">
      <div className="grid grid-cols-3 gap-3">{(["x", "y", "z"] as const).map(field)}</div>
      {ok ? (
        <>
          <BitGrid
            title="Ch(x, y, z): unde x are 1 se ia bitul din y, unde x are 0 se ia bitul din z"
            rows={[
              { label: "x", value: b8(x) },
              { label: "y", value: b8(y) },
              { label: "z", value: b8(z) },
              { label: "Ch", value: b8(ch), result: true, tone: "accent" },
            ]}
          />
          <BitGrid
            title="Maj(x, y, z): bitul care apare de cel puțin două ori"
            rows={[
              { label: "x", value: b8(x) },
              { label: "y", value: b8(y) },
              { label: "z", value: b8(z) },
              { label: "Maj", value: b8(maj), result: true, tone: "success" },
            ]}
          />
          <p className="text-caption text-fg-muted">
            Ch = {ch.toString(16).toUpperCase().padStart(2, "0")}, Maj = {maj.toString(16).toUpperCase().padStart(2, "0")}. SHA-256 aplică aceleași reguli pe 32 de biți.
          </p>
        </>
      ) : (
        <p className="text-caption text-danger">Scrie fiecare cuvânt ca una sau două cifre hexazecimale (0–9, A–F).</p>
      )}
    </div>
  );
}
