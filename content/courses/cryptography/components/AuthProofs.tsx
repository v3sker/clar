"use client";
/**
 * Module 7b (user-authentication: one-time passwords, zero knowledge).
 * Logic lives in ../lib/auth/lamport and ../lib/auth/fiat-shamir (tested);
 * this file only presents it.
 */
import { useId, useState, type ReactNode } from "react";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { accepts, cheatRound, honestRound, publicKey, sides, type Bit } from "../lib/auth/fiat-shamir";
import { chain, claim, init, short, verify, type Message, type VerifierState } from "../lib/auth/lamport";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const w = (n: number) => `w${sub(n)}`;

/* ---------- Lamport ---------- */

type Tone = "idle" | "secret" | "held" | "sent" | "used";
const TONES: Record<Tone, string> = {
  idle: "border-separator-strong bg-bg text-fg",
  secret: "border-dashed border-separator-strong bg-bg-sunken text-fg",
  held: "border-accent bg-accent-soft text-accent",
  sent: "border-warn bg-warn-soft text-warn",
  used: "border-separator bg-bg-sunken text-fg-muted",
};

/** The chain w₀ … w_len: what the verifier holds, what travels now, what is spent. */
function Chain({ values, held, sent }: { values: string[]; held: number; sent?: number }) {
  return (
    <div className="grid w-full grid-cols-3 gap-1.5 sm:grid-cols-6">
      {values.map((value, j) => {
        const tone: Tone = j === sent ? "sent" : j === held ? "held" : j === 0 ? "secret" : j > held ? "used" : "idle";
        const note = tone === "sent" ? "trimisă acum" : tone === "held" ? "H la B" : tone === "secret" ? "secret, la A" : tone === "used" ? "consumată" : "nefolosită";
        return (
          <div key={j} className={`grid justify-items-center gap-0.5 rounded-[var(--radius-sm)] border px-1 py-2 text-center ${TONES[tone]}`}>
            <span className="text-caption font-semibold">{w(j)}</span>
            <span className="font-mono text-[0.8rem] tabular-nums">{value}</span>
            <span className="text-[0.75rem] leading-tight">{note}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A whole life of one Lamport chain with nMax = 5: four sessions and two replays by Eva. */
export function LamportSteps() {
  const id = "ana";
  const p = "mere-verzi-47";
  const r = "c41f";
  const nMax = 5;
  const all = chain(p, r, nMax);
  const values = all.map((v, j) => (j === 0 ? "p ‖ r" : short(v)));
  const stateText = (s: VerifierState) => `(${s.i}, ${s.n}, ${w(s.n + 1)})`;

  let state = init(id, p, r, nMax);
  const steps: StepData[] = [
    {
      title: "Inițializare: B primește H = w₅",
      values: { "starea (i, n, H)": stateText(state), decizie: "—" },
      detail: `B alege nmax = ${nMax}, deci n = ${state.n}, și trimite perechea (n, r). Ana calculează de cinci ori hash-ul pornind de la p ‖ r și îi dă lui B numai ultima valoare, ${w(nMax)}.`,
      visual: <Chain values={values} held={state.n + 1} />,
    },
  ];
  /** Run one message through the verifier and record the step. */
  const deliver = (msg: Message, position: number, title: string, explain: (ok: boolean) => string) => {
    const res = verify(state, msg);
    state = res.state;
    steps.push({
      title,
      values: { "starea (i, n, H)": stateText(state), decizie: res.accepted ? "acceptă" : "respinge" },
      detail: explain(res.accepted),
      visual: <Chain values={values} held={state.n + 1} sent={position} />,
    });
  };
  const honest = () => {
    const { i, n } = state;
    deliver(claim(id, p, r, i, n), n, `Sesiunea ${i}: Ana trimite ${w(n)}`, () =>
      `B trimite n = ${n}. Ana răspunde (${id}, ${i}, ${w(n)}). B verifică i = ${i} și h(${w(n)}) = ${w(n + 1)}, apoi face H ← ${w(n)}.${n === 1 ? " Contorul ajunge la 0: lanțul s-a terminat și trebuie o inițializare nouă." : ""}`,
    );
  };

  honest();
  const first = claim(id, p, r, 1, nMax - 1);
  deliver(first, nMax - 1, "Eva retrimite mesajul 1", () => `Eva a copiat (${id}, 1, ${w(4)}) și îl trimite din nou. B așteaptă sesiunea 2, deci numărul nu se potrivește.`);
  deliver({ ...first, i: 2 }, nMax - 1, "Eva schimbă numărul în 2", () => `Numărul e bun acum, dar h(${w(4)}) = ${w(5)}, iar B păstrează H = ${w(4)}. Valoarea veche nu mai trece.`);
  honest();
  honest();
  honest();

  return <Stepper title="Un lanț Lamport cu nmax = 5" steps={steps} columns={["starea (i, n, H)", "decizie"]} />;
}

/* ---------- Ali Baba cave ---------- */

/** Original drawing: one entrance, two passages, a locked door where they meet. */
export function CaveDrawing() {
  const paths = ["M160 270V222", "M160 222C70 222 55 180 55 135C55 80 95 52 160 52", "M160 222C250 222 265 180 265 135C265 80 225 52 160 52"];
  // Two passes: a wider stroke under a narrower one draws the walls of the passages.
  const passes = [
    { stroke: "var(--fg-muted)", width: 41 },
    { stroke: "var(--bg-sunken)", width: 38 },
  ];
  const label = (x: number, y: number, text: string, anchor: "middle" | "start" | "end" = "middle", strong = false) => (
    <text x={x} y={y} textAnchor={anchor} fontSize={14} fontWeight={strong ? 700 : 500} fill={strong ? "var(--fg)" : "var(--fg-muted)"}>
      {text}
    </text>
  );
  return (
    <svg viewBox="0 0 320 318" width={420} role="presentation" fontFamily="var(--font-sans)">
      {passes.map((pass) =>
        paths.map((d) => <path key={`${pass.width}-${d}`} d={d} fill="none" stroke={pass.stroke} strokeWidth={pass.width} strokeLinecap="round" />),
      )}
      <rect x={151} y={26} width={18} height={52} rx={4} fill="var(--accent)" />
      <circle cx={160} cy={52} r={4} fill="var(--bg)" />
      {label(160, 18, "ușa cu cuvânt secret", "middle", true)}
      {label(55, 140, "A", "middle", true)}
      {label(265, 140, "B", "middle", true)}
      {label(160, 195, "bifurcația")}
      {label(160, 312, "intrarea: aici așteaptă Bob")}
    </svg>
  );
}

/* ---------- Fiat–Shamir round ---------- */

const N = 391n; // 17 · 23
const S = 29n;
const V = publicKey(S, N);
const RS = [47n, 100n, 8n];
const ZS = [52n, 101n, 60n];

type Who = "alice" | "eva0" | "eva1";
const WHO: Record<Who, string> = { alice: "Alice (știe s)", eva0: "Eva pariază e = 0", eva1: "Eva pariază e = 1" };

const BTN = "min-h-11 rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3.5 text-[0.9375rem] font-medium text-fg transition-colors active:bg-bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ON = "!border-accent !bg-accent-soft !text-accent";

function Line({ step, from, children }: { step: number; from: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 rounded-[var(--radius-sm)] bg-bg-sunken px-3 py-2.5">
      <span className="text-caption shrink-0 pt-0.5 font-semibold text-fg-muted tabular-nums">{step}.</span>
      <span className="min-w-0">
        <span className="text-caption block font-medium text-fg-muted">{from}</span>
        <span className="font-mono text-[0.95rem] tabular-nums">{children}</span>
      </span>
    </li>
  );
}

/** One round with n = 391: the reader chooses who proves and which challenge Bob sends. */
export function FiatShamirRound() {
  const [who, setWho] = useState<Who>("alice");
  const [turn, setTurn] = useState(0);
  const [e, setE] = useState<Bit | null>(null);
  const id = useId();

  const guess: Bit | null = who === "alice" ? null : who === "eva0" ? 0 : 1;
  const r = RS[turn % RS.length];
  const z = ZS[turn % ZS.length];
  const play = (bit: Bit) => (guess === null ? honestRound(S, r, bit, N) : cheatRound(z, guess, bit, V, N));
  const x = play(0).x; // x is sent before e exists, so it cannot depend on it
  const round = e === null ? null : play(e);
  const check = round && sides(round, V, N);
  const ok = round && accepts(round, V, N);
  const prover = guess === null ? "Alice" : "Eva";
  const how = guess === null ? `r = ${r}, x = r² mod n` : guess === 0 ? `z = ${z}, x = z² mod n` : `z = ${z}, x = z² · v⁻¹ mod n`;

  return (
    <section aria-labelledby={id} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-4 shadow-[var(--shadow-sm)] sm:p-5">
      <h3 id={id} className="text-headline m-0 font-semibold text-fg">O rundă cu n = {String(N)}</h3>
      <p className="text-caption mt-1 text-fg-muted">Public: n = {String(N)}, v = {String(V)}. Alege cine dovedește, apoi joacă rolul lui Bob.</p>
      <div role="group" aria-label="Cine dovedește" className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(WHO) as Who[]).map((k) => (
          <button key={k} type="button" aria-pressed={who === k} onClick={() => { setWho(k); setE(null); }} className={`${BTN} ${who === k ? ON : ""}`}>
            {WHO[k]}
          </button>
        ))}
      </div>
      <ol className="mt-4 grid list-none gap-2 pl-0">
        <Line step={1} from={`${prover} → Bob (${how})`}>x = {String(x)}</Line>
        <li className="flex flex-wrap items-center gap-2 px-3 py-1">
          <span className="text-caption font-medium text-fg-muted">2. Bob → {prover}:</span>
          {([0, 1] as Bit[]).map((bit) => (
            <button key={bit} type="button" aria-pressed={e === bit} onClick={() => setE(bit)} className={`${BTN} ${e === bit ? ON : ""}`}>
              e = {bit}
            </button>
          ))}
        </li>
        {round && <Line step={3} from={`${prover} → Bob`}>y = {String(round.y)}</Line>}
      </ol>
      <div aria-live="polite">
        {round && check ? (
          <div className={`mt-3 rounded-[var(--radius-sm)] border px-3 py-2.5 ${ok ? "border-success bg-success-soft" : "border-danger bg-danger-soft"}`}>
            <p className="font-mono text-[0.95rem] tabular-nums">
              y² mod n = {String(check.left)}
              <br />
              {e === 1 ? "x · v mod n" : "x mod n"} = {String(check.right)}
            </p>
            <p className={`mt-1 font-semibold ${ok ? "text-success" : "text-danger"}`}>
              {ok ? "Egale: Bob acceptă runda." : "Diferite: Bob respinge. Eva a pariat greșit."}
            </p>
          </div>
        ) : (
          <p className="text-caption mt-3 text-fg-muted">{prover} a trimis x și nu-l mai poate schimba. Alege e.</p>
        )}
      </div>
      <button type="button" onClick={() => { setTurn(turn + 1); setE(null); }} className={`${BTN} mt-3`}>
        Rundă nouă
      </button>
    </section>
  );
}
