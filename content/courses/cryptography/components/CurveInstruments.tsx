"use client";
/**
 * Module 5e (gap lessons on Elgamal and elliptic curves). Every value comes
 * from ../lib/pk/elgamal and ../lib/pk/curve (tested); these components only
 * draw it. Props are plain numbers so MDX can pass them.
 */
import { useId, useState, type ReactNode } from "react";
import { Scene } from "@/components/mdx/Scene";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { modPow } from "../lib/pk/arith";
import {
  addTrace, curve, decodePoint, ecElgamalDecrypt, ecElgamalEncrypt, encodeTrace, multiply, multiplyTrace, mvDecrypt, mvEncrypt, negate,
  points, pt, samePoint, showPoint, type Affine, type Curve, type Point,
} from "../lib/pk/curve";
import { decrypt, encrypt, publicKey } from "../lib/pk/elgamal";

type Pair = [number, number];
const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number | bigint) => [...String(n)].map((c) => SUPER[+c]).join("");
const big = BigInt;

// ─── Classical Elgamal ──────────────────────────────────────────────────────

/** The powers α^x mod p as a scatter plot: they jump around with no visible order. */
export function PowerScatter({ p, alpha, mark }: { p: number; alpha: number; mark?: number }) {
  const W = 460, H = 320, L = 34, B = 42, T = 14, R = 14;
  const sx = (x: number) => L + (x / (p - 1)) * (W - L - R);
  const sy = (y: number) => H - B - (y / p) * (H - B - T);
  const ys = Array.from({ length: p - 1 }, (_, x) => Number(modPow(big(alpha), big(x), big(p))));
  const ticks = (max: number) => Array.from({ length: Math.floor(max / 10) + 1 }, (_, i) => i * 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} fontFamily="var(--font-sans)" fontSize="15" fill="var(--fg-muted)">
      {ticks(p - 1).map((t) => (
        <g key={`x${t}`}>
          <line x1={sx(t)} x2={sx(t)} y1={T} y2={H - B} stroke="var(--separator)" />
          <text x={sx(t)} y={H - B + 18} textAnchor="middle">{t}</text>
        </g>
      ))}
      {ticks(p).map((t) => (
        <g key={`y${t}`}>
          <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="var(--separator)" />
          <text x={L - 8} y={sy(t) + 5} textAnchor="end">{t}</text>
        </g>
      ))}
      <text x={W - R} y={H - 3} textAnchor="end">exponentul x</text>
      {ys.map((y, x) => <circle key={x} cx={sx(x)} cy={sy(y)} r="3.5" fill="var(--accent)" />)}
      {mark !== undefined && (
        <g stroke="var(--warn)" strokeWidth="1.5">
          <line x1={sx(mark)} x2={sx(mark)} y1={sy(ys[mark])} y2={H - B} strokeDasharray="4 4" />
          <line x1={L} x2={sx(mark)} y1={sy(ys[mark])} y2={sy(ys[mark])} strokeDasharray="4 4" />
          <circle cx={sx(mark)} cy={sy(ys[mark])} r="7" fill="var(--bg-elevated)" strokeWidth="2.5" />
        </g>
      )}
    </svg>
  );
}

type ElgamalProps = { p: number; alpha: number; d: number; m: number; r: number };

function elgamal({ p, alpha, d, m, r }: ElgamalProps) {
  const key = publicKey(big(p), big(alpha), big(d));
  const enc = encrypt(key, big(m), big(r));
  return { beta: key.beta, ...enc, dec: decrypt(big(p), big(d), enc.c1, enc.c2) };
}

/** Alice sends one Elgamal message to Bob while Eva listens. */
export function ElgamalScene(props: ElgamalProps) {
  const { p, alpha, d, m, r } = props;
  const { beta, c1, c2, mask } = elgamal(props);
  return (
    <Scene
      title="Un mesaj Elgamal, de la cheie la text clar"
      cast={["alice", "eva", "bob"]}
      beats={[
        { caption: `Bob alege în secret d = ${d} și calculează β = ${alpha}${sup(d)} mod ${p} = ${beta}.`, say: { who: "bob", text: `β = ${alpha}${sup(d)} = ${beta}` }, focus: ["bob"] },
        { caption: `Bob publică (p, α, β) = (${p}, ${alpha}, ${beta}). Eva vede și ea cheia publică.`, send: { from: "bob", to: "alice", label: `(${p}, ${alpha}, ${beta})`, seenBy: "eva" } },
        { caption: `Alice alege la întâmplare r = ${r}. Din cheia publică obține masca ${beta}${sup(r)} mod ${p} = ${mask}.`, say: { who: "alice", text: `${beta}${sup(r)} = ${mask}` }, focus: ["alice"] },
        { caption: `Alice trimite indiciul c₁ = ${alpha}${sup(r)} = ${c1} și mesajul mascat c₂ = ${m} · ${mask} = ${c2}, totul modulo ${p}.`, send: { from: "alice", to: "bob", label: `(${c1}, ${c2})`, sealed: true, seenBy: "eva" } },
        { caption: `Bob nu știe r, dar ridică indiciul la d: ${c1}${sup(d)} mod ${p} = ${mask}. Este aceeași mască.`, say: { who: "bob", text: `${c1}${sup(d)} = ${mask}` }, focus: ["bob"] },
        { caption: `Bob împarte la mască și citește M = ${m}. Eva are p, α, β, c₁ și c₂, dar nici d, nici r.`, say: { who: "bob", text: `M = ${m}` }, focus: ["bob"] },
      ]}
    />
  );
}

export function ElgamalSteps(props: ElgamalProps) {
  const { p, alpha, d, m, r } = props;
  const { beta, c1, c2, mask, dec } = elgamal(props);
  const steps: StepData[] = [
    { title: "Bob: cheia publică", values: { valoare: `β = ${beta}` }, detail: `Cheia privată este d = ${d}. β = α^d mod p = ${alpha}${sup(d)} mod ${p} = ${beta}. Bob publică (${p}, ${alpha}, ${beta}).` },
    { title: "Alice: indiciul", values: { valoare: `c₁ = ${c1}` }, detail: `Alice alege r = ${r}, nou pentru acest mesaj. c₁ = α^r mod p = ${alpha}${sup(r)} mod ${p} = ${c1}.` },
    { title: "Alice: masca", values: { valoare: `β^r = ${mask}` }, detail: `β^r mod p = ${beta}${sup(r)} mod ${p} = ${mask}. Masca nu se trimite.` },
    { title: "Alice: mesajul mascat", values: { valoare: `c₂ = ${c2}` }, detail: `c₂ = M · β^r mod p = ${m} · ${mask} mod ${p} = ${m * Number(mask)} mod ${p} = ${c2}. Pleacă perechea (${c1}, ${c2}).` },
    { title: "Bob: aceeași mască", values: { valoare: `c₁^d = ${dec.mask}` }, detail: `c₁^d mod p = ${c1}${sup(d)} mod ${p} = ${dec.mask}. Bob a obținut masca fără să afle r.` },
    { title: "Bob: inversul măștii", values: { valoare: `${dec.mask}⁻¹ = ${dec.maskInverse}` }, detail: `${dec.mask} · ${dec.maskInverse} = ${dec.mask * dec.maskInverse} ≡ 1 (mod ${p}), deci inversul este ${dec.maskInverse}.` },
    { title: "Bob: mesajul", values: { valoare: `M = ${dec.M}` }, detail: `M = c₂ · ${dec.maskInverse} mod ${p} = ${c2} · ${dec.maskInverse} mod ${p} = ${c2 * dec.maskInverse} mod ${p} = ${dec.M}.` },
  ];
  return <Stepper title={`Elgamal cu p = ${p}, α = ${alpha}, d = ${d}, M = ${m}, r = ${r}`} steps={steps} columns={["valoare"]} />;
}

// ─── The curve over the reals ───────────────────────────────────────────────

/** y² = x³ + ax + b over ℝ with the chord through P and Q (P ≠ Q) or the tangent at P (Q = P). */
export function RealCurve({ a, b, P, Q }: { a: number; b: number; P: Pair; Q: Pair }) {
  const W = 400, H = 380, X0 = -2.2, X1 = 3, Y = 5.2;
  const sx = (x: number) => ((x - X0) / (X1 - X0)) * W;
  const sy = (y: number) => H / 2 - (y / Y) * (H / 2);
  const f = (x: number) => x ** 3 + a * x + b;
  const tangent = P[0] === Q[0] && P[1] === Q[1];
  const slope = tangent ? (3 * P[0] ** 2 + a) / (2 * P[1]) : (Q[1] - P[1]) / (Q[0] - P[0]);
  const x3 = slope ** 2 - P[0] - Q[0];
  const yLine = (x: number) => P[1] + slope * (x - P[0]);
  // The lesson's curve has one real root; bisect for it so both branches meet on the axis.
  let lo = X0, hi = X1;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
  // Sample in t with x = root + t² so the vertical tangent at the root stays smooth.
  const ts = Array.from({ length: 121 }, (_, i) => -1 + i / 60);
  const span = Math.sqrt(X1 - hi);
  const path = ts.map((t, i) => {
    const x = hi + (t * span) ** 2;
    return `${i ? "L" : "M"}${sx(x).toFixed(1)} ${sy(Math.sign(t) * Math.sqrt(Math.max(0, f(x)))).toFixed(1)}`;
  }).join("");
  const dot = (x: number, y: number, label: string, color: string, dx: number, dy: number) => (
    <g>
      <circle cx={sx(x)} cy={sy(y)} r="6" fill={color} stroke="var(--bg-elevated)" strokeWidth="2" />
      <text x={sx(x) + dx} y={sy(y) + dy} fontWeight="600" fill={color} textAnchor={dx < 0 ? "end" : "start"}>{label}</text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} fontFamily="var(--font-sans)" fontSize="16">
      <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--separator-strong)" />
      <line x1={sx(0)} x2={sx(0)} y1="0" y2={H} stroke="var(--separator-strong)" />
      <path d={path} fill="none" stroke="var(--fg)" strokeWidth="2.5" strokeLinejoin="round" />
      <line x1={sx(X0)} y1={sy(yLine(X0))} x2={sx(X1)} y2={sy(yLine(X1))} stroke="var(--accent)" strokeWidth="2" />
      <line x1={sx(x3)} x2={sx(x3)} y1={sy(yLine(x3))} y2={sy(-yLine(x3))} stroke="var(--success)" strokeWidth="2" strokeDasharray="5 5" />
      {dot(P[0], P[1], "P", "var(--accent)", -10, -10)}
      {!tangent && dot(Q[0], Q[1], "Q", "var(--accent)", 12, 14)}
      {dot(x3, yLine(x3), "R", "var(--fg-muted)", tangent ? 12 : -10, tangent ? 18 : -10)}
      {dot(x3, -yLine(x3), tangent ? "2P" : "P + Q", "var(--success)", tangent ? 10 : -2, tangent ? -10 : 28)}
    </svg>
  );
}

// ─── The curve over a small prime field ─────────────────────────────────────

const key = (P: Affine) => `${P.x},${P.y}`;
const selectClass =
  "min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 text-[1rem] text-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";

/** Explains P + Q with the numbers of the current choice. */
function sumText(E: Curve, P: Affine, Q: Affine): ReactNode {
  const t = addTrace(E, P, Q);
  if (!("slope" in t)) return <>Punctele au același x și y-uri opuse: dreapta e verticală, iar P + Q = O.</>;
  return (
    <>
      λ = {t.num} / {t.den} = {t.num} · {t.denInverse} ≡ {t.slope} (mod {E.p}){t.kind === "tangent" ? ", din formula tangentei" : ""}. Dreapta mai trece prin R = {showPoint(t.third)}, iar oglindirea dă P + Q = {showPoint(t.sum)}.
    </>
  );
}

/**
 * All points of E_p(a, b) as a dot grid. The reader picks P and Q; the small
 * dots are the line through them (it wraps around modulo p).
 */
export function CurveGrid({ p, a, b, P: P0, Q: Q0 }: { p: number; a: number; b: number; P: Pair; Q: Pair }) {
  const id = useId();
  const E = curve(p, a, b);
  const all = points(E);
  const [P, setP] = useState<Affine>(pt(...P0));
  const [Q, setQ] = useState<Affine>(pt(...Q0));
  const [next, setNext] = useState<"P" | "Q">("P");
  const t = addTrace(E, P, Q);
  const line = t.kind === "chord" || t.kind === "tangent"
    ? Array.from({ length: p }, (_, x) => [x, Number((((P.y + t.slope * (big(x) - P.x)) % E.p) + E.p) % E.p)] as Pair)
    : Array.from({ length: p }, (_, y) => [Number(P.x), y] as Pair);
  const third = t.kind === "chord" || t.kind === "tangent" ? t.third : null;
  const C = 30, L = 30;
  const size = L + p * C + 4;
  const cx = (x: number | bigint) => L + Number(x) * C + C / 2;
  const cy = (y: number | bigint) => 4 + (p - 1 - Number(y)) * C + C / 2;
  const pick = (R: Affine) => {
    if (next === "P") setP(R);
    else setQ(R);
    setNext(next === "P" ? "Q" : "P");
  };
  const chosen = samePoint(P, Q) ? [{ at: P, label: "P=Q" }] : [{ at: P, label: "P" }, { at: Q, label: "Q" }];
  const field = (name: "P" | "Q", value: Affine, set: (R: Affine) => void) => (
    <label className="grid gap-1.5">
      <span className="text-caption font-medium text-fg-muted">Punctul {name}</span>
      <select value={key(value)} onChange={(e) => set(all.find((R) => key(R) === e.target.value)!)} className={selectClass}>
        {all.map((R) => <option key={key(R)} value={key(R)}>{showPoint(R)}</option>)}
      </select>
    </label>
  );
  return (
    <section aria-labelledby={`${id}-t`} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-t`} className="text-headline m-0 font-semibold text-fg">Adună două puncte din E<sub>{p}</sub>({a}, {b})</h3>
        <p className="text-caption mt-1 text-fg-muted">Alege P și Q din liste sau atinge puncte în grilă, pe rând. Punctele mici arată dreapta prin P și Q, modulo {p}.</p>
      </header>
      <div className="grid gap-4 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:px-5">
        <svg viewBox={`0 0 ${size} ${cy(0) + 32}`} width="100%" style={{ maxWidth: 460 }} role="img" aria-label={`Cele ${all.length} puncte ale curbei: ${all.map(showPoint).join(", ")}`} fontFamily="var(--font-sans)" fontSize="13">
          {Array.from({ length: p }, (_, i) => (
            <g key={i}>
              <line x1={cx(i)} x2={cx(i)} y1={cy(p - 1)} y2={cy(0)} stroke="var(--separator)" />
              <line x1={cx(0)} x2={cx(p - 1)} y1={cy(i)} y2={cy(i)} stroke="var(--separator)" />
              <text x={cx(i)} y={cy(0) + 26} textAnchor="middle" fill="var(--fg-muted)">{i}</text>
              <text x={L - 8} y={cy(i) + 4} textAnchor="end" fill="var(--fg-muted)">{i}</text>
            </g>
          ))}
          {line.map(([x, y]) => <circle key={`${x},${y}`} cx={cx(x)} cy={cy(y)} r="3" fill="var(--accent)" />)}
          {all.map((R) => (
            <g key={key(R)} onClick={() => pick(R)} className="cursor-pointer">
              <rect x={cx(R.x) - C / 2} y={cy(R.y) - C / 2} width={C} height={C} fill="transparent" />
              <circle cx={cx(R.x)} cy={cy(R.y)} r="7" fill="var(--bg-elevated)" stroke="var(--fg)" strokeWidth="2" />
            </g>
          ))}
          {third && <circle cx={cx(third.x)} cy={cy(third.y)} r="7" fill="var(--fg-muted)" pointerEvents="none" />}
          {chosen.map(({ at, label }) => (
            <g key={label} pointerEvents="none">
              <circle cx={cx(at.x)} cy={cy(at.y)} r="8" fill="var(--accent)" />
              <text x={cx(at.x) + 10} y={cy(at.y) - 8} fontWeight="700" fontSize="15" fill="var(--accent)">{label}</text>
            </g>
          ))}
          {t.sum && <circle cx={cx(t.sum.x)} cy={cy(t.sum.y)} r="11" fill="none" stroke="var(--success)" strokeWidth="3" pointerEvents="none" />}
        </svg>
        <div className="grid content-start gap-3">
          {field("P", P, setP)}
          {field("Q", Q, setQ)}
          <p className="m-0 text-[1rem] text-fg" aria-live="polite">
            <span className="block font-semibold text-success">P + Q = {showPoint(t.sum)}</span>
            <span className="mt-1 block text-fg-muted">{sumText(E, P, Q)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Left-to-right double-and-add, one bit of k per step. */
export function ScalarSteps({ p, a, b, P, k }: { p: number; a: number; b: number; P: Pair; k: number }) {
  const E = curve(p, a, b);
  const G = pt(...P);
  const bits = k.toString(2);
  const name = (n: bigint) => (n === 1n ? "G" : `${n}G`);
  const trace = multiplyTrace(E, big(k), G);
  const steps: StepData[] = trace.map((s, i) => {
    const before = i ? trace[i - 1].prefix : 0n;
    return {
      title: `Bitul ${s.bit}: ajungi la ${name(s.prefix)}`,
      values: { bit: s.bit, dublare: i ? showPoint(s.doubled) : "—", adunare: i && s.bit === "1" ? showPoint(s.result) : "—", multiplu: name(s.prefix), punct: showPoint(s.result) },
      detail: i === 0
        ? `Primul bit al lui ${k} = ${bits}₂ este mereu 1: pornești de la G = ${showPoint(G)}.`
        : `Dublezi: 2 · ${name(before)} = ${name(2n * before)} = ${showPoint(s.doubled)}. ${s.bit === "1" ? `Bitul este 1, deci aduni G: ${name(2n * before)} + G = ${name(s.prefix)} = ${showPoint(s.result)}.` : "Bitul este 0, deci nu aduni nimic."}`,
    };
  });
  return <Stepper title={`${k} · G în E${sub(p)}(${a}, ${b}), cu ${k} = ${bits}₂`} steps={steps} columns={["bit", "dublare", "adunare", "multiplu", "punct"]} />;
}

const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((c) => SUBS[+c]).join("");

// ─── Cryptosystems on a curve ───────────────────────────────────────────────

type KeyProps = { p: number; a: number; b: number; G: Pair; d: number; r: number };
const setup = ({ p, a, b, G, d }: KeyProps) => {
  const E = curve(p, a, b);
  const base: Point = pt(...G);
  return { E, base, Q: multiply(E, big(d), base) };
};

export function EcElgamalSteps(props: KeyProps & { M: Pair }) {
  const { d, r } = props;
  const { E, base, Q } = setup(props);
  const M = pt(...props.M);
  const e = ecElgamalEncrypt(E, base, Q, M, big(r));
  const dec = ecElgamalDecrypt(E, big(d), e.C1, e.C2);
  const s = showPoint;
  const steps: StepData[] = [
    { title: "Bob: cheia publică", values: { punct: `Q = ${s(Q)}` }, detail: `Cheia privată este d = ${d}. Q = dG = ${d} · ${s(base)} = ${s(Q)}.` },
    { title: "Alice: indiciul", values: { punct: `C₁ = ${s(e.C1)}` }, detail: `Alice alege r = ${r}, nou pentru acest mesaj. C₁ = rG = ${r} · ${s(base)} = ${s(e.C1)}.` },
    { title: "Alice: punctul comun", values: { punct: `rQ = ${s(e.shared)}` }, detail: `rQ = ${r} · ${s(Q)} = ${s(e.shared)}. Este masca și nu se trimite.` },
    { title: "Alice: mesajul mascat", values: { punct: `C₂ = ${s(e.C2)}` }, detail: `C₂ = M + rQ = ${s(M)} + ${s(e.shared)} = ${s(e.C2)}. Pleacă perechea (C₁, C₂).` },
    { title: "Bob: același punct comun", values: { punct: `dC₁ = ${s(dec.shared)}` }, detail: `dC₁ = ${d} · ${s(e.C1)} = ${s(dec.shared)}. Bob nu are nevoie de r.` },
    { title: "Bob: mesajul", values: { punct: `M = ${s(dec.M)}` }, detail: `M = C₂ − dC₁ = ${s(e.C2)} + ${s(negate(E, dec.shared))} = ${s(dec.M)}. Scăderea înseamnă adunarea punctului opus.` },
  ];
  return <Stepper title={`Elgamal în E${sub(props.p)}(${props.a}, ${props.b}), cu G = ${s(base)}`} steps={steps} columns={["punct"]} />;
}

/** Koblitz encoding of a number m as a point with ⌊x / K⌋ = m. */
export function EncodeSteps({ p, a, b, m, K }: { p: number; a: number; b: number; m: number; K: number }) {
  const E = curve(p, a, b);
  const steps: StepData[] = encodeTrace(E, big(m), big(K)).map((t) => ({
    title: `j = ${t.j}: x = ${t.x}`,
    values: { x: String(t.x), "x³ + ax + b": String(t.rhs), y: t.y === null ? "nu există" : String(t.y) },
    detail: `x = ${m} · ${K} + ${t.j} = ${t.x}, iar x³ + ${a}x + ${b} ≡ ${t.rhs} (mod ${p}). ${
      t.y === null
        ? `${t.rhs} nu este pătrat modulo ${p}, deci încerci următorul j.`
        : `${t.y}² ≡ ${t.rhs}, deci punctul mesajului este (${t.x}, ${t.y}). La decodare, ⌊${t.x} / ${K}⌋ = ${decodePoint({ x: t.x, y: t.y }, big(K))}.`
    }`,
  }));
  return <Stepper title={`Codificarea lui m = ${m} în E${sub(p)}(${a}, ${b}), cu K = ${K}`} steps={steps} columns={["x", "x³ + ax + b", "y"]} />;
}

export function MvSteps(props: KeyProps & { m: Pair }) {
  const { d, r, p, m } = props;
  const { E, base, Q } = setup(props);
  const e = mvEncrypt(E, base, Q, [big(m[0]), big(m[1])], big(r));
  if (!e) throw new Error("Menezes–Vanstone: rQ has a zero coordinate, pick another r");
  const dec = mvDecrypt(E, big(d), e.C1, e.c);
  const s = showPoint;
  const k = e.shared;
  const steps: StepData[] = [
    { title: "Alice: indiciul", values: { valoare: `C₁ = ${s(e.C1)}` }, detail: `Alice alege r = ${r} și calculează C₁ = rG = ${r} · ${s(base)} = ${s(e.C1)}.` },
    { title: "Alice: măștile", values: { valoare: `(k₁, k₂) = ${s(k)}` }, detail: `rQ = ${r} · ${s(Q)} = ${s(k)}. Coordonatele lui sunt k₁ = ${k.x} și k₂ = ${k.y}, ambele nenule.` },
    { title: "Alice: perechea mascată", values: { valoare: `(c₁, c₂) = (${e.c.join(", ")})` }, detail: `c₁ = k₁m₁ = ${k.x} · ${m[0]} ≡ ${e.c[0]}, c₂ = k₂m₂ = ${k.y} · ${m[1]} ≡ ${e.c[1]} (mod ${p}). Pleacă (C₁, c₁, c₂).` },
    { title: "Bob: aceleași măști", values: { valoare: `dC₁ = ${s(dec.shared)}` }, detail: `dC₁ = ${d} · ${s(e.C1)} = ${s(dec.shared)}.` },
    { title: "Bob: inversele", values: { valoare: `${dec.inverses[0]} și ${dec.inverses[1]}` }, detail: `${k.x}⁻¹ ≡ ${dec.inverses[0]} și ${k.y}⁻¹ ≡ ${dec.inverses[1]} (mod ${p}).` },
    { title: "Bob: mesajul", values: { valoare: `(m₁, m₂) = (${dec.m.join(", ")})` }, detail: `m₁ = ${e.c[0]} · ${dec.inverses[0]} ≡ ${dec.m[0]}, m₂ = ${e.c[1]} · ${dec.inverses[1]} ≡ ${dec.m[1]} (mod ${p}).` },
  ];
  return <Stepper title={`Menezes–Vanstone în E${sub(p)}(${props.a}, ${props.b}), mesajul (${m.join(", ")})`} steps={steps} columns={["valoare"]} />;
}
