import { describe, expect, it } from "vitest";
import { euclid } from "../demo/euclid";
import { parseRanges, segmentCt } from "./ct";
import { beatMs, beatsOutsideCast, bubbleBox, castOf, catchUpSteps, envelopeSpan, FAST, FAST_HOLD_MS, fastBeatMs, layout, resolveNames } from "./scene";
import { clampIndex, columnsOf, playTick, stepBy } from "./stepper";

describe("stepper", () => {
  it("clamps and steps without wrapping", () => {
    expect(clampIndex(-3, 5)).toBe(0);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(NaN, 5)).toBe(0);
    expect(clampIndex(2, 0)).toBe(0);
    expect(stepBy(0, 5, -1)).toBe(0);
    expect(stepBy(4, 5, 1)).toBe(4);
    expect(stepBy(2, 5, 1)).toBe(3);
  });
  it("plays to the end, stops, and restarts from the start", () => {
    expect(playTick(0, 3)).toEqual({ index: 1, done: false });
    expect(playTick(1, 3)).toEqual({ index: 2, done: true });
    expect(playTick(2, 3)).toEqual({ index: 0, done: false });
    expect(playTick(0, 1)).toEqual({ index: 0, done: true });
  });
  it("derives table columns", () => {
    const steps = [{ values: { a: 1 } }, {}, { values: { b: 2, a: 3 } }];
    expect(columnsOf(steps)).toEqual(["a", "b"]);
    expect(columnsOf(steps, ["b"])).toEqual(["b"]);
  });
});

describe("ct", () => {
  it("parses highlight ranges and drops bad ones", () => {
    expect(parseRanges("0-3, 8", 10)).toEqual([[0, 3], [8, 8]]);
    expect(parseRanges("2-99", 5)).toEqual([[2, 4]]);
    expect(parseRanges("x, 7-3, 20", 10)).toEqual([]);
    expect(parseRanges(undefined, 5)).toEqual([]);
  });
  it("groups from the start", () => {
    const g = segmentCt("ABCDEFG", { group: 3 });
    expect(g.map((x) => x.map((s) => s.text).join(""))).toEqual(["ABC", "DEF", "G"]);
  });
  it("groups from the end like digits", () => {
    const g = segmentCt("1011010", { group: 4, align: "end" });
    expect(g.map((x) => x.map((s) => s.text).join(""))).toEqual(["101", "1010"]);
  });
  it("ignores whitespace and marks ranges across groups", () => {
    const g = segmentCt("AB CD EF", { group: 2, highlight: "1-2" });
    expect(g).toEqual([
      [{ text: "A", mark: false }, { text: "B", mark: true }],
      [{ text: "C", mark: true }, { text: "D", mark: false }],
      [{ text: "EF", mark: false }],
    ]);
  });
  it("handles the empty string", () => {
    expect(segmentCt("")).toEqual([]);
  });
});

describe("scene", () => {
  it("relabels without losing the character", () => {
    expect(resolveNames({ bob: " Serverul " })).toEqual({ alice: "Alice", bob: "Serverul", eva: "Eva" });
    expect(resolveNames({ bob: "  " }).bob).toBe("Bob");
  });
  it("derives the cast in stage order", () => {
    expect(castOf([{ caption: "x", send: { from: "bob", to: "alice" } }])).toEqual(["alice", "bob"]);
    expect(castOf([{ caption: "x", send: { from: "alice", to: "bob", seenBy: "eva" } }])).toEqual(["alice", "eva", "bob"]);
    expect(castOf([])).toEqual(["alice", "bob"]);
    expect(castOf([], ["bob"])).toEqual(["bob"]);
  });
  it("lays the cast out evenly", () => {
    expect(layout(["alice", "eva", "bob"])).toMatchObject({ alice: 14, eva: 50, bob: 86 });
    expect(layout(["alice", "bob"])).toMatchObject({ alice: 18, bob: 82 });
    expect(layout(["bob"]).bob).toBe(50);
  });
  it("keeps bubbles inside the stage", () => {
    const left = bubbleBox(14);
    expect(left.left).toBe(2);
    const right = bubbleBox(86);
    expect(right.left + right.width).toBeLessThanOrEqual(98);
    const mid = bubbleBox(50);
    expect(mid.tail).toBeCloseTo(50);
  });
  it("routes the envelope beside people, pausing above a watcher in between", () => {
    const xs = layout(["alice", "eva", "bob"]);
    expect(envelopeSpan(xs, { from: "alice", to: "bob" })).toEqual({ from: 25, to: 75, mid: 50, via: null });
    expect(envelopeSpan(xs, { from: "alice", to: "bob", seenBy: "eva" })).toMatchObject({ from: 25, to: 75, via: 50, mid: 50 });
    expect(envelopeSpan(xs, { from: "bob", to: "alice", seenBy: "eva" })).toMatchObject({ from: 75, to: 25, via: 50 });
    // Eva intercepting: the envelope stops beside her, and she is not "between".
    const toEva = envelopeSpan(xs, { from: "alice", to: "eva", seenBy: "eva" });
    expect(toEva).toMatchObject({ from: 25, via: null });
    expect(toEva.to).toBe(39); // stops 11 points before Eva
    // Close neighbours: the gap shrinks to a third of the distance.
    expect(envelopeSpan({ alice: 40, eva: 50, bob: 52 }, { from: "alice", to: "eva" })).toMatchObject({ from: 40 + 10 / 3, to: 50 - 10 / 3 });
    const two = layout(["alice", "bob"]);
    expect(envelopeSpan(two, { from: "alice", to: "bob" })).toEqual({ from: 29, to: 71, mid: 50, via: null });
  });
  it("lists the skipped steps to replay quickly before a jump", () => {
    expect(catchUpSteps(-1, 1)).toEqual([0]); // Next on an unplayed scene plays step 1 first
    expect(catchUpSteps(-1, 3)).toEqual([0, 1, 2]);
    expect(catchUpSteps(1, 4)).toEqual([2, 3]);
    expect(catchUpSteps(2, 3)).toEqual([]); // the next step: nothing skipped
    expect(catchUpSteps(4, 1)).toEqual([]); // going back
    expect(catchUpSteps(-1, 0)).toEqual([]);
  });
  it("times beats, and fast catch-up is shorter", () => {
    const cast = ["alice", "eva", "bob"] as const;
    const watched = { caption: "x", send: { from: "alice", to: "bob", seenBy: "eva" } } as const;
    expect(beatMs(watched, [...cast])).toBe(2200);
    expect(beatMs({ caption: "x", send: { from: "alice", to: "eva" } }, [...cast])).toBe(1100);
    expect(beatMs({ caption: "x", say: { who: "bob", text: "hi" } }, [...cast])).toBe(320);
    expect(fastBeatMs(watched, [...cast])).toBe(Math.round(2200 * FAST) + FAST_HOLD_MS);
    expect(fastBeatMs(watched, [...cast])).toBeLessThan(beatMs(watched, [...cast]));
  });
  it("flags beats that use actors outside an explicit cast", () => {
    expect(beatsOutsideCast([{ caption: "a" }, { caption: "b", say: { who: "eva", text: "hi" } }], ["alice", "bob"])).toEqual([1]);
  });
});

describe("euclid demo", () => {
  it("computes gcd(252, 105) = 21 with the right steps", () => {
    const { steps, gcd } = euclid(252, 105);
    expect(gcd).toBe(21);
    expect(steps).toEqual([
      { a: 252, b: 105, q: 2, r: 42 },
      { a: 105, b: 42, q: 2, r: 21 },
      { a: 42, b: 21, q: 2, r: 0 },
    ]);
    for (const s of steps) expect(s.q * s.b + s.r).toBe(s.a);
  });
  it("rejects non-positive input", () => {
    expect(() => euclid(0, 5)).toThrow();
  });
});
