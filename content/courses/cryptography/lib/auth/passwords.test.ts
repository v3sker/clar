import { describe, expect, it } from "vitest";
import { formatDurationRo } from "../format";
import {
  CHAR_CLASSES,
  checkPassword,
  DEMO_DICTIONARY,
  DEMO_GENUINE,
  DEMO_IMPOSTOR,
  demoRecords,
  dictionaryAttack,
  enrol,
  entropyBits,
  entropyOfSpace,
  errorRates,
  guessProbability,
  listWords,
  offlineHashes,
  spaceSize,
  spaceWithEveryClass,
  triesForProbability,
  verifier,
} from "./passwords";

const one = (x: number) => Math.round(x * 10) / 10;

describe("slide 16: entropy table", () => {
  const C = [26, 36, 62, 95];
  // The values printed on the slide, row n = 5 … 10.
  const slide: Record<number, number[]> = {
    5: [23.5, 25.9, 29.8, 32.9],
    6: [28.2, 31.0, 35.7, 39.4],
    7: [32.9, 36.2, 41.7, 46.0],
    8: [37.6, 41.4, 47.6, 52.6],
    9: [42.3, 46.5, 53.6, 59.1],
    10: [47.0, 51.7, 59.5, 65.7],
  };

  it("slide-erratum: n = 5 with c = 36 and c = 95 is 25,8 and 32,8, not 25,9 and 32,9", () => {
    expect(entropyBits(36, 5)).toBeCloseTo(25.8496, 4);
    expect(entropyBits(95, 5)).toBeCloseTo(32.8493, 4);
    expect(one(entropyBits(36, 5))).toBe(25.8);
    expect(one(entropyBits(95, 5))).toBe(32.8);
  });

  it("the other 22 cells are right", () => {
    const wrong: string[] = [];
    for (const [n, row] of Object.entries(slide)) row.forEach((v, i) => one(entropyBits(C[i], Number(n))) !== v && wrong.push(`${n}/${C[i]}`));
    expect(wrong).toEqual(["5/36", "5/95"]);
  });
});

describe("slides 13–14: the historical study", () => {
  it("2831 of 3289 is about 86 %", () => {
    expect((100 * 2831) / 3289).toBeCloseTo(86.07, 2);
  });
  it("the six rows of slide 14 are only part of the 2831", () => {
    expect(15 + 72 + 464 + 477 + 706 + 605).toBe(2339);
  });
});

describe("password space with composition rules", () => {
  it("lists the 12 two-character words with a letter and a digit", () => {
    const words = listWords(["abc", "12"], 2);
    expect(words).toEqual(["a1", "a2", "b1", "b2", "c1", "c2", "1a", "1b", "1c", "2a", "2b", "2c"]);
    expect(spaceWithEveryClass([3, 2], 2)).toBe(12n);
    expect(spaceSize(5, 2)).toBe(25n);
  });

  it("matches brute force for three classes", () => {
    for (let n = 0; n <= 4; n++) expect(spaceWithEveryClass([3, 2, 1], n)).toBe(BigInt(listWords(["abc", "12", "!"], n).length));
  });

  it("is zero when the password is shorter than the number of classes", () => {
    expect(spaceWithEveryClass([26, 26, 10, 33], 3)).toBe(0n);
  });

  it("the four classes make the 95 printable ASCII characters", () => {
    expect(CHAR_CLASSES.reduce((a, c) => a + c.size, 0)).toBe(95);
  });

  it("6 characters, lowercase letters and digits, at least one of each", () => {
    const N = spaceWithEveryClass([26, 10], 6);
    expect(spaceSize(36, 6)).toBe(2_176_782_336n);
    expect(spaceSize(26, 6)).toBe(308_915_776n);
    expect(spaceSize(10, 6)).toBe(1_000_000n);
    expect(N).toBe(1_866_866_560n);
    expect(entropyOfSpace(N)).toBeCloseTo(30.8, 2);
    expect(entropyBits(36, 6)).toBeCloseTo(31.02, 2);
    expect(guessProbability(1000n, N) * 100).toBeCloseTo(0.0000536, 7);
    expect(triesForProbability(N, 1n, 2n)).toBe(933_433_280n);
  });

  it("log₂ stays precise for large spaces", () => {
    expect(entropyOfSpace(2n ** 200n)).toBeCloseTo(200, 9);
    expect(entropyOfSpace(1n)).toBe(0);
  });

  it("caps the probability at 1", () => {
    expect(guessProbability(20n, 12n)).toBe(1);
  });
});

describe("quiz: m7-quiz", () => {
  it("entropy-7-of-20", () => {
    expect(one(entropyBits(20, 7))).toBe(30.3);
  });
  it("frr-at-threshold", () => {
    const r = errorRates([93, 87, 80, 74, 66, 59, 53, 48], DEMO_IMPOSTOR, 60);
    expect([r.falseRejects, r.frr * 100]).toEqual([3, 37.5]);
  });
  it("salted-dictionary-cost: 8 accounts, 5 distinct salts, 40 000 words", () => {
    expect(offlineHashes(40_000, 5)).toBe(200_000);
  });
});

describe("salted verifier", () => {
  it("accepts the right password and rejects another", () => {
    const record = enrol("ana", "soare", "q7f2");
    expect(record.verifier).toBe(verifier("soareq7f2"));
    expect(checkPassword(record, "soare")).toBe(true);
    expect(checkPassword(record, "munte")).toBe(false);
  });

  it("the digests quoted in passwords-and-salt", () => {
    expect(demoRecords(false).map((r) => r.verifier.slice(0, 8))).toEqual(["1bab4e58", "1bab4e58", "ea21bcad"]);
    expect(demoRecords(true).map((r) => r.verifier.slice(0, 8))).toEqual(["0e0d8f7c", "bcdc6b6c", "2286f0fe"]);
  });

  it("one pass over the dictionary breaks all unsalted records; salts triple the work", () => {
    const plain = dictionaryAttack(demoRecords(false), DEMO_DICTIONARY);
    const salted = dictionaryAttack(demoRecords(true), DEMO_DICTIONARY);
    expect(plain.found).toEqual({ ana: "soare", ion: "soare", maria: "munte" });
    expect(salted.found).toEqual(plain.found);
    expect(plain.hashes).toBe(offlineHashes(5, 1));
    expect(salted.hashes).toBe(offlineHashes(5, 3));
  });

  it("the assumed attacker speeds of the lesson", () => {
    expect(formatDurationRo(1_866_866_560 / 1e9)).toBe("1,9 secunde");
    expect(formatDurationRo(1_866_866_560 / 1e3)).toBe("21,6 zile");
  });
});

describe("biometrics: FAR and FRR (made-up scores)", () => {
  it("moving the threshold trades one error for the other", () => {
    const at = (t: number) => {
      const r = errorRates(DEMO_GENUINE, DEMO_IMPOSTOR, t);
      return [r.falseAccepts, r.falseRejects];
    };
    expect(at(50)).toEqual([4, 0]);
    expect(at(60)).toEqual([2, 1]);
    expect(at(70)).toEqual([1, 3]);
    expect(at(80)).toEqual([0, 6]);
  });
});
