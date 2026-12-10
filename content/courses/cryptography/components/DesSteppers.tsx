/**
 * Module 4 (block-ciphers), DES instruments. Every value comes from
 * ../lib/block/des (tested against Table 2.3.5 and published vectors); these
 * components only lay it out as <Stepper>, <BitGrid> and <LetterGrid>.
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { LetterGrid } from "@/components/mdx/LetterGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { bitsToHex, chunks, hexToBits, xorBits } from "../lib/block/bits";
import { SBOX, desTrace, keySchedule, roundFunction, sboxLookup } from "../lib/block/des";

/** Professor's worked example, Table 2.3.5 (slides 70–72). */
const EXAMPLE_M = "123456ABCD132536";
const EXAMPLE_K = "AABB09182736CCDD";

const hex = bitsToHex;
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const sixGroups = (n: number) => Array.from({ length: n }, (_, j) => ({ range: `${6 * j}-${6 * j + 5}`, label: `B${sub(j + 1)}` }));
const fourGroups = Array.from({ length: 8 }, (_, j) => ({ range: `${4 * j}-${4 * j + 3}`, label: `S${j + 1}` }));

/**
 * One DES round, inside f: E(R), ⊕ K, the eight S-boxes, P, then ⊕ L.
 * Defaults to round `round` (1–16) of the professor's example; or pass L, R, K
 * directly (hex or bits).
 */
export function DesRoundSteps({
  block = EXAMPLE_M,
  keyHex = EXAMPLE_K,
  round = 1,
  title,
}: {
  block?: string;
  keyHex?: string;
  round?: number;
  title?: string;
}) {
  const t = desTrace(block, keyHex);
  const prev = round === 1 ? { L: t.L0, R: t.R0 } : t.rounds[round - 2];
  const cur = t.rounds[round - 1];
  const f = roundFunction(prev.R, cur.K);
  const i = sub(round);
  const p = sub(round - 1);
  const newR = xorBits(prev.L, f.output);
  const steps: StepData[] = [
    {
      title: "Intrarea rundei",
      values: { operație: "—", rezultat: `L${p} = ${hex(prev.L)}, R${p} = ${hex(prev.R)}` },
      detail: (
        <>
          Runda {round} primește L{p} = {hex(prev.L)} și R{p} = {hex(prev.R)}. Doar R{p} intră în funcția f; L{p} așteaptă până la ultimul XOR.
        </>
      ),
      visual: <BitGrid rows={[{ label: `L${p}`, value: prev.L }, { label: `R${p}`, value: prev.R, tone: "accent", highlight: "0-31" }]} />,
    },
    {
      title: "Expansiunea E: 32 → 48 de biți",
      values: { operație: "E", rezultat: `E(R${p}) = ${hex(f.expanded)}` },
      detail: (
        <>
          E scrie R{p} în opt grupe de câte 6 biți. Fiecare grupă ia 4 biți ai săi și împrumută câte un bit de la vecini (primul și ultimul bit, colorați). Așa, 16 biți ai lui R apar de două ori.
        </>
      ),
      visual: (
        <BitGrid
          group={6}
          rows={[{ label: `E(R${p})`, value: f.expanded, highlight: Array.from({ length: 8 }, (_, j) => `${6 * j}, ${6 * j + 5}`).join(", "), tone: "note" }]}
          spans={sixGroups(8)}
        />
      ),
    },
    {
      title: `XOR cu subcheia K${i}`,
      values: { operație: "⊕ K", rezultat: `B = ${hex(f.mixed)}` },
      detail: (
        <>
          B = E(R{p}) ⊕ K{i} = {hex(f.expanded)} ⊕ {hex(f.K)} = {hex(f.mixed)}. Acesta e singurul loc din rundă unde intră cheia.
        </>
      ),
      visual: (
        <BitGrid
          group={6}
          rows={[
            { label: `E(R${p})`, value: f.expanded },
            { label: `K${i}`, value: f.K, op: "xor" },
            { label: "B", value: f.mixed, result: true },
          ]}
          spans={sixGroups(8)}
        />
      ),
    },
    {
      title: "Cutiile S: 48 → 32 de biți",
      values: { operație: "S", rezultat: `S(B) = ${hex(f.substituted)}` },
      detail: (
        <>
          {f.lookups.map((l, j) => (
            <span key={j}>
              S{l.box}({l.input}) = S{l.box}[{l.row}, {l.col}] = {l.value} = {l.output}
              {j < 7 ? "; " : "."}
            </span>
          ))}
        </>
      ),
      visual: <BitGrid rows={[{ label: "S(B)", value: f.substituted, tone: "accent", highlight: "0-31" }]} spans={fourGroups} />,
    },
    {
      title: "Permutarea P",
      values: { operație: "P", rezultat: `f = ${hex(f.output)}` },
      detail: (
        <>
          P mută cei 32 de biți: bitul 16 al lui S(B) ajunge primul, bitul 7 al doilea și așa mai departe. Biții unei cutii S ajung în patru cutii diferite la runda următoare. Rezultatul este f(R{p}, K{i}) = {hex(f.output)}.
        </>
      ),
      visual: <BitGrid rows={[{ label: "S(B)", value: f.substituted }, { label: "P(S(B))", value: f.output, result: true }]} />,
    },
    {
      title: `R${i} = L${p} ⊕ f`,
      values: { operație: "⊕ L", rezultat: `L${i} = ${hex(cur.L)}, R${i} = ${hex(newR)}` },
      detail: (
        <>
          R{i} = L{p} ⊕ f(R{p}, K{i}) = {hex(prev.L)} ⊕ {hex(f.output)} = {hex(newR)}, iar L{i} = R{p} = {hex(cur.L)}. Valorile coincid cu rândul {round} din Tabelul 2.3.5.
        </>
      ),
      visual: (
        <BitGrid
          rows={[
            { label: `L${p}`, value: prev.L },
            { label: "f", value: f.output, op: "xor" },
            { label: `R${i}`, value: newR, result: true },
          ]}
        />
      ),
    },
  ];
  return <Stepper title={title ?? `Runda ${round}, pas cu pas`} steps={steps} columns={["operație", "rezultat"]} />;
}

/** One S-box as a 4 × 16 table, with the row, the column and the cell of `input` (6 bits) marked. */
export function SboxTable({ box = 1, input, title }: { box?: number; input?: string; title?: string }) {
  const cells = SBOX[box - 1].map((row) => row.map(String));
  const hit = input ? sboxLookup(box, input) : undefined;
  return (
    <LetterGrid
      title={title ?? (hit ? `S${box}(${hit.input}): linia ${hit.row}, coloana ${hit.col}` : `Cutia S${box}`)}
      cells={cells}
      rowHeaders={["0", "1", "2", "3"]}
      colHeaders={Array.from({ length: 16 }, (_, c) => String(c))}
      marks={
        hit
          ? [
              { row: hit.row, tone: "note" },
              { col: hit.col, tone: "note" },
              { cells: [[hit.row, hit.col]], tone: "accent" },
            ]
          : []
      }
    />
  );
}

/** All 16 rounds of the professor's example (or another block and key): Li, Ri, Ki in hex. */
export function DesRoundsSteps({ block = EXAMPLE_M, keyHex = EXAMPLE_K, title }: { block?: string; keyHex?: string; title?: string }) {
  const t = desTrace(block, keyHex);
  const steps: StepData[] = [
    {
      title: "Permutarea inițială IP",
      values: { L: hex(t.L0), R: hex(t.R0), K: "—" },
      detail: (
        <>
          IP({hex(t.input)}) = {hex(t.ip)}, deci L₀ = {hex(t.L0)} și R₀ = {hex(t.R0)}.
        </>
      ),
      visual: <BitGrid format="hex" rows={[{ label: "M", value: hex(t.input) }, { label: "IP(M)", value: hex(t.ip), result: true }]} />,
    },
    ...t.rounds.map((r, k) => {
      const prev = k === 0 ? { L: t.L0, R: t.R0 } : t.rounds[k - 1];
      return {
        title: `Runda ${r.i}`,
        values: { L: hex(r.L), R: hex(r.R), K: hex(r.K) },
        detail: (
          <>
            L{sub(r.i)} = R{sub(r.i - 1)} = {hex(r.L)}; R{sub(r.i)} = L{sub(r.i - 1)} ⊕ f(R{sub(r.i - 1)}, K{sub(r.i)}) = {hex(prev.L)} ⊕ {hex(r.f.output)} = {hex(r.R)}.
          </>
        ),
        visual: (
          <BitGrid
            format="hex"
            rows={[
              { label: `L${sub(r.i)}`, value: hex(r.L), tone: "note" as const, highlight: "0-3" },
              { label: `R${sub(r.i)}`, value: hex(r.R), tone: "accent" as const, highlight: "0-3" },
            ]}
          />
        ),
      };
    }),
    {
      title: "Interschimbarea finală și IP⁻¹",
      values: { L: "—", R: "—", K: "—" },
      detail: (
        <>
          După runda 16 jumătățile se scriu invers, R₁₆ ∥ L₁₆ = {hex(t.preoutput)}, apoi IP⁻¹ dă criptotextul C = {hex(t.output)}.
        </>
      ),
      visual: <BitGrid format="hex" rows={[{ label: "R₁₆ ∥ L₁₆", value: hex(t.preoutput) }, { label: "C", value: hex(t.output), result: true }]} />,
    },
  ];
  return <Stepper title={title ?? `DES: ${hex(t.input)} cu cheia ${hex(keySchedule(keyHex).key)}`} steps={steps} columns={["L", "R", "K"]} />;
}

/** The key schedule: PC-1, then the rotation and PC-2 of every round. */
export function KeyScheduleSteps({ keyHex = EXAMPLE_K, rounds = 16, title }: { keyHex?: string; rounds?: number; title?: string }) {
  const s = keySchedule(keyHex);
  const halves = (C: string, D: string, op?: string) => (
    <BitGrid
      group={7}
      rows={[
        { label: "C", value: C, op, tone: "note" as const, highlight: op ? "0-27" : undefined },
        { label: "D", value: D, op, tone: "accent" as const, highlight: op ? "0-27" : undefined },
      ]}
    />
  );
  const parity = chunks(s.key, 8)
    .map((_, b) => 8 * b + 7)
    .join(", ");
  const steps: StepData[] = [
    {
      title: "Cheia și PC-1",
      values: { v: "—", C: hex(s.C0), D: hex(s.D0), K: "—" },
      detail: (
        <>
          Cheia {hex(s.key)} are 64 de biți. Biții de paritate 8, 16, …, 64 (colorați) nu trec prin PC-1. Ceilalți 56 sunt rearanjați și împărțiți: C₀ = {hex(s.C0)}, D₀ = {hex(s.D0)}, câte 28 de biți.
        </>
      ),
      visual: (
        <div className="flex w-full min-w-0 flex-col gap-3">
          <BitGrid group={8} rows={[{ label: "K", value: s.key, highlight: parity, tone: "warn" }]} />
          {halves(s.C0, s.D0)}
        </div>
      ),
    },
    ...s.rounds.slice(0, rounds).map((r) => ({
      title: `Runda ${r.i}: rotație cu ${r.shift}`,
      values: { v: r.shift, C: hex(r.C), D: hex(r.D), K: hex(r.K) },
      detail: (
        <>
          C{sub(r.i)} și D{sub(r.i)} se obțin rotind la stânga C{sub(r.i - 1)} și D{sub(r.i - 1)} cu {r.shift} {r.shift === 1 ? "poziție" : "poziții"}. PC-2 alege 48 din cei 56 de biți ai lui C{sub(r.i)} ∥ D{sub(r.i)}: K{sub(r.i)} = {hex(r.K)}.
        </>
      ),
      visual: (
        <div className="flex w-full min-w-0 flex-col gap-3">
          {halves(r.C, r.D, "rol")}
          <BitGrid group={6} rows={[{ label: `K${sub(r.i)}`, value: r.K, result: true }]} />
        </div>
      ),
    })),
  ];
  return <Stepper title={title ?? `Subcheile pentru K = ${hex(s.key)}`} steps={steps} columns={["v", "C", "D", "K"]} />;
}

/** Two 64-bit blocks given in hex, bit by bit, with the differing bits marked (avalanche). */
export function DesDiff({ a, b, labels = ["C", "C′"], title }: { a: string; b: string; labels?: [string, string]; title?: string }) {
  return (
    <BitGrid
      title={title}
      wrap={32}
      rows={[
        { label: labels[0], value: hexToBits(a) },
        { label: labels[1], value: hexToBits(b) },
      ]}
      diff={[0, 1]}
    />
  );
}
