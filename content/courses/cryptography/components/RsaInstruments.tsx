/**
 * Module 5 (public-key), lessons rsa and modular-exponentiation. Every value
 * comes from ../lib/pk/rsa and ../lib/pk/square-multiply (tested); these
 * components only lay them out.
 */
import type { ReactNode } from "react";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { formatBigIntRo } from "../lib/format";
import { encodeDigits, encrypt, generateKey } from "../lib/pk/rsa";
import { squareMultiply, type SquareMultiplyTrace } from "../lib/pk/square-multiply";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
/** Groups thousands from five digits up, as in the lesson text: 1234, but 12 007. */
const ro = (n: bigint) => (n < 10000n ? String(n) : formatBigIntRo(n).replace(/ /g, "\u00a0"));

/* ---------- RSA ---------- */

/** Key generation, step by step, for small primes. */
export function RsaKeySteps({ p, q, e, title }: { p: number; q: number; e: number; title?: string }) {
  const k = generateKey(BigInt(p), BigInt(q), BigInt(e));
  const [P, Q, E, n, phi, d] = [k.p, k.q, k.e, k.n, k.phi, k.d].map(ro);
  const steps: StepData[] = [
    { title: `Alegi primele p = ${P} și q = ${Q}`, values: { rezultat: `${P}; ${Q}`, "cine îl știe": "doar Bob" }, detail: "Două numere prime diferite, alese la întâmplare. În practică au câte 1024 de biți sau mai mult." },
    { title: `n = p · q = ${n}`, values: { rezultat: n, "cine îl știe": "toată lumea" }, detail: `${P} · ${Q} = ${n}. Toate calculele cu mesaje se fac modulo n.` },
    { title: `φ(n) = (p − 1)(q − 1) = ${phi}`, values: { rezultat: phi, "cine îl știe": "doar Bob" }, detail: `${ro(k.p - 1n)} · ${ro(k.q - 1n)} = ${phi}. Ca să-l calculezi ai nevoie de p și q, nu doar de n.` },
    { title: `Alegi e = ${E}`, values: { rezultat: E, "cine îl știe": "toată lumea" }, detail: `1 < ${E} < ${phi} și cmmdc(${E}, ${phi}) = 1, deci e are invers modulo φ(n).` },
    { title: `d = e⁻¹ mod φ(n) = ${d}`, values: { rezultat: d, "cine îl știe": "doar Bob" }, detail: `Verificare: ${E} · ${d} = ${ro(k.e * k.d)} = ${ro((k.e * k.d - 1n) / k.phi)} · ${phi} + 1.` },
  ];
  return <Stepper title={title ?? "Generarea cheilor RSA"} steps={steps} />;
}

/** Exemplul 1.4.1 as one picture: keys on Bob's side, Alice encrypts, Eva watches the channel. */
export function RsaFlow() {
  const k = generateKey(397n, 401n, 343n);
  const digits = encodeDigits("No", "A00");
  const c = encrypt(k, BigInt(digits));
  const line = { fill: "none", stroke: "var(--fg-muted)", strokeWidth: 1.4, markerEnd: "url(#rsa-arrow)" };
  const box = (x: number, y: number, rows: ReactNode[], tone: "plain" | "public" | "secret" | "msg" = "plain") => {
    const [fill, stroke, color] = {
      plain: ["var(--bg)", "var(--fg-muted)", "var(--fg)"],
      public: ["var(--accent-soft)", "var(--accent)", "var(--accent)"],
      secret: ["var(--warn-soft)", "var(--warn)", "var(--warn)"],
      msg: ["var(--success-soft)", "var(--success)", "var(--success)"],
    }[tone];
    return (
      <g>
        <rect x={x} y={y} width={156} height={14 + 20 * rows.length} rx={7} fill={fill} stroke={stroke} strokeWidth={1.4} />
        {rows.map((r, i) => (
          <text key={i} x={x + 78} y={y + 22 + 20 * i} textAnchor="middle" fontSize={14.5} fontWeight={500} fill={color}>
            {r}
          </text>
        ))}
      </g>
    );
  };
  const note = (x: number, y: number, s: string) => (
    <text x={x} y={y} textAnchor="middle" fontSize={13.5} fill="var(--fg-muted)">
      {s}
    </text>
  );
  const head = (x: number, s: string) => (
    <text x={x} y={16} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--fg)">
      {s}
    </text>
  );
  return (
    <svg viewBox="0 0 420 356" width={520} role="presentation" fontFamily="var(--font-sans)">
      <defs>
        <marker id="rsa-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      {head(80, "Alice")}
      {head(340, "Bob")}

      {box(262, 28, [`p = ${k.p}, q = ${k.q}`, `φ(n) = ${ro(k.phi)}`], "secret")}
      {box(2, 28, [`n = ${ro(k.n)}`, `e = ${k.e}`], "public")}
      <path d="M262 55H161" {...line} />
      {note(210, 46, "publică")}

      {box(262, 116, [`d = ${ro(k.d)}`], "secret")}
      <path d="M340 82V113" {...line} />
      <path d="M80 82V189" {...line} />
      <path d="M340 150V189" {...line} />

      {box(2, 192, [<>c = mᵉ mod n</>])}
      {box(262, 192, [<>m = cᵈ mod n</>])}
      <path d="M158 209H259" {...line} />
      {note(210, 200, `c = ${ro(c)}`)}

      {box(2, 280, ["„No”", `m = ${digits}`], "msg")}
      {box(262, 280, [`m = ${digits}`, "„No”"], "msg")}
      <path d="M80 280V229" {...line} />
      <path d="M340 226V277" {...line} />

      <path d="M210 215V252" fill="none" stroke="var(--danger)" strokeWidth={1.4} strokeDasharray="4 4" />
      <text x={210} y={270} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--danger)">
        Eva
      </text>
      {note(210, 290, "știe n, e, c")}
    </svg>
  );
}

/* ---------- Square and multiply ---------- */

/** The bits from the least significant, with A under each; the factors already used are green. */
function PowerStrip({ t, at }: { t: SquareMultiplyTrace; at: number }) {
  return (
    <div className="flex w-full flex-wrap gap-2 p-1">
      {t.rows.map((r) => {
        const seen = r.i <= at;
        const tone = !seen
          ? "border-dashed border-separator text-fg-muted"
          : r.bit
            ? "border-success bg-success-soft text-success"
            : "border-separator-strong bg-bg text-fg-muted";
        return (
          <div key={r.i} className={`grid min-w-14 justify-items-center rounded-[var(--radius-sm)] border px-1.5 py-1 tabular-nums ${tone} ${r.i === at ? "outline-2 outline-offset-1 outline-accent" : ""}`}>
            <span className="text-caption">k{sub(r.i)} = {r.bit}</span>
            <span className="font-mono text-[0.95rem] font-medium">{seen ? ro(r.A) : "?"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** a^k mod n with the professor's algorithm (T-ro p. 86): one step per bit, least significant first. */
export function SquareMultiplySteps({ a, k, n, title }: { a: number; k: number; n: number; title?: string }) {
  const t = squareMultiply(BigInt(a), BigInt(k), BigInt(n));
  const N = ro(t.n);
  const steps: StepData[] = t.rows.map((r, j) => {
    const prev = t.rows[j - 1];
    const square = prev ? `A = ${ro(prev.A)}² mod ${N} = ${ro(r.A)}.` : `A = a = ${ro(r.A)}, fără ridicare la pătrat.`;
    const first = r.bit === 1 && !t.rows.slice(0, j).some((x) => x.bit);
    const multiply = !r.bit
      ? `Bitul este 0, deci b rămâne ${ro(r.b)}.`
      : first
        ? `Este primul bit 1, deci b = A = ${ro(r.b)}.`
        : `Bitul este 1, deci b = ${ro(r.A)} · ${ro(prev.b)} mod ${N} = ${ro(r.b)}.`;
    return {
      title: `i = ${r.i}: ${r.bit ? (first ? "copiezi A în b" : "înmulțești") : "b nu se schimbă"}`,
      values: { i: String(r.i), "kᵢ": String(r.bit), A: ro(r.A), b: ro(r.b) },
      detail: `${square} ${multiply}`,
      visual: <PowerStrip t={t} at={r.i} />,
    };
  });
  return <Stepper title={title ?? `Square-and-multiply: a = ${ro(t.a)}, k = ${ro(t.k)}, n = ${N}`} steps={steps} />;
}
