/**
 * Module 5 (public-key), lessons knapsack and merkle-hellman. Every value comes
 * from ../lib/pk/knapsack (tested); these components only lay it out.
 */
import type { ReactNode } from "react";
import { Scene } from "@/components/mdx/Scene";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { charBits, checkKey, decryptTrace, decryptWithTrapdoor, findTrapdoor, greedy, identity, inverseOfT, publicKey, sum, weightedSum, type GreedyRow, type PrivateKey } from "../lib/pk/knapsack";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const big = (v: readonly number[]) => v.map(BigInt);
const tuple = (v: readonly (bigint | number | string)[]) => `(${v.join(", ")})`;

/* ---------- The backpack picture ---------- */

/** Weights as bars on a kilogram ruler: the available ones, then each selection that fills the capacity. */
export function BackpackBars({ weights, capacity, picks }: { weights: number[]; capacity: number; picks: number[][] }) {
  const unit = 22;
  const x0 = 12;
  const W = x0 * 2 + capacity * unit;
  const row = (items: number[], y: number, chosen: boolean) =>
    items.map((w, i) => {
      const x = x0 + items.slice(0, i).reduce((s, v) => s + v, 0) * unit;
      return (
        <g key={`${y}-${i}`}>
          <rect x={x + 1.5} y={y} width={w * unit - 3} height={34} rx={6} fill={chosen ? "var(--accent-soft)" : "var(--bg)"} stroke={chosen ? "var(--accent)" : "var(--fg-muted)"} strokeWidth={1.5} />
          <text x={x + (w * unit) / 2} y={y + 22.5} textAnchor="middle" fontSize={15} fontWeight={600} fill={chosen ? "var(--accent)" : "var(--fg)"}>
            {w}
          </text>
        </g>
      );
    });
  // The available weights are wider than the ruler, so the heaviest gets its own line.
  const heaviest = Math.max(...weights);
  const light = weights.filter((w) => w !== heaviest);
  const label = (y: number, s: string) => (
    <text x={x0} y={y} fontSize={14} fill="var(--fg-muted)">
      {s}
    </text>
  );
  const top = 136;
  const H = top + picks.length * 66 + 26;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W * 1.35} role="presentation" fontFamily="var(--font-sans)">
      {label(16, "Greutăți disponibile (kg)")}
      {row(light, 26, false)}
      {row([heaviest], 66, false)}
      {picks.map((p, i) => (
        <g key={i}>
          {label(top + i * 66, `Alegerea ${i + 1}: ${p.join(" + ")} = ${p.reduce((s, v) => s + v, 0)}`)}
          {row(p, top + 8 + i * 66, true)}
        </g>
      ))}
      <path d={`M${x0 + capacity * unit} ${top - 14}V${H - 18}`} stroke="var(--danger)" strokeWidth={1.8} strokeDasharray="5 4" />
      <text x={x0 + capacity * unit} y={H - 4} textAnchor="end" fontSize={14} fontWeight={600} fill="var(--danger)">
        limita: {capacity} kg
      </text>
    </svg>
  );
}

/** The 5-bit code of slide 20: space = 0, A = 1, …, Z = 26. */
export function FiveBitCode() {
  return (
    <div className="grid w-full max-w-xl grid-cols-3 gap-1.5 sm:grid-cols-5">
      {[..." ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((ch) => (
        <div key={ch} className="flex items-baseline justify-between gap-2 rounded-[var(--radius-sm)] bg-bg-sunken px-2.5 py-1.5">
          <span className="font-medium">{ch === " " ? "_" : ch}</span>
          <span className="font-mono text-[0.9rem] tabular-nums text-fg-muted">{charBits(ch)}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Cells shared by the steppers ---------- */

type Tone = "idle" | "now" | "yes" | "no" | "hidden";
const TONES: Record<Tone, string> = {
  idle: "border-separator-strong bg-bg text-fg",
  now: "border-accent bg-accent-soft text-accent",
  yes: "border-success bg-success-soft text-success",
  no: "border-separator bg-bg-sunken text-fg-muted",
  hidden: "border-dashed border-separator bg-transparent text-transparent",
};
type Cell = { top?: ReactNode; main: ReactNode; tone?: Tone; bottom?: ReactNode };

function Cells({ label, cells }: { label?: string; cells: Cell[] }) {
  return (
    <div className="w-full">
      {label && <p className="text-caption mb-1.5 text-fg-muted">{label}</p>}
      <div className="flex flex-wrap gap-x-1.5 gap-y-2.5">
        {cells.map((c, i) => (
          <div key={i} className="grid justify-items-center gap-1">
            {c.top !== undefined && <span className="text-caption text-fg-muted">{c.top}</span>}
            <span className={`min-w-11 rounded-[var(--radius-sm)] border px-2 py-1.5 text-center font-mono text-[0.95rem] font-medium tabular-nums ${TONES[c.tone ?? "idle"]}`}>{c.main}</span>
            {c.bottom !== undefined && <span className="font-mono text-[0.9rem] font-medium tabular-nums">{c.bottom}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

const Stack = ({ children }: { children: ReactNode }) => <div className="grid w-full gap-4 py-1">{children}</div>;

/* ---------- Greedy ---------- */

/** The vector with the decisions taken so far; `done` rows are decided, the last of them is current. */
function GreedyCells({ A, rows, done }: { A: readonly bigint[]; rows: GreedyRow[]; done: number }) {
  return (
    <Cells
      cells={A.map((a, j) => {
        const at = A.length - 1 - j; // position in the right-to-left walk
        const r = rows[at];
        const seen = at < done;
        return { top: `a${sub(j + 1)}`, main: String(a), tone: !seen ? "idle" : r.take ? "yes" : "no", bottom: seen ? (r.take ? "1" : "0") : "·" };
      })}
    />
  );
}

const greedyStep = (A: readonly bigint[], rows: GreedyRow[], n: number, bit: "x" | "z" = "x"): StepData => {
  const r = rows[n];
  const name = `a${sub(r.i)} = ${r.a}`;
  return {
    title: `${name}: ${r.take ? "îl iei" : "îl sari"}`,
    values: { "rest înainte": String(r.before), [`${bit}ᵢ`]: r.take ? "1" : "0", "rest după": String(r.after) },
    detail: r.take ? `${r.a} ≤ ${r.before}, deci ${bit}${sub(r.i)} = 1 și restul scade: ${r.before} − ${r.a} = ${r.after}.` : `${r.a} > ${r.before}, deci ${bit}${sub(r.i)} = 0 și restul rămâne ${r.after}.`,
    visual: <GreedyCells A={A} rows={rows} done={n + 1} />,
  };
};

/** Right-to-left greedy on any vector; the last step says what the final rest means. */
export function GreedySteps({ a, k, title }: { a: number[]; k: number; title?: string }) {
  const A = big(a);
  const g = greedy(A, BigInt(k));
  const picked = A.filter((_, i) => g.x[i] === "1");
  const steps: StepData[] = [
    ...g.rows.map((_, n) => greedyStep(A, g.rows, n)),
    {
      title: g.solved ? `Rest 0: x = ${g.x}` : `Rest final ${g.rest}`,
      values: { "rest după": String(g.rest) },
      detail: g.solved ? `Verifici: ${picked.join(" + ")} = ${k}. Citești biții în ordinea vectorului, de la a₁ la a${sub(A.length)}.` : `Au rămas ${g.rest} pe care nu ai cu ce să le acoperi. Greedy nu a găsit o soluție pentru k = ${k}.`,
      visual: <GreedyCells A={A} rows={g.rows} done={A.length} />,
    },
  ];
  return <Stepper title={title ?? `Greedy: A = ${tuple(a)}, k = ${k}`} steps={steps} columns={["rest înainte", "xᵢ", "rest după"]} />;
}

/* ---------- Merkle–Hellman ---------- */

type KeyProps = { a: number[]; m: number; t: number; pi?: number[]; title?: string };
const keyOf = ({ a, m, t, pi }: KeyProps): PrivateKey => ({ A: big(a), m: BigInt(m), t: BigInt(t), pi: pi ?? identity(a.length) });

/** Key generation: the conditions, s, then b_i = t·a_π(i) mod m. */
export function MhKeySteps(props: KeyProps) {
  const key = keyOf(props);
  const { A, m, t } = key;
  const pi = key.pi!;
  if (!checkKey(key).valid) throw new Error("<MhKeySteps>: the parameters do not form a valid key");
  const s = inverseOfT(key);
  const B = publicKey(key);
  const permuted = pi.map((p) => A[p - 1]);
  const products = permuted.map((x) => t * x);
  const vecA = (tone: Tone = "idle") => <Cells label="A, secret" cells={A.map((x, i) => ({ top: `a${sub(i + 1)}`, main: String(x), tone }))} />;
  const vecP = (tone: Tone) => <Cells label="A amestecat cu π" cells={permuted.map((x, i) => ({ top: `a${sub(pi[i])}`, main: String(x), tone }))} />;
  const vecB = (tone: Tone) => <Cells label="B, public" cells={B.map((x, i) => ({ top: `b${sub(i + 1)}`, main: String(x), tone }))} />;
  const steps: StepData[] = [
    {
      title: "Alegi A super-crescător",
      values: { valoare: tuple(A) },
      detail: `Fiecare element depășește suma celor dinainte: ${A.slice(1).map((x, i) => `${x} > ${sum(A.slice(0, i + 1))}`).join(", ")}.`,
      visual: <Stack>{vecA("now")}</Stack>,
    },
    {
      title: `Alegi m = ${m}`,
      values: { valoare: `m = ${m}` },
      detail: `Suma lui A este ${sum(A)}, iar ${m} > ${sum(A)}. Orice sumă de elemente din A încape sub m.`,
      visual: <Stack>{vecA()}</Stack>,
    },
    {
      title: `Alegi t = ${t}`,
      values: { valoare: `t = ${t}, s = ${s}` },
      detail: `gcd(${t}, ${m}) = 1, deci t are invers modulo m: s = ${s}, pentru că ${t} · ${s} = ${t * s} = ${(t * s) / m} · ${m} + 1.`,
      visual: <Stack>{vecA()}</Stack>,
    },
    {
      title: `Amesteci cu π = ${tuple(pi)}`,
      values: { valoare: tuple(permuted) },
      detail: `Pe poziția i pui elementul cu numărul π(i): pe prima, a${sub(pi[0])} = ${permuted[0]}; pe a doua, a${sub(pi[1])} = ${permuted[1]}.`,
      visual: (
        <Stack>
          {vecA()}
          {vecP("now")}
        </Stack>
      ),
    },
    {
      title: `Înmulțești cu ${t} modulo ${m}`,
      values: { valoare: tuple(B) },
      detail: products.map((x, i) => `${t} · ${permuted[i]} = ${x} → ${B[i]}`).join("; ") + ".",
      visual: (
        <Stack>
          {vecP("idle")}
          {vecB("now")}
        </Stack>
      ),
    },
    {
      title: "Publici numai B",
      values: { valoare: tuple(B) },
      detail: "A, m, t și π (și s) rămân la tine. În B nu se mai vede nicio ordine crescătoare.",
      visual: <Stack>{vecB("yes")}</Stack>,
    },
  ];
  return <Stepper title={props.title ?? "Generarea cheii, pas cu pas"} steps={steps} columns={["valoare"]} />;
}

/** Decryption of one block: k = s·c mod m, greedy on A, then the permutation back. */
export function MhDecryptSteps({ c, ...props }: KeyProps & { c: number }) {
  const key = keyOf(props);
  const { A, m } = key;
  const pi = key.pi!;
  const d = decryptTrace(key, BigInt(c));
  if (!d.greedy.solved) throw new Error(`<MhDecryptSteps c={${c}}>: not a valid ciphertext for this key`);
  const permutes = pi.some((p, i) => p !== i + 1);
  const bit = permutes ? "z" : "x"; // greedy gives z, in the order of A
  const product = d.s * BigInt(c);
  const steps: StepData[] = [
    {
      title: `k = s · c mod m = ${d.k}`,
      values: { "rest după": String(d.k) },
      detail: `${d.s} · ${c} = ${product} = ${product / m} · ${m} + ${d.k}. Acum ai de rezolvat rucsacul ușor, cu vectorul A și suma ${d.k}.`,
      visual: <GreedyCells A={A} rows={d.greedy.rows} done={0} />,
    },
    ...d.greedy.rows.map((_, n) => greedyStep(A, d.greedy.rows, n, bit)),
  ];
  if (permutes)
    steps.push({
      title: `Refaci ordinea: x = ${d.x}`,
      values: {},
      detail: `Greedy a dat z = ${d.z}, în ordinea lui A. Bitul xᵢ este cel de pe poziția π(i): x = ${tuple(pi.map((p) => `z${sub(p)}`))} = ${tuple([...d.x])}.`,
      visual: (
        <Stack>
          <Cells label="z, în ordinea lui A" cells={[...d.z].map((b, i) => ({ top: `z${sub(i + 1)}`, main: b }))} />
          <Cells label="x, în ordinea lui B" cells={[...d.x].map((b, i) => ({ top: `z${sub(pi[i])}`, main: b, tone: "yes" }))} />
        </Stack>
      ),
    });
  else
    steps.push({
      title: `x = ${d.x}`,
      values: {},
      detail: "π este identică, deci citești biții direct, în ordinea vectorului.",
      visual: <GreedyCells A={A} rows={d.greedy.rows} done={A.length} />,
    });
  return <Stepper title={props.title ?? `Decriptarea blocului c = ${c}`} steps={steps} columns={["rest înainte", `${bit}ᵢ`, "rest după"]} />;
}

/** Eva finds another (m, s) pair that decrypts, starting only from B. */
export function MhAttackScene({ x, ...props }: KeyProps & { x: string }) {
  const B = publicKey(keyOf(props));
  const c = weightedSum(B, x);
  const trap = findTrapdoor(B);
  if (!trap) throw new Error("<MhAttackScene>: no trapdoor found for this key");
  const found = decryptWithTrapdoor(trap, c);
  return (
    <Scene
      title="Eva nu caută cheia lui Bob, ci una care merge"
      cast={["alice", "eva", "bob"]}
      beats={[
        { caption: `Bob publică B = ${tuple(B)}. Păstrează pentru el A, m, t și π.`, send: { from: "bob", to: "alice", label: B.join(","), seenBy: "eva" } },
        { caption: `Alice criptează blocul ${x} și trimite c = ${c}.`, send: { from: "alice", to: "bob", label: String(c), sealed: true, seenBy: "eva" } },
        { caption: `Eva încearcă perechi (m′, s′) până când s′ · B mod m′ devine super-crescător, după sortare. Găsește m′ = ${trap.m}, s′ = ${trap.s}.`, say: { who: "eva", text: `m′ = ${trap.m}, s′ = ${trap.s}` }, focus: ["eva"] },
        { caption: `Vectorul ei este ${tuple(trap.A)}, altul decât al lui Bob. Suma lui, ${sum(trap.A)}, este sub ${trap.m}, deci greedy merge.`, say: { who: "eva", text: tuple(trap.A) }, focus: ["eva"] },
        { caption: `${trap.s} · ${c} mod ${trap.m} = ${(trap.s * c) % trap.m} = ${trap.A.filter((_, i) => found[i] === "1").join(" + ")}. Eva citește ${found}, exact blocul lui Alice.`, say: { who: "eva", text: `x = ${found}` }, focus: ["eva"] },
      ]}
    />
  );
}
