/**
 * Module 4 (block-ciphers), lesson sp-and-feistel: a Feistel network run
 * forward and backward. The values come from ../lib/block/feistel (tested);
 * this component only turns them into <Stepper> data with <BitGrid> visuals.
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { andF, binHalf, feistelDecrypt, feistelEncrypt, hexHalf, orF, type RoundFn } from "../lib/block/feistel";

const FNS: Record<string, { fn: RoundFn; op: string; name: string }> = {
  and: { fn: andF, op: "and", name: "AND" },
  or: { fn: orF, op: "or", name: "OR" },
};

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");

function Halves({ l, r, ln, rn }: { l: number; r: number; ln: string; rn: string }) {
  return (
    <BitGrid
      rows={[
        { label: ln, value: binHalf(l) },
        { label: rn, value: binHalf(r) },
      ]}
    />
  );
}

/**
 * Feistel on 4-bit halves (as in solved problem 4). `direction="encrypt"`
 * starts from (L0, R0); `direction="decrypt"` starts from the ciphertext
 * (R_r, L_r) and undoes the rounds from the last one, never inverting f.
 */
export function FeistelSteps({
  l0,
  r0,
  keys,
  f = "and",
  direction = "encrypt",
  title,
}: {
  l0: number;
  r0: number;
  keys: number[];
  f?: "and" | "or";
  direction?: "encrypt" | "decrypt";
  title?: string;
}) {
  const F = FNS[f];
  const enc = feistelEncrypt(l0, r0, keys, F.fn);
  const [cl, cr] = enc.out;
  const rnd = keys.length;
  const cHex = `${hexHalf(cl)}${hexHalf(cr)}`;

  if (direction === "encrypt") {
    const steps: StepData[] = [
      {
        title: "Start",
        values: { i: "—", f: "—", L: hexHalf(l0), R: hexHalf(r0), C: "—" },
        detail: <>Blocul de 8 biți se împarte în L₀ = {hexHalf(l0)} și R₀ = {hexHalf(r0)}.</>,
        visual: <Halves l={l0} r={r0} ln="L₀" rn="R₀" />,
      },
    ];
    let pl = l0;
    let pr = r0;
    for (const s of enc.rounds) {
      const i = sub(s.i);
      const im = sub(s.i - 1);
      steps.push({
        title: `Runda ${s.i}`,
        values: { i: s.i, f: hexHalf(s.f), L: hexHalf(s.l), R: hexHalf(s.r), C: "—" },
        detail: (
          <>
            f(R{im}, K{i}) = {hexHalf(pr)} {F.name} {hexHalf(s.k)} = {hexHalf(s.f)}. Apoi L{i} = R{im} = {hexHalf(s.l)} și R{i} = L{im} ⊕ f = {hexHalf(pl)} ⊕ {hexHalf(s.f)} = {hexHalf(s.r)}.
          </>
        ),
        visual: (
          <BitGrid
            rows={[
              { label: `R${im}`, value: binHalf(pr) },
              { label: `K${i}`, value: binHalf(s.k), op: F.op },
              { label: "f", value: binHalf(s.f), result: true },
              { label: `L${im}`, value: binHalf(pl), op: "xor" },
              { label: `R${i}`, value: binHalf(s.r), result: true, tone: "accent" },
            ]}
          />
        ),
      });
      pl = s.l;
      pr = s.r;
    }
    steps.push({
      title: "Interschimbarea finală",
      values: { i: "—", f: "—", L: hexHalf(cr), R: hexHalf(cl), C: cHex },
      detail: (
        <>
          După ultima rundă jumătățile se scriu în ordinea (R{sub(rnd)}, L{sub(rnd)}): C = {cHex}.
        </>
      ),
      visual: <Halves l={cl} r={cr} ln={`R${sub(rnd)}`} rn={`L${sub(rnd)}`} />,
    });
    return <Stepper title={title ?? `Criptare Feistel, ${rnd} runde, f = R ${F.name} K`} steps={steps} columns={["i", "f", "L", "R", "C"]} />;
  }

  const dec = feistelDecrypt(cl, cr, keys, F.fn);
  const steps: StepData[] = [
    {
      title: "Start",
      values: { runda: "—", f: "—", L: hexHalf(enc.rounds[rnd - 1].l), R: hexHalf(enc.rounds[rnd - 1].r) },
      detail: (
        <>
          Din C = {cHex} citești R{sub(rnd)} = {hexHalf(cl)} (stânga) și L{sub(rnd)} = {hexHalf(cr)} (dreapta).
        </>
      ),
      visual: <Halves l={cr} r={cl} ln={`L${sub(rnd)}`} rn={`R${sub(rnd)}`} />,
    },
  ];
  let curL = cr;
  let curR = cl;
  for (const s of dec.rounds) {
    const i = sub(s.i);
    const im = sub(s.i - 1);
    steps.push({
      title: `Anulezi runda ${s.i}`,
      values: { runda: s.i, f: hexHalf(s.f), L: hexHalf(s.l), R: hexHalf(s.r) },
      detail: (
        <>
          R{im} = L{i} = {hexHalf(s.r)}. Recalculezi f(L{i}, K{i}) = {hexHalf(curL)} {F.name} {hexHalf(s.k)} = {hexHalf(s.f)}, apoi L{im} = R{i} ⊕ f = {hexHalf(curR)} ⊕ {hexHalf(s.f)} = {hexHalf(s.l)}.
        </>
      ),
      visual: (
        <BitGrid
          rows={[
            { label: `L${i}`, value: binHalf(curL) },
            { label: `K${i}`, value: binHalf(s.k), op: F.op },
            { label: "f", value: binHalf(s.f), result: true },
            { label: `R${i}`, value: binHalf(curR), op: "xor" },
            { label: `L${im}`, value: binHalf(s.l), result: true, tone: "accent" },
          ]}
        />
      ),
    });
    curL = s.l;
    curR = s.r;
  }
  steps.push({
    title: "Textul clar",
    values: { runda: "—", f: "—", L: hexHalf(dec.out[0]), R: hexHalf(dec.out[1]) },
    detail: (
      <>
        L₀ ∥ R₀ = {hexHalf(dec.out[0])}
        {hexHalf(dec.out[1])}: ai refăcut mesajul fără să inversezi f.
      </>
    ),
    visual: <Halves l={dec.out[0]} r={dec.out[1]} ln="L₀" rn="R₀" />,
  });
  return <Stepper title={title ?? `Decriptare Feistel: subcheile în ordine inversă`} steps={steps} columns={["runda", "f", "L", "R"]} />;
}
