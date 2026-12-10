/**
 * Module 4 AES instruments: the 4×4 state through one round, the key
 * expansion word by word, the whole cipher round by round, and the S-box.
 * Every value comes from ../lib/block/aes (tested against FIPS-197); these
 * components only lay it out with <LetterGrid>, <BitGrid> and <Stepper>.
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { LetterGrid, type GridMark } from "@/components/mdx/LetterGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { hex2 } from "../lib/block/gf256";
import { NB, SBOX, column, encryptTrace, expandKeyTrace, fromHex, roundKey, stateRows, toHex } from "../lib/block/aes";

const COLS = ["0", "1", "2", "3"];
const ROWS = ["0", "1", "2", "3"];
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const w = (x: readonly number[]) => toHex(x);

/** The 4×4 state of 16 hex bytes (written column by column, as they are read in). */
export function AesState({ hex, title, marks }: { hex: string; title?: string; marks?: GridMark[] }) {
  return <State bytes={fromHex(hex)} title={title} marks={marks} />;
}

function State({ bytes, title, marks }: { bytes: readonly number[]; title?: string; marks?: GridMark[] }) {
  return <LetterGrid title={title} cells={stateRows(bytes)} rowHeaders={ROWS} colHeaders={COLS} marks={marks} />;
}

/** One AES round on the 4×4 state: start, SubBytes, ShiftRows, MixColumns, AddRoundKey. */
export function AesRoundSteps({ plaintext, cipherKey, round = 1, title }: { plaintext: string; cipherKey: string; round?: number; title?: string }) {
  const tr = encryptTrace(fromHex(plaintext), fromHex(cipherKey));
  const r = tr.rounds[round - 1];
  const last = !r.mixColumns;
  const s00 = r.start[0];
  const col0 = (b: readonly number[]) => w(column(b, 0));
  const steps: StepData[] = [
    {
      title: `Începutul rundei ${round}`,
      values: { pas: "start", "coloana 0": col0(r.start) },
      detail:
        round === 1 ? (
          <>Textul clar, scris coloană cu coloană, după XOR cu cheia de rundă k₀ (primele 4 cuvinte ale cheii). Aceasta este starea pe care o primește runda 1.</>
        ) : (
          <>Starea de la sfârșitul rundei {round - 1}.</>
        ),
      visual: <State bytes={r.start} />,
    },
    {
      title: "SubBytes",
      values: { pas: "SubBytes", "coloana 0": col0(r.subBytes) },
      detail: (
        <>
          Fiecare octet trece prin S-box, independent de ceilalți. De exemplu s₀,₀ = {hex2(s00)}: rândul {hex2(s00)[0]}, coloana {hex2(s00)[1]} din S-box dau {hex2(r.subBytes[0])}.
        </>
      ),
      visual: <State bytes={r.subBytes} marks={[{ cells: [[0, 0]], tone: "accent" }]} />,
    },
    {
      title: "ShiftRows",
      values: { pas: "ShiftRows", "coloana 0": col0(r.shiftRows) },
      detail: (
        <>
          Rândul 0 rămâne pe loc, rândul 1 se rotește cu o poziție la stânga, rândul 2 cu două, rândul 3 cu trei. Noua coloană 0 adună câte un octet din fiecare coloană veche: {col0(r.shiftRows)}.
        </>
      ),
      visual: (
        <State
          bytes={r.shiftRows}
          marks={[
            { row: 1, tone: "note" },
            { row: 2, tone: "accent" },
            { row: 3, tone: "success" },
          ]}
        />
      ),
    },
  ];
  if (!last) {
    steps.push({
      title: "MixColumns",
      values: { pas: "MixColumns", "coloana 0": col0(r.mixColumns!) },
      detail: (
        <>
          Fiecare coloană se înmulțește cu matricea fixă în GF(2⁸). Coloana 0: ({col0(r.shiftRows)}) devine ({col0(r.mixColumns!)}). Fiecare octet nou depinde de toți cei patru octeți vechi ai coloanei.
        </>
      ),
      visual: <State bytes={r.mixColumns!} marks={[{ col: 0, tone: "accent" }]} />,
    });
  }
  steps.push(
    {
      title: `Cheia de rundă k${sub(round)}`,
      values: { pas: `k${sub(round)}`, "coloana 0": col0(r.key) },
      detail: (
        <>
          Cuvintele w{sub(NB * round)}…w{sub(NB * round + 3)} ale cheii expandate, scrise tot coloană cu coloană: coloana c a cheii este cuvântul w{sub(NB * round)}+c.
        </>
      ),
      visual: <State bytes={r.key} />,
    },
    {
      title: "AddRoundKey",
      values: { pas: "AddRoundKey", "coloana 0": col0(r.end) },
      detail: (
        <>
          XOR octet cu octet între starea de după {last ? "ShiftRows" : "MixColumns"} și k{sub(round)}. De exemplu {hex2((r.mixColumns ?? r.shiftRows)[0])} ⊕ {hex2(r.key[0])} = {hex2(r.end[0])}.
          {last ? " Aceasta este ultima rundă: starea este textul criptat." : ` Starea intră în runda ${round + 1}.`}
        </>
      ),
      visual: <State bytes={r.end} marks={[{ cells: [[0, 0]], tone: "success" }]} />,
    },
  );
  return <Stepper title={title ?? `Runda ${round} pe tabloul de stare`} steps={steps} columns={["pas", "coloana 0"]} />;
}

/** The whole cipher: the state after the initial AddRoundKey and after each round. */
export function AesCipherRounds({ plaintext, cipherKey, title }: { plaintext: string; cipherKey: string; title?: string }) {
  const tr = encryptTrace(fromHex(plaintext), fromHex(cipherKey));
  const nr = tr.rounds.length;
  const steps: StepData[] = [
    {
      title: "Textul clar",
      values: { etapa: "intrare", stare: w(tr.input) },
      detail: <>Cei 16 octeți ai blocului se scriu în tabloul de stare coloană cu coloană.</>,
      visual: <State bytes={tr.input} />,
    },
    {
      title: "AddRoundKey cu k₀",
      values: { etapa: "k₀", stare: w(tr.rounds[0].start) },
      detail: <>Înainte de prima rundă, starea se combină prin XOR cu primele 4 cuvinte ale cheii expandate.</>,
      visual: <State bytes={tr.rounds[0].start} />,
    },
    ...tr.rounds.map((r) => ({
      title: `După runda ${r.round}`,
      values: { etapa: `runda ${r.round}`, stare: w(r.end) },
      detail:
        r.round < nr ? (
          <>SubBytes, ShiftRows, MixColumns și AddRoundKey cu k{sub(r.round)}.</>
        ) : (
          <>Ultima rundă: SubBytes, ShiftRows și AddRoundKey cu k{sub(r.round)}, fără MixColumns. Starea citită coloană cu coloană este textul criptat.</>
        ),
      visual: <State bytes={r.end} />,
    })),
  ];
  return <Stepper title={title ?? `Criptarea AES în ${nr} runde`} steps={steps} columns={["etapa", "stare"]} />;
}

/** Key expansion word by word: temp, RotWord, SubWord, Rcon, w[i − Nk] and the new word. */
export function AesKeyExpansionSteps({ cipherKey, from, count = 8, title }: { cipherKey: string; from?: number; count?: number; title?: string }) {
  const { nk, steps: trace } = expandKeyTrace(fromHex(cipherKey));
  const start = from ?? nk;
  const picked = trace.filter((s) => s.i >= start).slice(0, count);
  const steps: StepData[] = picked.map((s) => {
    const rows: { label: string; value: string; op?: string; result?: boolean }[] = [{ label: `w${sub(s.i - 1)}`, value: w(s.prev) }];
    if (s.rot) rows.push({ label: "RotWord", value: w(s.rot), op: "rol" });
    if (s.sub) rows.push({ label: "SubWord", value: w(s.sub), op: "S" });
    if (s.rcon) rows.push({ label: `Rcon${sub(s.i / nk)}`, value: w(s.rcon), op: "xor" });
    if (s.rcon) rows.push({ label: "temp", value: w(s.temp), result: true });
    rows.push({ label: `w${sub(s.i - nk)}`, value: w(s.back), op: "xor" });
    rows.push({ label: `w${sub(s.i)}`, value: w(s.w), result: true });
    const kind = s.rot ? "multiplu de Nk" : s.sub ? "Nk = 8, i mod 8 = 4" : "obișnuit";
    return {
      title: `w${sub(s.i)} = ${w(s.w)}`,
      values: { i: s.i, caz: kind, [`w[i]`]: w(s.w) },
      detail: s.rot ? (
        <>
          i = {s.i} este multiplu de Nk = {nk}: rotești w{sub(s.i - 1)} cu un octet ({w(s.rot)}), treci fiecare octet prin S-box ({w(s.sub!)}), adaugi Rcon{sub(s.i / nk)} = {w(s.rcon!)} și obții temp = {w(s.temp)}. Apoi w{sub(s.i)} = w{sub(s.i - nk)} ⊕ temp.
        </>
      ) : s.sub ? (
        <>Cheie de 256 de biți și i mod 8 = 4: temp = SubWord(w{sub(s.i - 1)}), fără rotație și fără Rcon.</>
      ) : (
        <>
          i = {s.i} nu este multiplu de Nk: w{sub(s.i)} = w{sub(s.i - nk)} ⊕ w{sub(s.i - 1)}, un singur XOR.
        </>
      ),
      visual: <BitGrid format="hex" rows={rows} />,
    };
  });
  return <Stepper title={title ?? "Extinderea cheii, cuvânt cu cuvânt"} steps={steps} columns={["i", "caz", "w[i]"]} />;
}

/** All round keys k₀ … k_Nr, one per row, as 4 words. */
export function AesRoundKeys({ cipherKey, title }: { cipherKey: string; title?: string }) {
  const { words, nr } = expandKeyTrace(fromHex(cipherKey));
  const cells = Array.from({ length: nr + 1 }, (_, r) => roundKey(words, r)).map((k) =>
    [0, 1, 2, 3].map((c) => k.slice(4 * c, 4 * c + 4).map(hex2).join("")),
  );
  return (
    <LetterGrid
      title={title}
      cells={cells}
      rowHeaders={Array.from({ length: nr + 1 }, (_, r) => `k${sub(r)}`)}
      colHeaders={["w₄ᵣ", "w₄ᵣ₊₁", "w₄ᵣ₊₂", "w₄ᵣ₊₃"]}
      marks={[{ row: 0, tone: "note" }]}
    />
  );
}

/** The S-box as a 16×16 table, row = first hex digit, column = second; optional marked bytes. */
export function AesSbox({ mark, title }: { mark?: string[]; title?: string }) {
  const digits = [..."0123456789abcdef"];
  const cells = digits.map((_, x) => digits.map((__, y) => hex2(SBOX[16 * x + y])));
  const marks: GridMark[] = (mark ?? []).map((m) => {
    const b = parseInt(m, 16);
    return { cells: [[b >> 4, b & 15]], tone: "accent" as const };
  });
  return <LetterGrid title={title} cells={cells} rowHeaders={digits} colHeaders={digits} marks={marks} />;
}

