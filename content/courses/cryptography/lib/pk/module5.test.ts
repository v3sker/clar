/**
 * Module 5f (problems, quiz, exercises, lab 4, individual work) against the
 * professor's solved problems 1–10 (Sisteme de criptare cu cheie publică,
 * "Rezolvare completă" only), the check vectors of lab 4, and every answer key
 * of m5-quiz and m5-exercises, together with the wrong answers their
 * explanations name. The unsolved items (V1–V4, slides 46 and 52–55, the
 * individual tasks) get no answer keys; only flaws in their statements are
 * checked.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { toHex } from "../sha256";
import { gcd, mod, modInverse, modPow } from "./arith";
import { add, curve, groupOrder, isOnCurve, points, pt } from "./curve";
import * as elgamal from "./elgamal";
import { addedSymmetricKeys, searchExponent, symmetricKeys } from "./keycount";
import * as kn from "./knapsack";
import { millerRabinTrace, passesMillerRabin } from "./miller-rabin";
import { byteLength, maxMessageLength, mgf1, SHA256 } from "./oaep";
import * as rsa from "./rsa";
import { inverseTable, squareMultiply } from "./square-multiply";

type Q = { id: string; type: string; q: string; answer: unknown; options?: string[]; explain?: string; tags?: string[] };
const load = (file: string) =>
  parse(readFileSync(fileURLToPath(new URL(`../../modules/05-public-key/${file}`, import.meta.url)), "utf8")) as {
    id: string;
    draft?: boolean;
    questions: Q[];
  };
const quiz = load("quiz.ro.yaml");
const exercises = load("exercises.ro.yaml");
const all = [...quiz.questions, ...exercises.questions];
const v = (...a: number[]) => a.map(BigInt);

/* ---------- answer keys: one check per question ---------- */

const asked = new Set<string>();
function key(id: string): Q {
  const x = all.find((y) => y.id === id);
  if (!x) throw new Error(`no question ${id}`);
  asked.add(id);
  return x;
}
/** The keyed option (single choice) as text. */
const chosen = (id: string) => {
  const x = key(id);
  return x.options![x.answer as number];
};
const num = (id: string) => BigInt(key(id).answer as number);

describe("quiz split", () => {
  it("both files are published with at most 25 questions and unique ids", () => {
    expect([quiz.id, quiz.draft, quiz.questions.length]).toEqual(["m5-quiz", undefined, 25]);
    expect([exercises.id, exercises.draft, exercises.questions.length]).toEqual(["m5-exercises", undefined, 25]);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const x of all) expect(x.explain, x.id).toBeTruthy();
  });

  it("every problem type has at least two exam questions", () => {
    const types: Record<string, string[]> = {
      "1 key counts": ["keycount-growth", "keycount-users", "keycount-leave"],
      "2 hybrid": ["hybrid-order", "hybrid-recipients", "hybrid-swapped-key"],
      "3 super-increasing": ["knapsack-greedy-96", "knapsack-which-super", "knapsack-final-rest"],
      "4 greedy fails": ["knapsack-greedy-rest", "greedy-missed-solution", "knapsack-collision"],
      "5 MH parameters": ["mh-valid-pair", "mh-inverse-t", "mh-recover-a"],
      "6 MH permutation": ["mh-decrypt-permutation", "mh-encrypt-permutation", "mh-decrypt-letter", "mh-recover-decrypt"],
      "7 modulus > sum": ["mh-small-modulus", "mh-smallest-modulus"],
      "8 RSA exponent": ["rsa-d-modulus", "rsa-compute-d", "rsa-valid-exponent", "rsa-find-e"],
      "9 modular powers": ["modexp-power", "rsa-decrypt-small", "rsa-encrypt-17", "modexp-cost"],
      "10 RSA blocks": ["rsa-block-letters", "rsa-block-collision", "rsa-leading-zero", "rsa-text-block"],
    };
    for (const [type, ids] of Object.entries(types))
      expect(ids.filter((id) => all.find((x) => x.id === id)?.tags?.includes("exam")).length, type).toBe(ids.length);
  });
});

describe("solved problems 1–10 as shown on the problems page", () => {
  it("problem 1: 66 keys, 12 more for one new user", () => {
    expect([symmetricKeys(12), addedSymmetricKeys(12, 1)]).toEqual([66, 12]);
  });

  it("problem 3: 31 = 1011, 30 stops at 1", () => {
    const A = v(2, 5, 9, 20);
    expect(kn.isSuperIncreasing(A)).toBe(true);
    expect(kn.greedy(A, 31n)).toMatchObject({ x: "1011", solved: true });
    expect(kn.greedy(A, 30n)).toMatchObject({ rest: 1n, solved: false });
    expect(kn.solveAll(A, 30n)).toEqual([]);
  });

  it("problem 4: greedy misses 1100; 5 has two blocks", () => {
    expect(kn.greedy(v(3, 4, 6), 7n)).toMatchObject({ rest: 1n, solved: false });
    expect(kn.solveAll(v(3, 4, 6), 7n)).toEqual(["110"]);
    expect(kn.solveAll(v(2, 3, 5, 11), 5n)).toEqual(["0010", "1100"]);
  });

  const p5: kn.PrivateKey = { A: v(2, 5, 9, 20), m: 37n, t: 6n };
  it("problem 5: only (37, 6); s = 31; B; A back from s and B", () => {
    expect(([[36n, 5n], [40n, 10n], [37n, 6n]] as const).map(([m, t]) => [kn.checkKey({ ...p5, m, t }).valid, gcd(t, m)])).toEqual([[false, 1n], [false, 10n], [true, 1n]]);
    expect(kn.inverseOfT(p5)).toBe(31n);
    expect(p5.A.map((a) => 6n * a)).toEqual(v(12, 30, 54, 120));
    expect(kn.publicKey(p5)).toEqual(v(12, 30, 17, 9));
    expect(kn.publicKey(p5).map((b) => mod(31n * b, 37n))).toEqual(p5.A);
  });

  it("problem 6: the table, c = 39, z = 0111, x = 1011", () => {
    const k: kn.PrivateKey = { A: v(2, 3, 7, 15), m: 31n, t: 9n, pi: [3, 1, 4, 2] };
    expect(k.pi!.map((p) => 9n * k.A[p - 1])).toEqual(v(63, 18, 135, 27));
    expect(kn.publicKey(k)).toEqual(v(1, 18, 11, 27));
    expect(kn.weightedSum(kn.publicKey(k), "1011")).toBe(39n);
    expect(7n * 39n).toBe(273n);
    expect(kn.decryptTrace(k, 39n)).toMatchObject({ s: 7n, k: 25n, z: "0111", x: "1011" });
  });

  it("problem 7: 1111 comes back as 0000; m = 29 repairs it", () => {
    const k: kn.PrivateKey = { A: v(2, 3, 7, 15), m: 27n, t: 2n };
    expect(kn.publicKey(k)).toEqual(v(4, 6, 14, 3));
    expect(kn.weightedSum(kn.publicKey(k), "1111")).toBe(27n);
    expect(kn.decryptTrace(k, 27n)).toMatchObject({ s: 14n, k: 0n, x: "0000" });
    const fixed = { ...k, m: 29n };
    expect(kn.checkKey(fixed).valid).toBe(true);
    expect(kn.decryptTrace(fixed, kn.weightedSum(kn.publicKey(fixed), "1111")).x).toBe("1111");
  });

  it("problem 8: e = 13, d = 37, the Euclid table, and 6 does not decrypt", () => {
    expect([5n, 13n, 12n].map((e) => gcd(e, 60n))).toEqual([5n, 1n, 12n]);
    expect(rsa.generateKey(7n, 11n, 13n)).toMatchObject({ n: 77n, phi: 60n, d: 37n });
    const t = inverseTable(13n, 60n);
    expect(t.rows.slice(0, -1).map((r) => [r.q, r.r1, r.r2, r.r, r.t1, r.t2, r.t].map(Number))).toEqual([
      [4, 60, 13, 8, 0, 1, -4],
      [1, 13, 8, 5, 1, -4, 5],
      [1, 8, 5, 3, -4, 5, -9],
      [1, 5, 3, 2, 5, -9, 14],
      [1, 3, 2, 1, -9, 14, -23],
      [2, 2, 1, 0, 14, -23, 60],
    ]);
    expect(t).toMatchObject({ t: -23n, inverse: 37n });
    expect([modInverse(13n, 77n), mod(13n * 6n, 60n), 13n * 37n]).toEqual([6n, 18n, 8n * 60n + 1n]);
    expect(modPow(modPow(2n, 13n, 77n), 6n, 77n)).not.toBe(2n);
  });

  it("problem 9: 7 → 13 → 7, with the squares and partial products", () => {
    expect(rsa.generateKey(5n, 11n, 3n)).toMatchObject({ phi: 40n, d: 27n });
    expect(modPow(7n, 3n, 55n)).toBe(13n);
    const t = squareMultiply(13n, 27n, 55n);
    expect(t.rows.map((r) => r.A)).toEqual(v(13, 4, 16, 36, 31));
    expect([mod(31n * 36n, 55n), mod(16n * 4n, 55n), mod(9n * 13n, 55n)]).toEqual(v(16, 9, 7));
    expect([t.result, t.squarings, t.multiplications]).toEqual([7n, 4, 3]);
  });

  it("problem 10: AB, BA, the collision with space + N, one letter per block", () => {
    expect(["AB", "BA"].map((b) => rsa.encodeBlock(b, "space00"))).toEqual(v(102, 201));
    expect(rsa.decodeBlock(mod(201n, 187n), 2, "space00")).toBe(" N");
    expect([1, 2].map((L) => rsa.maxBlockValue(L, "space00"))).toEqual(v(26, 2626));
    expect((26n * (100n ** 2n - 1n)) / 99n).toBe(2626n);
    expect(rsa.blockLetters(187n, "space00")).toBe(1);
    expect([1n, 0n].map((m) => rsa.decodeBlock(m, 1, "space00"))).toEqual(["A", " "]);
  });
});

describe("m5-quiz keys", () => {
  it("keys and trapdoors", () => {
    expect(addedSymmetricKeys(30, 5)).toBe(key("keycount-growth").answer);
    expect(key("hybrid-order").answer).toEqual([0, 1, 2, 3, 4]);
    expect(searchExponent(3, 7, 17).length).toBe(key("dlog-search").answer);
    expect(chosen("trapdoor-meaning")).toContain("doar de cine știe o informație secretă");
  });

  it("knapsack and Merkle–Hellman", () => {
    expect(kn.greedy(v(3, 4, 9, 18, 37, 75), 96n)).toMatchObject({ x: key("knapsack-greedy-96").answer, solved: true });
    expect(kn.solveAll(v(4, 6, 9), 10n)).toEqual(["110"]);
    expect(chosen("knapsack-greedy-rest")).toContain("suma 10 are o soluție");
    const k: kn.PrivateKey = { A: v(3, 5, 11, 23), m: 47n, t: 10n, pi: [4, 1, 3, 2] };
    expect(kn.decryptTrace(k, 19n).x).toBe(key("mh-decrypt-permutation").answer);
    const pairs = key("mh-valid-pair").options!.map((o) => o.match(/\d+/g)!.map(BigInt));
    expect(pairs.map(([m, t]) => kn.checkKey({ A: v(2, 3, 6, 13), m, t }).valid).indexOf(true)).toBe(key("mh-valid-pair").answer);
  });

  it("mh-small-modulus: 1111 → 76 → 3 → 1000", () => {
    const k: kn.PrivateKey = { A: v(3, 4, 8, 17), m: 29n, t: 6n };
    expect(kn.checkKey(k)).toMatchObject({ superIncreasing: true, modulusOk: false, coprime: true });
    expect([kn.sum(k.A), kn.publicKey(k)]).toEqual([32n, v(18, 24, 19, 15)]);
    expect(kn.weightedSum(kn.publicKey(k), "1111")).toBe(76n);
    expect(kn.decryptTrace(k, 76n)).toMatchObject({ s: 5n, k: 3n, x: key("mh-small-modulus").answer });
  });

  it("RSA and modular arithmetic", () => {
    expect(chosen("rsa-d-modulus")).toBe("$\\varphi(n)$");
    expect(rsa.generateKey(11n, 23n, 7n).d).toBe(num("rsa-compute-d"));
    expect(modPow(3n, 50n, 77n)).toBe(num("modexp-power"));
    expect(modInverse(37n, 108n)).toBe(num("modexp-inverse"));
  });

  it("rsa-decrypt-small: 122⁶⁴ = 11, 11 · 122 = 12 (mod 133)", () => {
    expect(rsa.generateKey(7n, 19n, 5n)).toMatchObject({ n: 133n, d: 65n });
    const t = squareMultiply(122n, 65n, 133n);
    expect([t.result, t.squarings, t.rows.at(-1)!.A]).toEqual([num("rsa-decrypt-small"), 6, 11n]);
    expect((65).toString(2)).toBe("1000001");
  });

  it("rsa-block-letters: ZZZ = 262626 is above 262063 = 503 · 521", () => {
    expect(503n * 521n).toBe(262063n);
    expect([503n, 521n].every(rsa.isSmallPrime)).toBe(true);
    expect(rsa.maxBlockValue(3, "space00")).toBe(262626n);
    expect(rsa.blockLetters(262063n, "space00")).toBe(key("rsa-block-letters").answer);
  });

  it("OAEP and Miller–Rabin", () => {
    expect(maxMessageLength(384)).toBe(key("oaep-max-3072").answer);
    expect(key("oaep-decode-order").answer).toEqual([0, 1, 2, 3, 4]);
    expect(millerRabinTrace(73n, 5n)).toMatchObject({ passes: true });
    expect(modPow(5n, 9n, 73n)).toBe(num("mr-chain-73"));
    expect([passesMillerRabin(25n, 7n), passesMillerRabin(25n, 2n)]).toEqual([true, false]);
    expect(chosen("mr-pass-meaning")).toContain("pseudoprim tare");
  });

  it("Elgamal and curves", () => {
    expect(elgamal.decrypt(53n, 7n, 32n, 10n)).toMatchObject({ M: num("elgamal-decrypt") });
    expect(elgamal.recoverFromReusedR(53n, 30n, 47n, 28n)).toBe(num("elgamal-reused-r"));
    expect(add(curve(19, 3, 1), pt(1, 10), pt(7, 2))?.x).toBe(num("curve-add-x"));
    expect(mod(40n, 23n)).toBe(num("curve-scalar-mod-n"));
    expect(mod(10n * modInverse(11n, 31n)!, 31n)).toBe(num("mv-decrypt"));
    expect(chosen("mv-no-encoding")).toContain("nu se adună ca punct");
  });
});

describe("m5-exercises keys", () => {
  it("problem 1: 190 keys → 20 users; 4 of 25 leave → 90", () => {
    expect(symmetricKeys(key("keycount-users").answer as number)).toBe(190);
    expect([symmetricKeys(25), symmetricKeys(21), symmetricKeys(4), 4 * 24]).toEqual([300, 210, 6, 96]);
    expect(symmetricKeys(25) - symmetricKeys(21)).toBe(key("keycount-leave").answer);
  });

  it("problem 2: one file + six session keys; the key's owner reads", () => {
    expect(1 + 6).toBe(key("hybrid-recipients").answer);
    expect(chosen("hybrid-swapped-key")).toBe("Numai Eva.");
  });

  it("problem 3", () => {
    const x = key("knapsack-which-super");
    const ok = x.options!.map((o) => kn.isSuperIncreasing(o.match(/\d+/g)!.map(BigInt)));
    expect(ok.flatMap((yes, i) => (yes ? [i] : []))).toEqual(x.answer);
    const A = v(3, 5, 9, 18, 40);
    expect(kn.isSuperIncreasing(A)).toBe(true);
    const g = kn.greedy(A, 39n);
    expect(g.rows.map((r) => r.after)).toEqual(v(39, 21, 12, 7, 4));
    expect(g.rest).toBe(num("knapsack-final-rest"));
    expect(kn.solveAll(A, 39n)).toEqual([]);
  });

  it("problem 4", () => {
    const A = v(4, 7, 9, 17);
    expect(kn.isSuperIncreasing(A)).toBe(false);
    expect(kn.greedy(A, 28n)).toMatchObject({ rest: 2n, x: "0011" });
    expect(kn.solveAll(A, 28n)).toEqual([key("greedy-missed-solution").answer]);
    const B = v(3, 6, 8, 14);
    expect(kn.solveAll(B, 17n)).toEqual(["1001", key("knapsack-collision").answer]);
    expect(kn.weightedSum(B, "0110")).toBe(14n);
  });

  const rec: kn.PrivateKey = { A: v(2, 5, 8, 17, 34), m: 71n, t: 19n };
  it("problem 5", () => {
    expect(inverseTable(9n, 41n)).toMatchObject({ t: -9n, inverse: num("mh-inverse-t") });
    expect(kn.checkKey(rec).valid).toBe(true);
    expect([kn.inverseOfT(rec), kn.publicKey(rec)]).toEqual([15n, v(38, 24, 10, 39, 7)]);
    expect(rec.A[3]).toBe(num("mh-recover-a"));
    expect([mod(15n * 39n, 71n), mod(19n * 39n, 71n)]).toEqual([17n, 31n]);
  });

  it("problem 6", () => {
    const k: kn.PrivateKey = { A: v(2, 3, 6, 12), m: 25n, t: 7n, pi: [4, 2, 1, 3] };
    expect(kn.checkKey(k).valid).toBe(true);
    expect(kn.publicKey(k)).toEqual(v(9, 21, 14, 17));
    expect(kn.weightedSum(kn.publicKey(k), "1101")).toBe(num("mh-encrypt-permutation"));
    expect(kn.publicKey({ ...k, pi: undefined })).toEqual(v(14, 21, 17, 9));
    expect([kn.weightedSum(v(14, 21, 17, 9), "1101"), mod(47n, 25n)]).toEqual([44n, 22n]);

    const letter: kn.PrivateKey = { A: v(1, 3, 5, 11, 23), m: 47n, t: 15n, pi: [3, 5, 1, 4, 2] };
    expect(kn.checkKey(letter).valid).toBe(true);
    const d = kn.decryptTrace(letter, 55n);
    expect(d).toMatchObject({ s: 22n, k: 35n, z: "10011", x: "01110" });
    expect(kn.blocksToText([d.x])).toBe(key("mh-decrypt-letter").answer);
    expect(kn.blocksToText([d.z])).toBe("S");

    const r = kn.decryptTrace(rec, 69n);
    expect([r.k, r.x]).toEqual([41n, key("mh-recover-decrypt").answer]);
    expect(r.greedy.rows.map((x) => (x.take ? "1" : "0")).join("")).toBe("10011");
  });

  it("problem 7: 27 and 28 fail, 29 works", () => {
    const A = v(1, 4, 7, 14);
    expect(kn.sum(A)).toBe(26n);
    expect([27n, 28n].map((m) => gcd(6n, m))).toEqual([3n, 2n]);
    let m = 1n;
    while (!kn.checkKey({ A, m, t: 6n }).valid) m++;
    expect(m).toBe(num("mh-smallest-modulus"));
  });

  it("problem 8", () => {
    const x = key("rsa-valid-exponent");
    const es = x.options!.map((o) => BigInt(o.replaceAll("$", "")));
    expect(es.map((e) => gcd(e, 96n) === 1n).indexOf(true)).toBe(x.answer);
    expect(es.filter((e) => gcd(e, 96n) === 1n)).toHaveLength(1);
    expect(es.map((e) => gcd(e, 119n))).toEqual(v(1, 7, 1, 7)); // 9 passes only against n
    const k = rsa.generateKey(5n, 23n, num("rsa-find-e"));
    expect([k.phi, k.d, modInverse(27n, 115n)]).toEqual([88n, 27n, 98n]);
  });

  it("problem 9", () => {
    expect(rsa.generateKey(7n, 23n, 17n).n).toBe(161n);
    const t = squareMultiply(10n, 17n, 161n);
    expect(t.rows.map((r) => r.A)).toEqual(v(10, 100, 18, 2, 4));
    expect(t.result).toBe(num("rsa-encrypt-17"));
    const c = squareMultiply(3n, 45n, 1009n);
    expect([c.squarings, c.multiplications]).toEqual([5, 3]);
    expect(c.squarings + c.multiplications).toBe(key("modexp-cost").answer);
  });

  it("problem 10 and RSA on text", () => {
    expect(rsa.encodeBlock("BZ", "space00")).toBe(226n);
    expect(rsa.decodeBlock(mod(226n, 209n), 2, "space00")).toBe(` ${key("rsa-block-collision").answer}`);
    expect(rsa.decodeBlock(17n, 2, "A00")).toBe("AR");
    expect(rsa.decodeBlock(120n, 2, "space00")).toBe(key("rsa-leading-zero").answer);
    const k = rsa.generateKey(53n, 59n, 3n);
    expect([k.n, rsa.blockLetters(k.n, "space00"), rsa.encodeBlock("OK", "space00")]).toEqual([3127n, 2, 1511n]);
    expect(modPow(1511n, 2n, 3127n)).toBe(411n);
    expect(rsa.encrypt(k, 1511n)).toBe(num("rsa-text-block"));
    expect(rsa.encrypt(k, rsa.encodeBlock("OK", "A00"))).toBe(3088n);
  });

  it("theory", () => {
    expect([65537 === 2 ** 16 + 1, squareMultiply(2n, 65537n, 1009n)]).toMatchObject([true, { squarings: 16, multiplications: 1 }]);
    expect(chosen("rsa-e-65537")).toContain("doi biți egali cu 1");
    expect(chosen("mh-why-broken")).toContain("(m', s')");
  });

  it("Elgamal and curves", () => {
    const pub = { p: 47n, alpha: 5n, beta: 40n };
    expect(elgamal.primitiveRootCheck(5n, 47n).primitive).toBe(true);
    expect(elgamal.publicKey(47n, 5n, 9n)).toEqual(pub);
    expect(elgamal.encrypt(pub, 20n, 6n)).toMatchObject({ c1: 21n, mask: 8n, c2: num("elgamal-encrypt-c2") });
    expect(mod(20n * 21n, 47n)).toBe(44n);
    const E = curve(5, 1, 1);
    expect([...new Set(points(E).map((P) => P.x))]).toEqual(v(0, 2, 3, 4));
    expect([points(E).length, groupOrder(E)]).toEqual([8, key("curve-group-order").answer]);
  });
});

it("every quiz and exercise key was checked above", () => {
  expect(all.map((x) => x.id).filter((id) => !asked.has(id))).toEqual([]);
});

describe("lab 4: check vectors", () => {
  it("page 8, Merkle–Hellman", () => {
    const k: kn.PrivateKey = { A: v(2, 3, 7, 14, 30), m: 61n, t: 17n, pi: [3, 1, 5, 2, 4] };
    expect(kn.checkKey(k).valid).toBe(true);
    expect(kn.publicKey(k)).toEqual(v(58, 34, 22, 51, 55));
    expect(kn.weightedSum(kn.publicKey(k), "10110")).toBe(131n);
    expect(kn.decryptTrace(k, 131n)).toMatchObject({ s: 18n, k: 40n, z: "01101", x: "10110" });
  });

  it("page 12, RSA: 65 → 2790, and the text „USM ”", () => {
    const k = rsa.generateKey(61n, 53n, 17n);
    expect(k).toMatchObject({ n: 3233n, phi: 3120n, d: 2753n });
    expect([rsa.encrypt(k, 65n), rsa.decrypt(k, 2790n)]).toEqual([2790n, 65n]);
    expect(rsa.blockLetters(k.n, "space00")).toBe(2);
    const blocks = ["US", "M "].map((b) => rsa.encodeBlock(b, "space00"));
    expect(blocks).toEqual(v(2119, 1300));
    const c = blocks.map((m) => rsa.encrypt(k, m));
    expect(c).toEqual(v(476, 2506));
    expect(c.map((x) => rsa.decodeBlock(rsa.decrypt(k, x), 2, "space00")).join("")).toBe("USM ");
    expect(byteLength(k.n)).toBe(2);
  });

  it("pages 13 and 17: 190 bytes, lHash of the empty label, MGF1 against node:crypto", () => {
    expect(maxMessageLength(2048 / 8)).toBe(190);
    expect(toHex(SHA256.digest(new Uint8Array()))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    const expected = "382576a7841021cc28fc4c0948753fb8312090cea942ea4c4e735d10dc724b155f9f6069f289d61daca0cb814502ef04eae1";
    expect(toHex(mgf1(new TextEncoder().encode("bar"), 50))).toBe(expected);
    const h = (i: number) => createHash("sha256").update("bar").update(Uint8Array.of(0, 0, 0, i)).digest("hex");
    expect((h(0) + h(1)).slice(0, 100)).toBe(expected);
  });
});

describe("individual tasks: flaws in the statements, no answers", () => {
  it("task 20: three points are not on its curve mod 17, but on the curve mod 11 of task 23", () => {
    const P = [pt(2, 7), pt(5, 2), pt(3, 6)];
    expect(P.map((p) => isOnCurve(curve(17, 2, 2), p))).toEqual([false, false, false]);
    expect(P.map((p) => isOnCurve(curve(11, 1, 6), p))).toEqual([true, true, true]);
  });

  it("task 7g: e shares a factor with phi(n); task 8a: 100 is not a product of two distinct primes", () => {
    expect(() => rsa.generateKey(19n, 23n, 3n)).toThrow("gcd(e, phi(n)) must be 1");
    expect(elgamal.primeFactors(100n).reduce((a, b) => a * b, 1n)).not.toBe(100n);
    expect(elgamal.primeFactors(143n)).toEqual(v(11, 13));
  });
});
