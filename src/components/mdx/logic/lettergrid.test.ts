import { describe, expect, it } from "vitest";
import { cellMarkText, describeMarks, normalizeCells, rectBounds, resolveMarks, toneOf } from "./lettergrid";

describe("lettergrid: normalizeCells", () => {
  it("fills a string row by row, ignoring whitespace, padding the last row", () => {
    expect(normalizeCells("ABC DE", 3)).toEqual([
      ["A", "B", "C"],
      ["D", "E", null],
    ]);
  });
  it("needs cols for a string", () => {
    expect(() => normalizeCells("ABCD")).toThrow(RangeError);
    expect(() => normalizeCells("ABCD", 0)).toThrow(RangeError);
  });
  it("splits string rows into characters and pads ragged rows", () => {
    expect(normalizeCells(["AB", "C"])).toEqual([
      ["A", "B"],
      ["C", null],
    ]);
  });
  it("keeps multi-character cells and turns blanks into empty cells", () => {
    expect(normalizeCells([["19", ""], [null, " a0 "]])).toEqual([
      ["19", null],
      [null, "a0"],
    ]);
  });
  it("pads to cols when cols is wider than the data", () => {
    expect(normalizeCells(["AB"], 4)).toEqual([["A", "B", null, null]]);
  });
  it("keeps non-ASCII letters whole", () => {
    expect(normalizeCells("ĂÂÎȘȚ", 5)).toEqual([["Ă", "Â", "Î", "Ș", "Ț"]]);
  });
});

describe("lettergrid: rectBounds", () => {
  it("accepts corners in any order", () => {
    expect(rectBounds([[2, 3], [0, 1]], 5, 5)).toEqual({ top: 0, left: 1, bottom: 2, right: 3 });
    expect(rectBounds([[0, 3], [2, 1]], 5, 5)).toEqual({ top: 0, left: 1, bottom: 2, right: 3 });
  });
  it("clamps to the grid and drops rectangles fully outside", () => {
    expect(rectBounds([[-1, 3], [9, 9]], 5, 5)).toEqual({ top: 0, left: 3, bottom: 4, right: 4 });
    expect(rectBounds([[6, 6], [8, 8]], 5, 5)).toBeNull();
    expect(rectBounds([[0, 0.5], [1, 1]], 5, 5)).toBeNull();
  });
});

describe("lettergrid: resolveMarks", () => {
  it("fills cells, last mark wins, out-of-range cells are dropped", () => {
    const g = resolveMarks(2, 2, [{ cells: [[0, 0], [5, 5]] }, { cells: [[0, 0]], tone: "success" }]);
    expect(g.cells[0][0].fill).toBe("success");
    expect(g.cells[1][1].fill).toBeUndefined();
  });
  it("outlines a rectangle on its edge cells only", () => {
    const g = resolveMarks(3, 4, [{ rect: [[0, 1], [2, 3]], tone: "note" }]);
    expect(g.cells[0][1].edges).toEqual({ top: "note", left: "note" });
    expect(g.cells[1][2].edges).toEqual({});
    expect(g.cells[1][2].inRect).toBe(true);
    expect(g.cells[2][3].edges).toEqual({ bottom: "note", right: "note" });
    expect(g.cells[0][0].inRect).toBe(false);
  });
  it("outlines a single-cell rectangle on all sides", () => {
    const g = resolveMarks(2, 2, [{ rect: [[1, 1], [1, 1]] }]);
    expect(g.cells[1][1].edges).toEqual({ top: "accent", bottom: "accent", left: "accent", right: "accent" });
  });
  it("bands rows and columns, tints headers and layers at the intersection", () => {
    const g = resolveMarks(3, 3, [{ row: 1 }, { col: 2, tone: "success" }, { row: 7 }, { col: -1 }]);
    expect(g.rowBand).toEqual([undefined, "accent", undefined]);
    expect(g.colBand).toEqual([undefined, undefined, "success"]);
    expect(g.cells[1][2].bands).toEqual(["accent", "success"]);
    expect(g.cells[0][2].bands).toEqual(["success"]);
    expect(g.cells[0][0].bands).toEqual([]);
  });
  it("layers a fill over an outline on the same cell", () => {
    const g = resolveMarks(2, 2, [{ rect: [[0, 0], [1, 1]] }, { cells: [[0, 0]], tone: "warn" }]);
    expect(g.cells[0][0]).toMatchObject({ fill: "warn", inRect: true, edges: { top: "accent", left: "accent" } });
  });
  it("collects notes per cell and ignores out-of-range ones", () => {
    const g = resolveMarks(2, 2, [], [{ at: [0, 1], text: "1" }, { at: [0, 1], text: "2" }, { at: [3, 0], text: "x" }]);
    expect(g.cells[0][1].notes).toEqual(["1", "2"]);
  });
  it("falls back to accent for unknown tones", () => {
    expect(toneOf("purple")).toBe("accent");
    expect(toneOf("danger")).toBe("danger");
  });
});

describe("lettergrid: accessible text", () => {
  const grid = normalizeCells(["AB", "CD"]);
  it("describes each mark that lands on the grid", () => {
    expect(
      describeMarks(grid, [{ cells: [[0, 1], [9, 9]] }, { rect: [[0, 0], [1, 1]] }, { row: 1 }, { col: 0 }, { row: 5 }], { colHeaders: ["X", "Y"] }),
    ).toEqual([
      "Celulă marcată: B (rândul 1, coloana 2 (Y)).",
      "Dreptunghi: rândurile 1–2, coloanele 1–2.",
      "Marcat: rândul 2.",
      "Marcată: coloana 1 (X).",
    ]);
  });
  it("names a one-row rectangle in the singular", () => {
    expect(describeMarks(grid, [{ rect: [[1, 0], [1, 1]] }])).toEqual(["Dreptunghi: rândul 2, coloanele 1–2."]);
  });
  it("summarises a cell's marks", () => {
    const g = resolveMarks(2, 2, [{ row: 0 }, { col: 0 }, { cells: [[0, 0]] }], [{ at: [0, 0], text: "3" }]);
    expect(cellMarkText(g.cells[0][0])).toBe("marcat, la intersecția rândului și coloanei marcate, notă 3");
    expect(cellMarkText(g.cells[1][1])).toBe("");
  });
});

/**
 * The showcase (`src/app/dev/components/showcase.mdx`) writes these grids as
 * literals; this checks every literal and every value its text states.
 */
describe("lettergrid: showcase data", () => {
  const A = "ABCDEFGHIKLMNOPQRSTUVWXYZ"; // Playfair alphabet: J merged into I

  function playfairSquare(key: string) {
    const seen = new Set<string>();
    for (const ch of (key.toUpperCase().replace(/J/g, "I") + A).replace(/[^A-Z]/g, "")) seen.add(ch);
    return [...seen].join("");
  }

  it("builds the Playfair square for the key PLAYFAIR EXAMPLE", () => {
    expect(playfairSquare("PLAYFAIR EXAMPLE")).toBe("PLAYFIREXMBCDGHKNOQSTUVWZ");
  });

  it("applies the rectangle rule to the pair LS: L→F, S→N", () => {
    const sq = normalizeCells("PLAYFIREXMBCDGHKNOQSTUVWZ", 5);
    const find = (ch: string) => {
      const r = sq.findIndex((row) => row.includes(ch));
      return [r, sq[r].indexOf(ch)] as const;
    };
    const [r1, c1] = find("L");
    const [r2, c2] = find("S");
    expect([r1, c1, r2, c2]).toEqual([0, 1, 3, 4]);
    expect(r1 !== r2 && c1 !== c2).toBe(true); // a real rectangle
    expect([sq[r1][c2], sq[r2][c1]]).toEqual(["F", "N"]);
  });

  it("numbers the columns of key ZEBRA in alphabetical order", () => {
    const key = "ZEBRA";
    const order = [...key].map((ch) => [...key].sort().indexOf(ch) + 1);
    expect(order).toEqual([5, 3, 2, 4, 1]);
    expect(normalizeCells("ATACAMINZORI", 5)).toEqual([
      ["A", "T", "A", "C", "A"],
      ["M", "I", "N", "Z", "O"],
      ["R", "I", null, null, null],
    ]);
  });

  it("finds L + H = S in the tabula recta (row L, column H)", () => {
    const rows = Array.from({ length: 26 }, (_, r) => Array.from({ length: 26 }, (_, c) => String.fromCharCode(65 + ((r + c) % 26))).join(""));
    const L = 11;
    const H = 7;
    expect(rows[L][0]).toBe("L");
    expect(rows[0][H]).toBe("H");
    expect(rows[L][H]).toBe("S");
  });

  it("lays out the AES input bytes column by column", () => {
    const bytes = "32 43 f6 a8 88 5a 30 8d 31 31 98 a2 e0 37 07 34".split(" ");
    const state = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => bytes[4 * c + r]));
    expect(state).toEqual([
      ["32", "88", "31", "e0"],
      ["43", "5a", "31", "37"],
      ["f6", "30", "98", "07"],
      ["a8", "8d", "a2", "34"],
    ]);
  });
});
