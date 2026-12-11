import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { collisionApprox, collisionProbability, expectedTries, triesApprox, triesForProbability } from "./birthday";
import { arrangements, asciiSum, findCollision, findSecondPreimage, mod16, prefixBits, sameMod16 } from "./truncated";
import { hamming, toHex, utf8 } from "./words";
import { sha256 } from "../sha256";

describe("slide 23: one changed character in the fox sentence", () => {
  const dog = "The quick brown fox jumps over the lazy dog";
  const cog = "The quick brown fox jumps over the lazy cog";
  const counts = (alg: string) => {
    const a = createHash(alg).update(dog).digest();
    const b = createHash(alg).update(cog).digest();
    return { bits: a.length * 8, diff: hamming(new Uint8Array(a), new Uint8Array(b)) };
  };
  it.each([
    ["md5", 128, 71],
    ["sha1", 160, 87],
    ["sha256", 256, 123],
    ["sha512", 512, 253],
  ])("%s: %i bits, %i differ", (alg, bits, diff) => {
    expect(counts(alg)).toEqual({ bits, diff });
  });
});

describe("slide exercise 1: h(x) = x mod 16", () => {
  it("17 and 33 collide, and so do 17 and 1 (T-ro)", () => {
    expect(mod16(17)).toBe(1);
    expect(mod16(33)).toBe(1);
    expect(mod16(1)).toBe(1);
    expect(sameMod16(17)).toEqual([1, 33, 49, 65, 81, 97]);
  });
  it("only 16 digests for 100 inputs", () => {
    expect(new Set(Array.from({ length: 100 }, (_, i) => mod16(i + 1))).size).toBe(16);
  });
});

describe("slide exercise 2: ASCII sum mod 256", () => {
  it("ab and ba both give 195", () => {
    expect(asciiSum("ab")).toBe(195);
    expect(asciiSum("ba")).toBe(195);
  });
  it("every ordering of the same characters collides", () => {
    const all = arrangements("abc");
    expect(all).toHaveLength(6);
    expect(new Set(all.map(asciiSum)).size).toBe(1);
    expect(arrangements("aab")).toHaveLength(3);
  });
});

describe("birthday paradox", () => {
  it("23 people, 365 days: 50,7 %", () => {
    expect(collisionProbability(23, 365)).toBeCloseTo(0.5073, 4);
    expect(triesForProbability(0.5, 365)).toBe(23);
    expect(collisionProbability(2, 365)).toBeCloseTo(1 / 365, 12);
  });
  it("is certain beyond N tries (pigeonhole)", () => {
    expect(collisionProbability(366, 365)).toBe(1);
    expect(collisionProbability(1, 365)).toBe(0);
  });
  it("the exponential estimate is close to the exact value when q ≪ N", () => {
    expect(collisionApprox(23, 365)).toBeCloseTo(0.5, 1);
    expect(collisionApprox(1000, 2 ** 32)).toBeCloseTo(collisionProbability(1000, 2 ** 32), 6);
  });
  it("n = 32: about 77 164 tries for 50 %, and 2^(n/2) = 65 536 gives about 39 %", () => {
    const N = 2 ** 32;
    expect(Math.round(triesApprox(0.5, N))).toBe(77163);
    expect(collisionApprox(65536, N)).toBeCloseTo(0.3935, 4);
    expect(Math.round(expectedTries(N))).toBe(82137);
  });
  it("q ≈ 2^(n/2) at every size: the ratio to 2^(n/2) does not depend on n", () => {
    for (const n of [16, 32, 64, 128]) expect(triesApprox(0.5, 2 ** n) / 2 ** (n / 2)).toBeCloseTo(1.1774, 4);
  });
});

describe("SHA-256 cut to b bits", () => {
  it("the prefix is the first b bits of the digest", () => {
    const d = toHex(sha256(utf8("abc")));
    expect(d).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"); // FIPS 180-2 vector
    expect(prefixBits("abc", 8)).toBe(0xba);
    expect(prefixBits("abc", 16)).toBe(0xba78);
    expect(prefixBits("abc", 12)).toBe(0xba7);
  });
  it("a found collision is real, and happens near 2^(b/2) tries", () => {
    for (const b of [8, 12, 16, 20]) {
      const c = findCollision(b)!;
      expect(c.a).not.toBe(c.b);
      expect(prefixBits(c.a, b)).toBe(c.prefix);
      expect(prefixBits(c.b, b)).toBe(c.prefix);
      expect(c.tries).toBeLessThanOrEqual(2 ** b + 1);
    }
    expect(findCollision(16)!.tries).toBeLessThan(2000);
  });
  it("a second preimage costs about 2^b tries, far more than a collision", () => {
    const sp = findSecondPreimage("target", 12)!;
    expect(sp.x).not.toBe("target");
    expect(prefixBits(sp.x, 12)).toBe(prefixBits("target", 12));
    expect(sp.tries).toBeGreaterThan(findCollision(12)!.tries);
  });
  it("rejects b outside 1..24", () => {
    expect(() => prefixBits("x", 0)).toThrow(RangeError);
    expect(() => prefixBits("x", 25)).toThrow(RangeError);
  });
});

describe("quiz numbers", () => {
  it("h(zzz) = 366 mod 256 = 110", () => {
    expect(asciiSum("zzz")).toBe(110);
    expect(122 * 3).toBe(366);
  });
  it("q = 2^16 against 32 bits: 39,35 %", () => {
    expect(collisionApprox(2 ** 16, 2 ** 32) * 100).toBeCloseTo(39.35, 2);
  });
});

describe("worked example in the lesson (b = 16, messages m-0, m-1, …)", () => {
  it("collision m-76 / m-316 after 317 hashes; second preimage of m-0 found at mx-11169", () => {
    expect(findCollision(16, "m")).toEqual({ a: "m-76", b: "m-316", prefix: 46353, tries: 317 });
    expect(prefixBits("m-76", 16)).toBe(46353);
    expect(findSecondPreimage("m-0", 16, "mx")).toEqual({ x: "mx-11169", tries: 11170 });
  });
});

describe("39 % at q = 2^(n/2), for every n", () => {
  it.each([16, 32, 64, 128, 256])("n = %i", (n) => {
    expect(collisionApprox(2 ** (n / 2), 2 ** n)).toBeCloseTo(0.3935, 2);
  });
});
