/**
 * Module 3 (M3c) instruments for Trivium and Salsa20. Every value comes from
 * ../lib/stream/trivium.ts and ../lib/stream/salsa20.ts (tested); these
 * components only lay it out with <BitGrid>, <LetterGrid> and <Stepper>.
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { LetterGrid, type GridMark } from "@/components/mdx/LetterGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { FEEDBACK_TAPS, OUTPUT_TAPS, REGISTERS, triviumTapsFrom, type Bit } from "../lib/stream/trivium";
import {
  COLUMN_GROUPS,
  bytesFromWords,
  doubleround,
  expansionInput,
  hex8,
  matrix4,
  quarterroundSteps,
  salsa20HashWords,
  wordsFromBytes,
  type Word,
} from "../lib/stream/salsa20";

/* ------------------------------------------------------------------ Trivium */

const BIT_W = 5;
const X0 = 70;
const ROW_Y = [40, 140, 240];
const BAR_H = 22;

/** Original SVG: the three registers, their taps and the circular feedback (slides 58–64). */
export function TriviumRegisters() {
  const xOf = (reg: number, pos: number) => X0 + (pos - REGISTERS[reg].from) * BIT_W;
  const regOf = (pos: number) => REGISTERS.findIndex((r) => pos >= r.from && pos <= r.to);
  const out = Object.values(OUTPUT_TAPS).flat();
  const and = Object.values(FEEDBACK_TAPS).flatMap((f) => [...f.and]);
  const fb = Object.values(FEEDBACK_TAPS).map((f) => f.xor);
  const tick = (pos: number, color: string, key: string) => {
    const r = regOf(pos);
    const x = xOf(r, pos) + BIT_W / 2;
    return <line key={key} x1={x} x2={x} y1={ROW_Y[r] - 4} y2={ROW_Y[r] + BAR_H + 4} stroke={color} strokeWidth="2.5" />;
  };
  // Label groups (merged where ticks sit close together).
  // Output and AND taps are labelled above the bar, the XOR feedback taps below it.
  const labels: { pos: number; text: string; color: string; below?: boolean }[] = [
    { pos: 66, text: "66", color: "var(--accent)" },
    { pos: 69, text: "69", color: "var(--warn)", below: true },
    { pos: 92, text: "91 92 93", color: "var(--note)" },
    { pos: 162, text: "162", color: "var(--accent)" },
    { pos: 171, text: "171", color: "var(--warn)", below: true },
    { pos: 176, text: "175 176 177", color: "var(--note)" },
    { pos: 243, text: "243", color: "var(--accent)" },
    { pos: 264, text: "264", color: "var(--warn)", below: true },
    { pos: 287, text: "286 287 288", color: "var(--note)" },
  ];
  const end = (r: number) => X0 + (REGISTERS[r].to - REGISTERS[r].from + 1) * BIT_W;
  const ZX = 680;
  // Feedback leaves each register at its AND pair.
  const fx = (r: number, pos: number) => xOf(r, pos) + BIT_W / 2;
  return (
    <svg viewBox="0 0 720 320" width="720" role="presentation" fontFamily="var(--font-sans)">
      <defs>
        <marker id="triv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      {REGISTERS.map((r, i) => (
        <g key={r.name}>
          <rect x={X0} y={ROW_Y[i]} width={end(i) - X0} height={BAR_H} rx="5" fill="var(--bg-sunken)" stroke="var(--fg-muted)" strokeWidth="1.2" />
          <text x={X0 - 12} y={ROW_Y[i] + 16} textAnchor="end" fontSize="15" fontWeight="600" fill="var(--fg)">
            {r.name}
          </text>
          <text x={X0 + 4} y={ROW_Y[i] + BAR_H + 15} fontSize="11" fill="var(--fg-muted)">
            {`s${r.from} … s${r.to} (${r.to - r.from + 1} biți)`}
          </text>
          {/* output line of t_i to the z XOR */}
          <line x1={end(i)} y1={ROW_Y[i] + BAR_H / 2} x2={ZX - 12} y2={ROW_Y[1] + BAR_H / 2} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x={end(i) + 10} y={ROW_Y[i] + BAR_H / 2 - 5} fontSize="12" fontWeight="600" fill="var(--accent)">{`t${i + 1}`}</text>
        </g>
      ))}
      {out.map((p) => tick(p, "var(--accent)", `o${p}`))}
      {and.map((p) => tick(p, "var(--note)", `a${p}`))}
      {fb.map((p) => tick(p, "var(--warn)", `f${p}`))}
      {labels.map((l) => {
        const r = regOf(l.pos);
        return (
          <text key={l.text} x={xOf(r, l.pos) + BIT_W / 2} y={l.below ? ROW_Y[r] + BAR_H + 16 : ROW_Y[r] - 8} textAnchor="middle" fontSize="10.5" fill={l.color}>
            {l.text}
          </text>
        );
      })}
      {/* feedback: A feeds B, B feeds C, C feeds A */}
      <g fill="none" stroke="var(--fg-muted)" strokeWidth="1.4" markerEnd="url(#triv-arrow)">
        <path d={`M ${fx(0, 92)} ${ROW_Y[0] + BAR_H + 4} L ${fx(0, 92)} ${ROW_Y[0] + BAR_H + 34} L ${X0 - 30} ${ROW_Y[0] + BAR_H + 34} L ${X0 - 30} ${ROW_Y[1] + 11} L ${X0 - 2} ${ROW_Y[1] + 11}`} />
        <path d={`M ${fx(1, 176)} ${ROW_Y[1] + BAR_H + 4} L ${fx(1, 176)} ${ROW_Y[1] + BAR_H + 34} L ${X0 - 30} ${ROW_Y[1] + BAR_H + 34} L ${X0 - 30} ${ROW_Y[2] + 11} L ${X0 - 2} ${ROW_Y[2] + 11}`} />
        <path d={`M ${fx(2, 287)} ${ROW_Y[2] + BAR_H + 4} L ${fx(2, 287)} ${ROW_Y[2] + BAR_H + 44} L 16 ${ROW_Y[2] + BAR_H + 44} L 16 ${ROW_Y[0] + 11} L ${X0 - 2} ${ROW_Y[0] + 11}`} />
      </g>
      <g fontSize="12" fill="var(--fg-muted)">
        <text x={X0 - 26} y={ROW_Y[1] - 4}>u₁</text>
        <text x={X0 - 26} y={ROW_Y[2] - 4}>u₂</text>
        <text x={22} y={ROW_Y[0] - 6}>u₃</text>
      </g>
      <circle cx={ZX} cy={ROW_Y[1] + BAR_H / 2} r="11" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1.5" />
      <path d={`M ${ZX - 7} ${ROW_Y[1] + 11} h 14 M ${ZX} ${ROW_Y[1] + 4} v 14`} stroke="var(--accent)" strokeWidth="1.5" />
      <text x={ZX} y={ROW_Y[1] + BAR_H / 2 + 30} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--accent)">
        zᵢ
      </text>
    </svg>
  );
}

const ROWS = [
  { t: 1, pos: [...OUTPUT_TAPS.t1, ...FEEDBACK_TAPS.t1.and, FEEDBACK_TAPS.t1.xor] },
  { t: 2, pos: [...OUTPUT_TAPS.t2, ...FEEDBACK_TAPS.t2.and, FEEDBACK_TAPS.t2.xor] },
  { t: 3, pos: [...OUTPUT_TAPS.t3, ...FEEDBACK_TAPS.t3.and, FEEDBACK_TAPS.t3.xor] },
] as const;

/**
 * One Trivium iteration from the 15 tap bits, as in solved problem 7.
 * `bits`: 15 bits in the order (66, 93, 91, 92, 171), (162, 177, 175, 176, 264), (243, 288, 286, 287, 69).
 */
export function TriviumIterationSteps({ bits, title }: { bits: string; title?: string }) {
  const b = bits.replace(/[^01]/g, "");
  if (b.length !== 15) throw new Error("TriviumIterationSteps needs 15 bits");
  const read: Record<number, Bit> = {};
  ROWS.forEach((r, i) => r.pos.forEach((p, k) => (read[p] = b[5 * i + k] === "1" ? 1 : 0)));
  const r = triviumTapsFrom(read);
  const rowBits = ROWS.map((row) => row.pos.map((p) => read[p]).join(""));
  const t = [r.t1, r.t2, r.t3];
  const ands = [r.and1, r.and2, r.and3];
  const u = [r.u1, r.u2, r.u3];
  const grid = (hl: (string | undefined)[], tone: "accent" | "note" | "success" = "accent") => (
    <BitGrid
      rows={ROWS.map((row, i) => ({ label: `t${row.t}`, value: rowBits[i], highlight: hl[i], tone }))}
      spans={[
        { range: "0-1", label: "t" },
        { range: "2-3", label: "AND" },
        { range: "4", label: "XOR" },
      ]}
    />
  );
  const name = (p: readonly number[]) => p.map((x) => `s${x}`);
  const steps: StepData[] = [];
  ROWS.forEach((row, i) => {
    const [a, c] = name(row.pos.slice(0, 2));
    steps.push({
      title: `t${row.t} = ${a} ⊕ ${c} = ${t[i]}`,
      values: { pas: `t${row.t}`, valoare: t[i] },
      detail: `${a} = ${read[row.pos[0]]}, ${c} = ${read[row.pos[1]]}, deci t${row.t} = ${read[row.pos[0]]} ⊕ ${read[row.pos[1]]} = ${t[i]}.`,
      visual: grid(ROWS.map((_, k) => (k === i ? "0-1" : undefined))),
    });
  });
  steps.push({
    title: `z = t1 ⊕ t2 ⊕ t3 = ${r.z}`,
    values: { pas: "z", valoare: r.z },
    detail: `Bitul de ieșire se calculează acum, din t-urile încă neatinse de feedback: ${t.join(" ⊕ ")} = ${r.z}.`,
    visual: grid(["0-1", "0-1", "0-1"], "success"),
  });
  ROWS.forEach((row, i) => {
    const [p, q] = name(row.pos.slice(2, 4));
    const x = name(row.pos.slice(4))[0];
    steps.push({
      title: `u${row.t} = t${row.t} ⊕ ${p}·${q} ⊕ ${x} = ${u[i]}`,
      values: { pas: `u${row.t}`, valoare: u[i] },
      detail: `${p}·${q} = ${read[row.pos[2]]}·${read[row.pos[3]]} = ${ands[i]}; u${row.t} = ${t[i]} ⊕ ${ands[i]} ⊕ ${read[row.pos[4]]} = ${u[i]}.`,
      visual: grid(ROWS.map((_, k) => (k === i ? "2-4" : undefined)), "note"),
    });
  });
  steps.push({
    title: `(s′1, s′94, s′178) = (u3, u1, u2) = (${r.u3}, ${r.u1}, ${r.u2})`,
    values: { pas: "deplasare", valoare: `${r.u3}, ${r.u1}, ${r.u2}` },
    detail: "Fiecare registru se deplasează cu o poziție la dreapta. u3 intră în A (s1), u1 în B (s94), u2 în C (s178); ultimul bit al fiecărui registru iese.",
  });
  return <Stepper title={title ?? "O iterație Trivium"} steps={steps} columns={["pas", "valoare"]} />;
}

/* ------------------------------------------------------------------ Salsa20 */

/** "1..16 201..216" or "101,102" → bytes. */
export function parseByteSpec(spec: string): number[] {
  return spec
    .split(/[\s,]+/)
    .filter(Boolean)
    .flatMap((tok) => {
      const m = tok.match(/^(\d+)\.\.(\d+)$/);
      if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        return Array.from({ length: b - a + 1 }, (_, i) => a + i);
      }
      return [Number(tok)];
    });
}

/** Which part of the expansion input each word holds (slides 88–89). */
const ROLE = ["c", "k", "k", "k", "k", "c", "n", "n", "n", "n", "c", "k", "k", "k", "k", "c"] as const;

function roleMarks(): GridMark[] {
  const at = (role: string) => ROLE.flatMap((r, i) => (r === role ? [[Math.floor(i / 4), i % 4] as [number, number]] : []));
  return [
    { cells: at("c"), tone: "note" },
    { cells: at("k"), tone: "accent" },
    { cells: at("n"), tone: "success" },
  ];
}

const hexRows = (w: readonly Word[]) => matrix4(w).map((row) => row.map(hex8));

/** The 4×4 word state that Salsa20Expansion feeds to Salsa20Hash. */
export function SalsaState({ k, n, title }: { k: string; n: string; title?: string }) {
  const x = wordsFromBytes(expansionInput(parseByteSpec(k), parseByteSpec(n)));
  return <LetterGrid title={title} cells={hexRows(x)} marks={roleMarks()} />;
}

/** quarterround on one column of the expansion state, line by line (slide 81). */
export function QuarterroundSteps({ k, n, column = 0 }: { k: string; n: string; column?: 0 | 1 | 2 | 3 }) {
  const x = wordsFromBytes(expansionInput(parseByteSpec(k), parseByteSpec(n)));
  const g = COLUMN_GROUPS[column];
  const y = g.map((i) => x[i]);
  const { z, steps: arx } = quarterroundSteps(y);
  const val: Record<string, Word> = { y0: y[0], y1: y[1], y2: y[2], y3: y[3] };
  const steps: StepData[] = arx.map((s) => {
    val[`z${s.target}`] = s.result;
    return {
      title: `z${s.target} = ${s.x} ⊕ rol(${s.a} ⊞ ${s.b}, ${s.r})`,
      values: { linie: `z${s.target}`, rezultat: hex8(s.result) },
      detail: `${s.a} ⊞ ${s.b} = ${hex8(s.sum)} (mod 2³²); rotit la stânga cu ${s.r} biți: ${hex8(s.rotated)}; XOR cu ${s.x} = ${hex8(s.old)} dă ${hex8(s.result)}.`,
      visual: (
        <BitGrid
          format="hex"
          rows={[
            { label: s.a, value: hex8(val[s.a] ?? 0) },
            { label: s.b, value: hex8(val[s.b] ?? 0), op: "add" },
            { label: "sumă", value: hex8(s.sum), result: true },
            { label: `rol ${s.r}`, value: hex8(s.rotated) },
            { label: s.x, value: hex8(s.old), op: "xor" },
            { label: `z${s.target}`, value: hex8(s.result), result: true, highlight: "0-7", tone: "success" },
          ]}
        />
      ),
    };
  });
  steps.push({
    title: `Ieșirea: (z0, z1, z2, z3)`,
    values: { linie: "ieșire", rezultat: z.map(hex8).join(" ") },
    detail: `Cele patru cuvinte noi se scriu înapoi pe pozițiile ${g.map((i) => `x${i}`).join(", ")} ale coloanei.`,
  });
  return (
    <Stepper
      title={`quarterround pe (${g.map((i) => `x${i}`).join(", ")})`}
      steps={steps}
      columns={["linie", "rezultat"]}
    />
  );
}

/** Salsa20Hash on the expansion state: 10 doublerounds, then the final ⊞ with the input. */
export function SalsaRounds({ k, n, doublerounds = 10 }: { k: string; n: string; doublerounds?: number }) {
  const x = wordsFromBytes(expansionInput(parseByteSpec(k), parseByteSpec(n)));
  const steps: StepData[] = [
    {
      title: "Starea inițială x",
      values: { pas: "x", x0: hex8(x[0]) },
      detail: "Constantele (violet), cheia (albastru) și n = nonce ‖ contor (verde), ca 16 cuvinte little-endian.",
      visual: <LetterGrid cells={hexRows(x)} marks={roleMarks()} />,
    },
  ];
  let z = x;
  for (let r = 1; r <= doublerounds; r++) {
    z = doubleround(z);
    steps.push({
      title: `După doubleround ${r}`,
      values: { pas: `doubleround ${r}`, x0: hex8(z[0]) },
      detail: r === 1 ? "columnround pe cele patru coloane, apoi rowround pe cele patru linii." : `Încă o rundă dublă (${2 * r} runde elementare).`,
      visual: <LetterGrid cells={hexRows(z)} />,
    });
  }
  const h = salsa20HashWords(x, doublerounds);
  const bytes = bytesFromWords(h);
  steps.push({
    title: "Salsa20Hash(x) = x ⊞ doubleround¹⁰(x)",
    values: { pas: "⊞ x", x0: hex8(h[0]) },
    detail: `Adunarea cuvânt cu cuvânt cu starea inițială. Primul cuvânt, ${hex8(h[0])}, se scrie little-endian ca octeții ${bytes.slice(0, 4).join(", ")}.`,
    visual: <LetterGrid cells={hexRows(h)} marks={[{ cells: [[0, 0]], tone: "success" }]} />,
  });
  return <Stepper title="Salsa20Hash pas cu pas" steps={steps} columns={["pas", "x0"]} />;
}
