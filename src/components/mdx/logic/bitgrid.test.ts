import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  diffCells,
  gridTemplate,
  highlightSet,
  layoutSpans,
  lengthMismatches,
  lineRanges,
  opDisplay,
  resolveRow,
  splitCells,
  trackOf,
} from "./bitgrid";

describe("bitgrid cells", () => {
  it("splits bits per character and hex per byte, ignoring whitespace", () => {
    expect(splitCells("0110 1001")).toEqual(["0", "1", "1", "0", "1", "0", "0", "1"]);
    expect(splitCells("3f a0\n7", "hex")).toEqual(["3F", "A0", "7"]);
    expect(splitCells("", "hex")).toEqual([]);
  });
  it("wraps into lines", () => {
    expect(lineRanges(10)).toEqual([[0, 9]]);
    expect(lineRanges(10, 4)).toEqual([[0, 3], [4, 7], [8, 9]]);
    expect(lineRanges(0, 4)).toEqual([]);
  });
  it("resolves rows by label or index", () => {
    const labels = ["M", "K", undefined, "C"];
    expect(resolveRow("C", labels)).toBe(3);
    expect(resolveRow(1, labels)).toBe(1);
    expect(resolveRow(9, labels)).toBe(-1);
    expect(resolveRow("X", labels)).toBe(-1);
  });
  it("diffs cells and flags length mismatches", () => {
    expect([...diffCells(splitCells("1010"), splitCells("1001"))]).toEqual([2, 3]);
    expect([...diffCells(splitCells("10"), splitCells("101"))]).toEqual([2]);
    expect(lengthMismatches([8, 8, 7, 8])).toEqual([2]);
  });
  it("reads highlight specs like Ct", () => {
    expect([...highlightSet("0-2, 5, 99", 8)]).toEqual([0, 1, 2, 5]);
    expect(highlightSet(undefined, 8).size).toBe(0);
  });
  it("names ops and passes unknown ones through", () => {
    expect(opDisplay("xor")).toEqual({ symbol: "⊕", name: "XOR" });
    expect(opDisplay("mod 2")).toEqual({ symbol: "mod 2", name: "mod 2" });
    expect(opDisplay(undefined)).toBeUndefined();
  });
});

describe("bitgrid tracks", () => {
  it("puts a gap track between groups", () => {
    expect(gridTemplate(6, 4, "c", "g")).toBe("c c c c g c c");
    expect(gridTemplate(3, 0, "c", "g")).toBe("c c c");
    expect([0, 3, 4, 7, 8].map((c) => trackOf(c, 4))).toEqual([1, 4, 6, 9, 11]);
    expect(trackOf(2, 1)).toBe(5);
  });
});

describe("bitgrid spans", () => {
  it("places spans and stacks overlaps", () => {
    const p = layoutSpans([{ range: "0-3", label: "a" }, { range: "2-5", label: "b" }, { range: "6", label: "c" }], 8);
    expect(p.map(({ from, to, level }) => [from, to, level])).toEqual([[0, 3, 0], [2, 5, 1], [6, 6, 0]]);
  });
  it("cuts spans at line breaks and labels the first piece", () => {
    const p = layoutSpans([{ range: "2-9", label: "x" }], 12, 4);
    expect(p).toEqual([
      { line: 0, from: 2, to: 3, level: 0, label: "x", openStart: false, openEnd: true },
      { line: 1, from: 0, to: 3, level: 0, label: undefined, openStart: true, openEnd: true },
      { line: 2, from: 0, to: 1, level: 0, label: undefined, openStart: true, openEnd: false },
    ]);
  });
  it("drops malformed spans", () => {
    expect(layoutSpans([{ range: "x" }, { range: "20" }], 8)).toEqual([]);
  });
});

/** The values shown in the BitGrid section of /dev/components/ are computed here. */
describe("bitgrid showcase values", async () => {
  const showcase = await readFile(new URL("../../../app/dev/components/showcase.mdx", import.meta.url), "utf8");
  const bits = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("").replace(/(.{4})(?!$)/g, "$1 ");

  it("XOR example", () => {
    const m = 0b01101001;
    const k = 0b11000011;
    expect(bits(Uint8Array.of(m ^ k))).toBe("1010 1010");
    for (const v of ["0110 1001", "1100 0011", "1010 1010"]) expect(showcase).toContain(`"${v}"`);
  });
  it("hex bytes of an ASCII text", () => {
    const hex = Buffer.from("Criptografie si securitate", "ascii").toString("hex").toUpperCase().replace(/(..)(?!$)/g, "$1 ");
    expect(showcase).toContain(`"${hex}"`);
  });
  it("bit padding: message, one bit 1, then zeros to 16 bits", () => {
    const msg = "101101101001";
    const padded = (msg + "1").padEnd(16, "0").replace(/(.{4})(?!$)/g, "$1 ");
    expect(padded).toBe("1011 0110 1001 1000");
    expect(showcase).toContain(`"${padded}"`);
  });
  it("avalanche: first 32 bits of SHA-256 for abc and abd", () => {
    const h = (s: string) => createHash("sha256").update(s).digest().subarray(0, 4);
    const a = h("abc");
    const b = h("abd");
    expect(showcase).toContain(`"${bits(a)}"`);
    expect(showcase).toContain(`"${bits(b)}"`);
    const changed = diffCells(splitCells(bits(a)), splitCells(bits(b))).size;
    expect(changed).toBe(12);
    expect(showcase).toContain("12 din 32");
  });
});
