/**
 * Module 2 steppers: the steps come from ../lib/classical (tested); these
 * components only turn them into <Stepper> data, with <LetterGrid> visuals.
 */
import { LetterGrid, type GridMark } from "@/components/mdx/LetterGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { extendedEuclid, mod } from "../lib/classical/modular";
import { playfairDecryptSteps, playfairEncryptSteps, playfairSquare, rows5, type PlayfairRule } from "../lib/classical/playfair";
import { adfgxEncrypt, adfgxSquare, adfgvxSquare } from "../lib/classical/adfgvx";
import { rowsOf } from "../lib/classical/fractionation";
import { keyRanks } from "../lib/classical/alphabet";
import { columnLengths } from "../lib/classical/transposition";

const RULE: Record<PlayfairRule, string> = {
  row: "aceeași linie",
  column: "aceeași coloană",
  rectangle: "dreptunghi",
};

/** Extended Euclid for a and n, as the table of slide 110, and the inverse when it exists. */
export function EuclidSteps({ a, n }: { a: number; n: number }) {
  const { rows, d, x } = extendedEuclid(a, n);
  const steps: StepData[] = rows.map((r) => {
    if (r.q === null) {
      const inv = d === 1 ? mod(x, n) : null;
      return {
        title: `r₁ = 0: d = ${r.r0}`,
        values: { r0: r.r0, r1: r.r1, q: "—", x0: r.x0, y0: r.y0 },
        detail:
          inv !== null
            ? `${a}·(${r.x0}) + ${n}·(${r.y0}) = 1, deci ${a}⁻¹ ≡ ${r.x0} ≡ ${inv} (mod ${n}).`
            : `cmmdc(${a}, ${n}) = ${d} ≠ 1, deci ${a} nu are invers modulo ${n}.`,
      };
    }
    return {
      title: `q = ⌊${r.r0} / ${r.r1}⌋ = ${r.q}`,
      values: { r0: r.r0, r1: r.r1, q: r.q, x0: r.x0, y0: r.y0 },
      detail: `Noul rest: ${r.r0} − ${r.q}·${r.r1} = ${r.r0 - r.q * r.r1}. Noul x: ${r.x0} − ${r.q}·${r.x1} = ${r.x0 - r.q * r.x1}. Noul y: ${r.y0} − ${r.q}·${r.y1} = ${r.y0 - r.q * r.y1}.`,
    };
  });
  return <Stepper title={`Euclid extins pentru a = ${a}, n = ${n}`} steps={steps} columns={["r0", "r1", "q", "x0", "y0"]} />;
}

/** Playfair, pair by pair, with the square and the rule of each pair. */
export function PlayfairSteps({ text, keyword, decrypt = false }: { text: string; keyword: string; decrypt?: boolean }) {
  const rows = rows5(playfairSquare(keyword));
  const data = decrypt ? playfairDecryptSteps(text, keyword) : playfairEncryptSteps(text, keyword);
  const steps: StepData[] = data.map((s) => {
    const marks: GridMark[] = [];
    if (s.rule === "rectangle") marks.push({ rect: [s.from[0], s.from[1]], tone: "note" });
    else if (s.rule === "row") marks.push({ row: s.from[0][0], tone: "note" });
    else marks.push({ col: s.from[0][1], tone: "note" });
    marks.push({ cells: [s.from[0], s.from[1]] }, { cells: [s.to[0], s.to[1]], tone: "success" });
    const how =
      s.rule === "rectangle"
        ? "Fiecare literă trece în colțul de pe aceeași linie, în coloana celeilalte litere."
        : s.rule === "row"
          ? decrypt
            ? "Fiecare literă se înlocuiește cu vecina din stânga (ciclic)."
            : "Fiecare literă se înlocuiește cu vecina din dreapta (ciclic)."
          : decrypt
            ? "Fiecare literă se înlocuiește cu cea de deasupra (ciclic)."
            : "Fiecare literă se înlocuiește cu cea de dedesubt (ciclic).";
    return {
      title: `${s.pair} → ${s.out}`,
      values: { pereche: s.pair, regula: RULE[s.rule], rezultat: s.out },
      detail: how,
      visual: <LetterGrid cells={rows} marks={marks} />,
    };
  });
  return <Stepper title={`Playfair, cheia ${keyword}: ${decrypt ? "decriptare" : "criptare"}`} steps={steps} columns={["pereche", "regula", "rezultat"]} />;
}

/** ADFGX / ADFGVX in two stages: fractionation letter by letter, then the columns. */
export function AdfgxSteps({ text, squareKey, transKey, variant = "adfgx" }: { text: string; squareKey: string; transKey: string; variant?: "adfgx" | "adfgvx" }) {
  const sq = variant === "adfgx" ? adfgxSquare(squareKey) : adfgvxSquare(squareKey);
  const rows = rowsOf(sq);
  const r = adfgxEncrypt(text, sq, transKey);
  const steps: StepData[] = [...r.normalized].map((ch, i) => {
    const idx = sq.cells.indexOf(ch);
    const at: [number, number] = [Math.floor(idx / sq.size), idx % sq.size];
    return {
      title: `${ch} → ${r.fractionated.slice(2 * i, 2 * i + 2)}`,
      values: { etapa: "1. substituție", simbol: ch, rezultat: r.fractionated.slice(2 * i, 2 * i + 2) },
      detail: `Litera ${ch} stă pe linia ${sq.labels[at[0]]} și coloana ${sq.labels[at[1]]}.`,
      visual: <LetterGrid cells={rows} colHeaders={[...sq.labels]} rowHeaders={[...sq.labels]} marks={[{ row: at[0], tone: "note" }, { col: at[1], tone: "note" }, { cells: [at] }]} />,
    };
  });
  const m = transKey.length;
  const ranks = keyRanks(transKey);
  const lengths = columnLengths(r.fractionated.length, m);
  const table = r.table.map((row) => [...row, ...Array(m - row.length).fill("")]);
  steps.push({
    title: "Tabloul de transpoziție",
    values: { etapa: "2. transpoziție", simbol: transKey, rezultat: `${r.fractionated.length} simboluri` },
    detail: `Șirul ${r.fractionated} se scrie pe linii sub cheia ${transKey}; coloanele au lungimile ${lengths.join(", ")}.`,
    visual: <LetterGrid cells={[[...transKey], ...table]} colHeaders={ranks.map(String)} marks={[{ row: 0, tone: "note" }]} />,
  });
  let pos = 0;
  ranks
    .map((rank, c) => ({ rank, c }))
    .sort((a, b) => a.rank - b.rank)
    .forEach(({ rank, c }) => {
      const col = r.cipher.slice(pos, pos + lengths[c]);
      pos += lengths[c];
      steps.push({
        title: `Coloana ${rank}: ${col}`,
        values: { etapa: "2. transpoziție", simbol: transKey[c], rezultat: col },
        detail: `Citești de sus în jos coloana de sub ${transKey[c]} (rangul ${rank}).`,
        visual: <LetterGrid cells={[[...transKey], ...table]} colHeaders={ranks.map(String)} marks={[{ row: 0, tone: "note" }, { col: c }]} empty="" />,
      });
    });
  return (
    <Stepper
      title={`${variant.toUpperCase()}: ${squareKey} + ${transKey}`}
      steps={steps}
      columns={["etapa", "simbol", "rezultat"]}
    />
  );
}
