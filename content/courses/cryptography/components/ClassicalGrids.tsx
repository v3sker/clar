/**
 * Module 2 grids. Every cell and mark is computed by ../lib/classical (tested);
 * these components only hand the result to the shared <LetterGrid>.
 */
import { LetterGrid, type GridMark } from "@/components/mdx/LetterGrid";
import { LATIN, codes, denseRanks, keyRanks, lettersOnly, mixedAlphabet } from "../lib/classical/alphabet";
import { adfgvxSquare, adfgxSquare } from "../lib/classical/adfgvx";
import { square, rowsOf } from "../lib/classical/fractionation";
import { playfairSquare, rows5 } from "../lib/classical/playfair";
import { affineAlphabet, caesarEncrypt } from "../lib/classical/substitution";
import { extendKey, tabulaRecta, vigenereEncrypt } from "../lib/classical/vigenere";
import { writeRows } from "../lib/classical/transposition";

/**
 * A columnar transposition table: the key, its ranks as column headers, the
 * text written by rows. `variant="myszkowski"` uses shared ranks for equal
 * letters. `highlight` marks the column read first.
 */
export function TranspositionTable({
  text,
  keyword,
  filler,
  variant = "columnar",
  title,
  highlightRank,
}: {
  text: string;
  keyword: string;
  filler?: string;
  variant?: "columnar" | "myszkowski";
  title?: string;
  highlightRank?: number;
}) {
  const m = keyword.length;
  let t = text;
  if (filler && t.length % m) t += filler.slice(0, m - (t.length % m));
  const ranks = variant === "myszkowski" ? denseRanks(keyword) : keyRanks(keyword);
  const rows = writeRows(t, m).map((r) => [...r, ...Array(m - r.length).fill("")]);
  const marks: GridMark[] = [];
  if (highlightRank !== undefined) ranks.forEach((r, c) => r === highlightRank && marks.push({ col: c }));
  return (
    <LetterGrid
      title={title}
      cells={[[...keyword.toUpperCase()], ...rows]}
      colHeaders={ranks.map(String)}
      marks={[{ row: 0, tone: "note" }, ...marks]}
      empty="∅"
    />
  );
}

type SquareKind = "playfair" | "polybius" | "adfgx" | "adfgvx";

/** A key square: Playfair (no headers), Polybius with labels, ADFGX or ADFGVX. */
export function KeySquare({
  kind,
  keyword = "",
  cells,
  labels,
  title,
  mark,
  rect,
}: {
  kind: SquareKind;
  keyword?: string;
  /** Explicit cells for a Polybius square (e.g. the professor's 25 letters without W). */
  cells?: string;
  labels?: string;
  title?: string;
  /** Letters to fill with the accent tone. */
  mark?: string;
  /** Two letters whose rectangle is outlined (Playfair rule 3). */
  rect?: string;
}) {
  let rows: string[];
  let headers: string[] | undefined;
  if (kind === "playfair") {
    rows = rows5(playfairSquare(keyword));
  } else if (kind === "adfgx") {
    const sq = adfgxSquare(keyword);
    rows = rowsOf(sq);
    headers = [...sq.labels];
  } else if (kind === "adfgvx") {
    const sq = adfgvxSquare(keyword);
    rows = rowsOf(sq);
    headers = [...sq.labels];
  } else {
    const lab = labels ?? "12345";
    const sq = square(cells ?? mixedAlphabet(keyword, "ABCDEFGHIKLMNOPQRSTUVWXYZ", { J: "I" }), lab);
    rows = rowsOf(sq);
    headers = [...lab];
  }
  const find = (ch: string): [number, number] | null => {
    for (let r = 0; r < rows.length; r++) {
      const c = rows[r].indexOf(ch);
      if (c >= 0) return [r, c];
    }
    return null;
  };
  const marks: GridMark[] = [];
  if (rect && rect.length === 2) {
    const a = find(rect[0]);
    const b = find(rect[1]);
    if (a && b) marks.push({ rect: [a, b], tone: "note" });
  }
  if (mark) {
    const cellsToMark = [...mark].map(find).filter((x): x is [number, number] => x !== null);
    if (cellsToMark.length) marks.push({ cells: cellsToMark });
  }
  return <LetterGrid title={title} cells={rows} colHeaders={headers} rowHeaders={headers} marks={marks} />;
}

/** Plain alphabet over its substitution: affine (a, b), Caesar k, or a keyword alphabet. */
export function SubstitutionTable({
  a,
  b,
  shift,
  keyword,
  title,
  markLetters,
}: {
  a?: number;
  b?: number;
  shift?: number;
  keyword?: string;
  title?: string;
  markLetters?: string;
}) {
  const cipher =
    keyword !== undefined ? mixedAlphabet(keyword) : shift !== undefined ? caesarEncrypt(LATIN, shift) : affineAlphabet(a ?? 1, b ?? 0);
  const marks: GridMark[] = [...new Set(markLetters ?? "")].map((ch) => ({ col: LATIN.indexOf(ch) })).filter((m) => m.col >= 0);
  return <LetterGrid title={title} cells={[LATIN, cipher]} rowHeaders={["clar", "criptat"]} marks={marks} />;
}

/** The 26×26 tabula recta with the key row and the plaintext column marked. */
export function TabulaRecta({ keyLetter, plainLetter, title }: { keyLetter?: string; plainLetter?: string; title?: string }) {
  const rows = tabulaRecta();
  const marks: GridMark[] = [];
  const r = keyLetter ? LATIN.indexOf(keyLetter) : -1;
  const c = plainLetter ? LATIN.indexOf(plainLetter) : -1;
  if (r >= 0) marks.push({ row: r, tone: "note" });
  if (c >= 0) marks.push({ col: c, tone: "note" });
  if (r >= 0 && c >= 0) marks.push({ cells: [[r, c]] });
  return <LetterGrid title={title} cells={rows} colHeaders={[...LATIN]} rowHeaders={[...LATIN]} marks={marks} />;
}

/** Message, repeated key and ciphertext, aligned, with numeric codes. */
export function VigenereTable({ text, keyword, title, numbers = true }: { text: string; keyword: string; title?: string; numbers?: boolean }) {
  const m = lettersOnly(text);
  const k = extendKey(keyword, m.length);
  const c = vigenereEncrypt(m, keyword);
  const num = (s: string) => codes(s).map(String);
  const cells = numbers ? [[...m], num(m), [...k], num(k), num(c), [...c]] : [[...m], [...k], [...c]];
  const headers = numbers ? ["text", "mᵢ", "cheie", "kᵢ", "cᵢ", "criptat"] : ["text", "cheie", "criptat"];
  return <LetterGrid title={title} cells={cells} rowHeaders={headers} marks={[{ row: cells.length - 1 }]} />;
}
