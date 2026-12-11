import { describe, expect, it } from "vitest";
import { blocksToText, charBits, checkKey, decryptTrace, decryptWithTrapdoor, encrypt, findTrapdoor, greedy, inverseOfT, isSuperIncreasing, publicKey, solveAll, sum, textToBlocks, weightedSum, type PrivateKey } from "./knapsack";

const v = (...a: number[]) => a.map(BigInt);

describe("5-bit coding (slide 20)", () => {
  it("codes space as 0 and A–Z as 1–26", () => {
    expect([" ", "A", "I", "M", "R", "Z"].map(charBits)).toEqual(["00000", "00001", "01001", "01101", "10010", "11010"]);
    expect(() => charBits("Ă")).toThrow(RangeError);
  });

  it("pads the last block on the right and round-trips", () => {
    expect(textToBlocks("ABC", 10)).toEqual(["0000100010", "0001100000"]);
    expect(blocksToText(textToBlocks("MAINE LA USM", 10))).toBe("MAINE LA USM");
    expect(textToBlocks("A", 7)).toEqual(["0000100"]);
    expect(blocksToText(textToBlocks("A", 7))).toBe("A");
  });
});

describe("knapsack (slides 17–24)", () => {
  const course = v(43, 129, 215, 473, 903, 302, 561, 1165, 696, 1523);

  it("slide 18: the 15 kg backpack has two solutions, so it is not super-increasing", () => {
    const w = v(1, 2, 3, 4, 12);
    expect(solveAll(w, 15n)).toEqual(["00101", "11001"]);
    expect(isSuperIncreasing(w)).toBe(false);
  });

  it("slide 21: MAINE LA USM; the last block is 4668, not 4368", () => {
    const blocks = textToBlocks("MAINE LA USM", 10);
    expect(blocks).toEqual(["0110100001", "0100101110", "0010100000", "0110000001", "0000010101", "1001101101"]);
    expect(encrypt(course, blocks)).toEqual(v(2770, 3454, 1118, 1867, 2990, 4668));
    expect(sum(v(43, 473, 903, 561, 1165, 1523))).toBe(4668n);
    expect(sum(v(129, 215, 903, 1523))).toBe(2770n);
  });

  it("the course vector is not super-increasing: greedy on 2770 ends with 34, though one solution exists", () => {
    expect(isSuperIncreasing(course)).toBe(false);
    expect(greedy(course, 2770n)).toMatchObject({ rest: 34n, solved: false });
    expect(greedy(course, 2770n).rows.filter((r) => r.take).map((r) => r.a)).toEqual(v(1523, 696, 302, 215));
    expect(solveAll(course, 2770n)).toEqual(["0110100001"]);
  });

  it("slide 24: A = (17, 25, 46, 94, 201, 400), k = 272", () => {
    const g = greedy(v(17, 25, 46, 94, 201, 400), 272n);
    expect(g.rows.map((r) => [r.i, r.a, r.before, r.take, r.after].map(Number))).toEqual([
      [6, 400, 272, 0, 272],
      [5, 201, 272, 1, 71],
      [4, 94, 71, 0, 71],
      [3, 46, 71, 1, 25],
      [2, 25, 25, 1, 0],
      [1, 17, 0, 0, 0],
    ]);
    expect(g).toMatchObject({ x: "011010", solved: true });
  });

  it("problem 3: A = (2, 5, 9, 20), k = 31 has a solution, k = 30 does not", () => {
    const A = v(2, 5, 9, 20);
    expect(isSuperIncreasing(A)).toBe(true);
    expect(greedy(A, 31n)).toMatchObject({ x: "1011", solved: true });
    expect(greedy(A, 30n)).toMatchObject({ rest: 1n, solved: false });
    expect(solveAll(A, 30n)).toEqual([]);
  });

  it("problem 4: greedy fails on (3, 4, 6), and (2, 3, 5, 11) is ambiguous", () => {
    expect(greedy(v(3, 4, 6), 7n)).toMatchObject({ rest: 1n, solved: false });
    expect(solveAll(v(3, 4, 6), 7n)).toEqual(["110"]);
    expect(solveAll(v(2, 3, 5, 11), 5n)).toEqual(["0010", "1100"]);
  });

  it("on super-increasing vectors greedy agrees with exhaustive search for every sum", () => {
    for (const A of [v(2, 5, 9, 20), v(2, 3, 7, 15), v(2, 3, 7, 14, 30), v(3, 4, 9, 18, 37, 75)])
      for (let k = 0n; k <= sum(A) + 1n; k++) {
        const g = greedy(A, k);
        expect(solveAll(A, k)).toEqual(g.solved ? [g.x] : []);
      }
  });
});

describe("Merkle–Hellman (slides 25–31)", () => {
  const regim: PrivateKey = { A: v(103, 107, 211, 430, 863, 1718, 3449, 6907, 13807, 27610), m: 55207n, t: 25236n };

  it("slide 29: the keys", () => {
    expect(checkKey(regim).valid).toBe(true);
    expect(sum(regim.A)).toBe(55205n);
    expect(inverseOfT(regim)).toBe(1061n);
    expect(publicKey(regim)).toEqual(v(4579, 50316, 24924, 30908, 27110, 17953, 32732, 16553, 22075, 53620));
  });

  it("slide 30: REGIM ONLINE, both ways", () => {
    const blocks = textToBlocks("REGIM ONLINE", 10);
    const c = encrypt(publicKey(regim), blocks);
    expect(c).toEqual(v(105660, 169294, 102350, 204618, 161592, 176321));
    expect(blocksToText(c.map((y) => decryptTrace(regim, y).x))).toBe("REGIM ONLINE");
    expect(sum(v(4579, 30908, 16553, 53620))).toBe(105660n);
  });

  it("slide 31: the first block", () => {
    const d = decryptTrace(regim, 105660n);
    expect(d.k).toBe(35050n);
    expect(d.greedy.rows.map((r) => Number(r.after))).toEqual([7440, 7440, 533, 533, 533, 533, 103, 103, 103, 0]);
    expect(d.x).toBe("1001000101");
  });

  it("problem 5: which (m, t) pairs are valid", () => {
    const A = v(2, 5, 9, 20);
    expect(sum(A)).toBe(36n);
    expect(checkKey({ A, m: 36n, t: 5n })).toMatchObject({ modulusOk: false, coprime: true, valid: false });
    expect(checkKey({ A, m: 40n, t: 10n })).toMatchObject({ modulusOk: true, coprime: false, valid: false });
    expect(checkKey({ A, m: 37n, t: 6n }).valid).toBe(true);
    expect(inverseOfT({ A, m: 37n, t: 6n })).toBe(31n);
    expect(publicKey({ A, m: 37n, t: 6n })).toEqual(v(12, 30, 17, 9));
  });

  const p6: PrivateKey = { A: v(2, 3, 7, 15), m: 31n, t: 9n, pi: [3, 1, 4, 2] };

  it("problem 6: a full cycle with a permutation", () => {
    expect(checkKey(p6).valid).toBe(true);
    expect(publicKey(p6)).toEqual(v(1, 18, 11, 27));
    expect(weightedSum(publicKey(p6), "1011")).toBe(39n);
    expect(decryptTrace(p6, 39n)).toMatchObject({ s: 7n, k: 25n, z: "0111", x: "1011" });
  });

  it("problem 7: m = Σaᵢ loses the block 1111", () => {
    const key: PrivateKey = { A: v(2, 3, 7, 15), m: 27n, t: 2n };
    expect(checkKey(key)).toMatchObject({ modulusOk: false, coprime: true });
    expect(publicKey(key)).toEqual(v(4, 6, 14, 3));
    expect(weightedSum(publicKey(key), "1111")).toBe(27n);
    expect(decryptTrace(key, 27n)).toMatchObject({ s: 14n, k: 0n, x: "0000" });
    expect(checkKey({ ...key, m: 29n }).valid).toBe(true);
  });

  it("lab 4, page 8: the check vector", () => {
    const key: PrivateKey = { A: v(2, 3, 7, 14, 30), m: 61n, t: 17n, pi: [3, 1, 5, 2, 4] };
    expect(inverseOfT(key)).toBe(18n);
    expect(publicKey(key)).toEqual(v(58, 34, 22, 51, 55));
    expect(weightedSum(publicKey(key), "10110")).toBe(131n);
    expect(decryptTrace(key, 131n)).toMatchObject({ k: 40n, z: "01101", x: "10110" });
  });

  it("every block decrypts, with and without a permutation", () => {
    for (const key of [p6, { ...p6, pi: undefined }, { A: v(3, 5, 11, 23), m: 47n, t: 10n, pi: [4, 1, 3, 2] }]) {
      const B = publicKey(key);
      for (let i = 0; i < 16; i++) {
        const x = i.toString(2).padStart(4, "0");
        expect(decryptTrace(key, weightedSum(B, x)).x).toBe(x);
      }
    }
  });

  it("the attack: a different pair decrypts every block of problem 6", () => {
    const B = publicKey(p6);
    const trap = findTrapdoor(B)!;
    expect(trap).toEqual({ m: 25n, s: 7n, A: v(7, 1, 2, 14) });
    for (let i = 0; i < 16; i++) {
      const x = i.toString(2).padStart(4, "0");
      expect(decryptWithTrapdoor(trap, weightedSum(B, x))).toBe(x);
    }
    // 290 such pairs with m ≤ 200
    let pairs = 0;
    for (let m = 2n; m <= 200n; m++)
      for (let s = 1n; s < m; s++) {
        const a = B.map((b) => (s * b) % m).sort((x, y) => Number(x - y));
        if (sum(a) < m && isSuperIncreasing(a)) pairs++;
      }
    expect(pairs).toBe(290);
  });
});

describe("quiz m5-quiz, section M5b", () => {
  it("knapsack-greedy-96: 100101", () => {
    const A = v(3, 4, 9, 18, 37, 75);
    expect(isSuperIncreasing(A)).toBe(true);
    expect(greedy(A, 96n)).toMatchObject({ x: "100101", solved: true });
  });

  it("knapsack-greedy-rest: (4, 6, 9), k = 10 leaves 1 but 4 + 6 = 10", () => {
    expect(greedy(v(4, 6, 9), 10n)).toMatchObject({ rest: 1n, solved: false });
    expect(solveAll(v(4, 6, 9), 10n)).toEqual(["110"]);
  });

  it("mh-decrypt-permutation: c = 19 gives 0011, greedy alone 0110", () => {
    const key: PrivateKey = { A: v(3, 5, 11, 23), m: 47n, t: 10n, pi: [4, 1, 3, 2] };
    expect(checkKey(key).valid).toBe(true);
    expect(publicKey(key)).toEqual(v(42, 30, 16, 3));
    expect(decryptTrace(key, 19n)).toMatchObject({ s: 33n, k: 16n, z: "0110", x: "0011" });
  });

  it("mh-valid-pair: only (29, 6) is valid for (2, 3, 6, 13)", () => {
    const A = v(2, 3, 6, 13);
    expect(sum(A)).toBe(24n);
    const pairs: [bigint, bigint][] = [[24n, 5n], [27n, 6n], [29n, 6n], [17n, 4n]];
    expect(pairs.map(([m, t]) => checkKey({ A, m, t }).valid)).toEqual([false, false, true, false]);
    expect(checkKey({ A, m: 17n, t: 4n })).toMatchObject({ modulusOk: false, coprime: true });
  });
});
