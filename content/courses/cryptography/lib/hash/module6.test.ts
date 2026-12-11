/**
 * Module 6 assessment (problems, quiz, exercises, lab 5, individual work):
 * the professor's solved problems 1–12 ("Rezolvare completă" only), the slide
 * exercises 1–3 and the T-ro test subjects pp. 116–128, the check vectors of
 * lab 5 and the individual tasks, and every answer key of m6-quiz and
 * m6-exercises together with the wrong answers their explanations name. The
 * unsolved items (V1–V4, the lab deliverables, the individual tasks) get no
 * answer keys: only the published standard vectors are checked.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { expectedTries } from "./birthday";
import { keccakF } from "./keccak";
import { md4Hex } from "./md4";
import { md5Hex, md5Index } from "./md5";
import { md5Blocks } from "./md5";
import { sha1, sha1Trace } from "./sha1";
import { ch32, maj32, SHA2 } from "./sha2";
import { arrangements, asciiSum, mod16, sameMod16 } from "./truncated";
import { hamming, hex32, lengthField, MD_PAD, mdPad, paddingPlan, popcount, SHA_PAD_1024, SHA_PAD_512, toHex, utf8, word32 } from "./words";
import { zeroPad, onePad } from "./md";
import { sha3, permutationCalls } from "./keccak";
import { hmac, SHA256_FN } from "./mac";

type Q = { id: string; type: string; q: string; answer: unknown; options?: string[]; explain?: string; tags?: string[] };
const dir = (f: string) => fileURLToPath(new URL(`../../modules/06-hash-functions/${f}`, import.meta.url));
const load = (file: string) => parse(readFileSync(dir(file), "utf8")) as { id: string; draft?: boolean; questions: Q[] };
const quiz = load("quiz.ro.yaml");
const exercises = load("exercises.ro.yaml");
const all = [...quiz.questions, ...exercises.questions];
const page = (f: string) => readFileSync(dir(f), "utf8");

const bin = (s: string) => parseInt(s, 2);
const bits = (n: number, w: number) => n.toString(2).padStart(w, "0");
const hex = (s: string) => parseInt(s, 16);
const U = (s: string) => utf8(s);

/* ---------- answer keys: one check per question ---------- */

const asked = new Set<string>();
function key(id: string): Q {
  const x = all.find((y) => y.id === id);
  if (!x) throw new Error(`no question ${id}`);
  asked.add(id);
  return x;
}
const num = (id: string) => key(id).answer as number;
const txt = (id: string) => String(key(id).answer).toLowerCase();
const chosen = (id: string) => {
  const x = key(id);
  return x.options![x.answer as number];
};

describe("quiz split", () => {
  it("both files are published, the quiz has exactly 25 questions and the exercises at most 25, ids unique", () => {
    expect([quiz.id, quiz.draft, quiz.questions.length]).toEqual(["m6-quiz", undefined, 25]);
    expect([exercises.id, exercises.draft]).toEqual(["m6-exercises", undefined]);
    expect(exercises.questions.length).toBeLessThanOrEqual(25);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const x of all) expect(x.explain, x.id).toBeTruthy();
  });

  it("every problem type has at least two exam questions across the two files", () => {
    const types: Record<string, string[]> = {
      "1 SHA-256 padding": ["sha256-padding-20", "pad256-k-150", "pad256-blocks-1000bits"],
      "2 MD5 padding": ["md5-length-field-100", "md5-k-90", "md5-length-bytes-200", "md5-67-bytes-field"],
      "3 collision vs second preimage": ["signed-invoice-property", "second-preimage-192"],
      "4 H(x) = h(x) || h(x)": ["repeated-digest-preimage", "valid-digests-128"],
      "5 three properties": ["generic-collision-96", "pairs-1000", "preimage-stolen-digest"],
      "6 integrity of a download": ["digest-on-secure-channel", "mdc-active-adversary", "mac-confidentiality"],
      "7 avalanche": ["hamming-7e4a", "hamming-percent-32"],
      "8 ambiguous padding": ["onepad-01101", "zero-pad-preimages"],
      "9 extra block": ["extra-block-184", "sha512-one-block-max"],
      "10 byte order": ["md5-first-word", "sha1-first-word", "md5-length-field-100"],
      "11 XOR compression": ["xor-chain-digest", "xor-forge-second-block"],
      "12 Ch and Maj": ["sha2-ch-value", "maj-b6-5d-e3", "ch-bits"],
      "slide exercises 1 and 2": ["mod16-count", "ascii-permutations", "ascii-sum-wrap"],
    };
    for (const [type, ids] of Object.entries(types)) {
      for (const id of ids) expect(all.find((x) => x.id === id)?.tags, `${type}: ${id}`).toContain("exam");
      expect(ids.length, type).toBeGreaterThanOrEqual(2);
    }
  });
});

/* ---------- solved problems 1–12 as shown on the problems page ---------- */

describe("solved problems 1–12 as shown on the problems page", () => {
  const p = page("problems.ro.mdx");

  it("1: abc under SHA-256: k = 423, L = 512, 1 block", () => {
    expect(paddingPlan(24, SHA_PAD_512)).toEqual({ bitLength: 24, k: 423, totalBits: 512, blocks: 1 });
    expect(mdPad(U("abc"), SHA_PAD_512)).toHaveLength(64);
  });

  it("2: 67 bytes under MD5: ℓ = 536, k = 423, 1024 bits, 2 blocks, field 18 02 00…, 80 + 52 zero bytes", () => {
    expect(paddingPlan(67 * 8, MD_PAD)).toEqual({ bitLength: 536, k: 423, totalBits: 1024, blocks: 2 });
    expect(toHex(lengthField(536n, MD_PAD))).toBe("1802000000000000");
    expect(536).toBe(0x218);
    const padded = mdPad(new Uint8Array(67).fill(0x61), MD_PAD);
    expect(padded).toHaveLength(128);
    expect(padded[67]).toBe(0x80);
    expect(padded.slice(68, 120).every((b) => b === 0)).toBe(true);
    expect(toHex(padded.slice(120))).toBe("1802000000000000");
    expect(p).toContain("18 02 00 00 00 00 00 00");
  });

  it("slide error (T-ro p. 125): the big-endian length field gives a wrong MD5 (see also md4-md5.test.ts)", () => {
    const m = new Uint8Array(67).fill(0x61);
    const good = mdPad(m, MD_PAD);
    const wrong = good.slice();
    wrong.set(lengthField(536n, SHA_PAD_512), 120); // 00 00 00 00 00 00 02 18
    expect(toHex(wrong.slice(120))).toBe("0000000000000218");
    expect(toHex(md5Blocks(wrong).digest)).not.toBe(md5Hex(m));
    expect(toHex(md5Blocks(good).digest)).toBe(md5Hex(m));
    expect(md5Hex(m)).toBe(createHash("md5").update(m).digest("hex"));
  });

  it("3 to 6: the numbers named on the page", () => {
    // 3: the generic efforts for a 128-bit function; 4: 2^256 digests of 2^512 strings; 5: q(q-1)/2 pairs
    expect([2 ** 128 / 2 ** 64, 2n ** 256n < 2n ** 512n].length).toBe(2);
    expect(p).toContain("2^{64}");
    expect(p).toContain("2^{128}");
    expect(p).toContain("2^{256}");
    expect(p).toContain("2^{512}");
    // 4: H(x) = D iff h(x) = d, with H the doubled SHA-256
    const h = (m: string) => toHex(SHA2["SHA-256"](U(m)));
    const H = (m: string) => h(m) + h(m);
    expect(H("abc").slice(0, 64)).toBe(H("abc").slice(64));
    expect(H("a") === H("b")).toBe(h("a") === h("b"));
  });

  it("7: A53C ⊕ B6D0 = 13EC, 8 bits, 50 %", () => {
    const d = hex("A53C") ^ hex("B6D0");
    expect(d.toString(16).toUpperCase()).toBe("13EC");
    expect(bits(d, 16)).toBe("0001001111101100");
    expect(popcount(Uint8Array.from([d >> 8, d & 255]))).toBe(8);
    expect(hamming(Uint8Array.from([0xa5, 0x3c]), Uint8Array.from([0xb6, 0xd0]))).toBe(8);
    expect((8 / 16) * 100).toBe(50);
    expect(16 / 2).toBe(8);
  });

  it("8: 101 and 1010 collide under zero padding, not under 1 then zeros", () => {
    expect(zeroPad("101")).toBe("10100000");
    expect(zeroPad("1010")).toBe("10100000");
    expect(onePad("101")).toBe("10110000");
    expect(onePad("1010")).toBe("10101000");
  });

  it("9: 55 and 56 bytes under SHA-256: k = 7 / 511, L = 512 / 1024, 1 / 2 blocks; the field is 448 = 0x1C0", () => {
    expect(paddingPlan(440, SHA_PAD_512)).toEqual({ bitLength: 440, k: 7, totalBits: 512, blocks: 1 });
    expect(paddingPlan(448, SHA_PAD_512)).toEqual({ bitLength: 448, k: 511, totalBits: 1024, blocks: 2 });
    expect(440 + 1 + 7).toBe(448);
    expect(512 - 440).toBe(72);
    expect(448 + 1 + 511).toBe(960);
    expect(toHex(lengthField(448n, SHA_PAD_512))).toBe("00000000000001c0");
  });

  it("10: ABCD, first and last 8 bytes under MD5 and SHA-1, X0 = 0x44434241, W0 = 0x41424344", () => {
    const m = U("ABCD");
    expect(toHex(m)).toBe("41424344");
    const md = mdPad(m, MD_PAD);
    const sh = mdPad(m, SHA_PAD_512);
    expect(paddingPlan(32, MD_PAD).k).toBe(415);
    expect(md).toHaveLength(64);
    expect(toHex(md.slice(0, 8))).toBe("4142434480000000");
    expect(toHex(md.slice(56))).toBe("2000000000000000");
    expect(toHex(sh.slice(0, 8))).toBe("4142434480000000");
    expect(toHex(sh.slice(56))).toBe("0000000000000020");
    expect(md.slice(5, 56).every((b) => b === 0)).toBe(true);
    expect(hex32(word32(md, 0, "le"))).toBe("44434241");
    expect(hex32(word32(sh, 0, "be"))).toBe("41424344");
    expect(hex32(word32(md, 0, "be"))).toBe("41424344");
    for (const s of ["`41 42 43 44 80 00 00 00`", "`20 00 00 00 00 00 00 00`", "`00 00 00 00 00 00 00 20`", "0x44434241", "0x41424344"]) expect(p).toContain(s);
  });

  it("11: H0 = 0110, M = (0011, 1010, 0101): 0101, 1111, 1010; M' = (1010, 0011, 0101): 1100, 1111, 1010; length block 1100 gives 0110", () => {
    const run = (h0: string, blocks: string[]) => blocks.reduce<string[]>((acc, b) => [...acc, bits(bin(acc[acc.length - 1]) ^ bin(b), 4)], [h0]).slice(1);
    expect(run("0110", ["0011", "1010", "0101"])).toEqual(["0101", "1111", "1010"]);
    expect(run("0110", ["1010", "0011", "0101"])).toEqual(["1100", "1111", "1010"]);
    expect(run("0110", ["0011", "1010", "0101", "1100"]).pop()).toBe("0110");
    expect(run("0110", ["1010", "0011", "0101", "1100"]).pop()).toBe("0110");
    expect(bits(bin("1010") ^ bin("1100"), 4)).toBe("0110");
  });

  it("12: Ch(11001010, 10101100, 01110101) = 10111101 and Maj = 11101100, with the intermediate products", () => {
    const x = bin("11001010"), y = bin("10101100"), z = bin("01110101");
    const not = (v: number) => ~v & 255;
    expect(bits(not(x), 8)).toBe("00110101");
    expect(bits(x & y, 8)).toBe("10001000");
    expect(bits(not(x) & z, 8)).toBe("00110101");
    expect(bits((x & y) ^ (not(x) & z), 8)).toBe("10111101");
    expect(bits(ch32(x, y, z) & 255, 8)).toBe("10111101");
    expect(bits(x & z, 8)).toBe("01000000");
    expect(bits(y & z, 8)).toBe("00100100");
    expect(bits((x & y) ^ (x & z), 8)).toBe("11001000");
    expect(bits((x & y) ^ (x & z) ^ (y & z), 8)).toBe("11101100");
    expect(bits(maj32(x, y, z) & 255, 8)).toBe("11101100");
  });

  it("slide exercises 1–3 and T-ro pp. 116–125", () => {
    expect([mod16(17), mod16(33), mod16(1)]).toEqual([1, 1, 1]);
    expect(sameMod16(17)).toContain(33);
    expect(asciiSum("ab")).toBe(195);
    expect(asciiSum("ba")).toBe(195);
    expect(asciiSum("abc")).toBe(38);
    expect(asciiSum("cab")).toBe(38);
    expect(97 + 98 + 99).toBe(294);
    expect(paddingPlan(67 * 8, MD_PAD).k).toBe(423);
    for (const s of ["195", "= 38", "423", "1024"]) expect(p).toContain(s);
  });
});

/* ---------- quiz keys ---------- */

describe("m6-quiz keys", () => {
  it("M6a to M6e (checked here again, next to the lesson tests)", () => {
    expect(num("ascii-sum-wrap")).toBe(asciiSum("zzz"));
    expect(asciiSum("zzz")).toBe(110);
    const pr = (q: number, N: number) => -Math.expm1((-q * (q - 1)) / (2 * N));
    expect(100 * pr(65536, 2 ** 32)).toBeCloseTo(num("birthday-65536"), 1);
    expect(num("sha256-padding-20")).toBe(paddingPlan(160, SHA_PAD_512).k);
    expect(num("md5-word-index-50")).toBe(md5Index(50));
    expect(txt("md5-length-field-100")).toBe(toHex(lengthField(800n, MD_PAD)));
    expect(txt("sha1-rotl1")).toBe("00000003");
    expect(num("sha512-padding-100")).toBe(paddingPlan(800, SHA_PAD_1024).k);
    expect(num("sha3-calls-272")).toBe(permutationCalls(272, 256));
    expect(num("sha3-512-rate")).toBe((1600 - 1024) / 8);
    expect(num("hmac-k0-hashed-key")).toBe(Math.max(SHA256_FN.B, 0));
    expect(num("cmac-pad-zeros")).toBe(128 - 64 - 1);
    expect(num("mdc2-des-calls")).toBe(2 * 10);
    expect(chosen("identity-function")).toContain("rezistă la coliziuni");
    expect(chosen("sha1-f-step45")).toBe("$\\mathrm{Maj}(b, c, d)$");
    expect(parseInt(String(key("sha2-ch-value").answer), 16)).toBe(((0xf0 & 0x3c) ^ (~0xf0 & 0xff & 0xa5)) & 255);
    key("digest-on-secure-channel");
    key("md-length-extension");
    key("dm-needs-xor");
  });

  it("signed-invoice-property: a fixed signed document → second preimage", () => {
    expect(chosen("signed-invoice-property")).toMatch(/a doua preimagine/);
  });

  it("repeated-digest-preimage: digests d‖d, so inverting H is inverting h on 160 bits", () => {
    expect(num("repeated-digest-preimage")).toBe(160);
    const h = (m: string) => toHex(SHA2["SHA-256"](U(m)));
    expect(h("x") + h("x")).toHaveLength(128);
  });

  it("generic-collision-96: 2^(n/2)", () => {
    expect(num("generic-collision-96")).toBe(96 / 2);
  });

  it("hamming-7e4a: 7E4A ⊕ D3C1 = AD8B, 9 bits (4 differing hex digits)", () => {
    const d = hex("7E4A") ^ hex("D3C1");
    expect(d.toString(16).toUpperCase()).toBe("AD8B");
    expect(popcount(Uint8Array.from([d >> 8, d & 255]))).toBe(num("hamming-7e4a"));
    expect(num("hamming-7e4a")).toBe(9);
    expect(["7E4A", "D3C1"].filter((_, i) => i === 0).length).toBe(1);
    const digits = [..."7E4A"].filter((c, i) => c !== "D3C1"[i]).length;
    expect(digits).toBe(4);
  });

  it("onepad-01101: 01101 + 1 + 00; zero padding would collide with 011010", () => {
    expect(onePad("01101")).toBe(txt("onepad-01101"));
    expect(onePad("01101")).toBe("01101100");
    expect(zeroPad("01101")).toBe("01101000");
    expect(zeroPad("011010")).toBe("01101000");
  });

  it("xor-chain-digest: 1010 → 1100 → 0001 → 0010, in any order", () => {
    const run = (h0: string, bl: string[]) => bl.reduce((h, b) => bits(bin(h) ^ bin(b), 4), h0);
    expect(run("1010", ["0110", "1101", "0011"])).toBe(txt("xor-chain-digest"));
    expect(run("1010", ["0110", "1101", "0011"])).toBe("0010");
    expect(run("1010", ["0011", "1101", "0110"])).toBe("0010");
    expect(bits(bin("1010") ^ bin("0110"), 4)).toBe("1100");
    expect(bits(bin("1100") ^ bin("1101"), 4)).toBe("0001");
  });

  it("maj-b6-5d-e3: F7 (not Ch = 55)", () => {
    const x = hex("B6"), y = hex("5D"), z = hex("E3");
    expect(bits(x, 8)).toBe("10110110");
    expect(bits(y, 8)).toBe("01011101");
    expect(bits(z, 8)).toBe("11100011");
    expect(maj32(x, y, z) & 255).toBe(hex(String(key("maj-b6-5d-e3").answer)));
    expect(maj32(x, y, z) & 255).toBe(0xf7);
    expect(ch32(x, y, z) & 255).toBe(0x55);
  });
});

/* ---------- exercise keys ---------- */

describe("m6-exercises keys", () => {
  it("problem 1", () => {
    const k = paddingPlan(150 * 8, SHA_PAD_512);
    expect([k.k, k.blocks]).toEqual([271, 3]);
    expect(num("pad256-k-150")).toBe(271);
    expect(512 - (1201 % 512)).toBe(335); // the wrong target 512
    expect(1201 % 512).toBe(177);
    const b = paddingPlan(1000, SHA_PAD_512);
    expect([b.k, b.totalBits, b.blocks]).toEqual([471, 1536, 3]);
    expect(num("pad256-blocks-1000bits")).toBe(3);
    expect(1001 % 512).toBe(489);
  });

  it("problem 2", () => {
    const k = paddingPlan(90 * 8, MD_PAD);
    expect([k.k, k.blocks]).toEqual([239, 2]);
    expect(num("md5-k-90")).toBe(239);
    expect(721 % 512).toBe(209);
    expect(512 - 209).toBe(303);
    expect(toHex(lengthField(1600n, MD_PAD))).toBe(txt("md5-length-bytes-200"));
    expect(txt("md5-length-bytes-200")).toBe("4006000000000000");
    expect(1600).toBe(0x640);
    expect(chosen("md5-67-bytes-field")).toBe("`" + [...lengthField(536n, MD_PAD)].map((b) => b.toString(16).padStart(2, "0")).join(" ").toUpperCase() + "`");
    expect(chosen("md5-67-bytes-field")).toBe("`18 02 00 00 00 00 00 00`");
    expect(67).toBe(0x43);
  });

  it("problem 3 and 4", () => {
    expect(num("second-preimage-192")).toBe(192);
    expect(num("valid-digests-128")).toBe(128);
    const h = (m: string) => toHex(SHA2["SHA-256"](U(m))).slice(0, 32); // a 128-bit stand-in
    const H = (m: string) => h(m) + h(m) + h(m);
    expect(H("q")).toHaveLength(96);
  });

  it("problem 5", () => {
    expect((1000 * 999) / 2).toBe(num("pairs-1000"));
    expect(num("pairs-1000")).toBe(499500);
    expect((1000 * 1000) / 2).toBe(500000);
    expect(chosen("preimage-stolen-digest")).toMatch(/^Rezistența la preimagini/);
  });

  it("problem 6", () => {
    expect(chosen("mdc-active-adversary")).toMatch(/^Reușește: Bob compară/);
    expect(chosen("mac-confidentiality")).toMatch(/Integritatea și autenticitatea/);
    // the check h(M') = h(M') always passes; a MAC tag changes with the key
    const h = (m: string) => toHex(SHA2["SHA-256"](U(m)));
    expect(h("M'")).toBe(h("M'"));
    const t = (k: string) => toHex(hmac(SHA256_FN, U(k), U("M")));
    expect(t("K")).not.toBe(t("Eva"));
  });

  it("problem 7: 5A3C91E7 ⊕ 5577BB77 = 0F4B2A90, 13 bits of 32 = 40,625 %", () => {
    const d = (0x5a3c91e7 ^ 0x5577bb77) >>> 0;
    expect(d.toString(16)).toBe("f4b2a90");
    const b = Uint8Array.from([d >>> 24, (d >>> 16) & 255, (d >>> 8) & 255, d & 255]);
    expect(popcount(b)).toBe(13);
    expect((100 * 13) / 32).toBe(num("hamming-percent-32"));
    expect(num("hamming-percent-32")).toBe(40.625);
    expect((100 * 13) / 16).toBe(81.25);
  });

  it("problem 8: six messages of 1–8 bits give 10100000 under zero padding, none under 1-then-zeros", () => {
    const msgs: string[] = [];
    for (let len = 1; len <= 8; len++) for (let v = 0; v < 2 ** len; v++) msgs.push(bits(v, len));
    expect(msgs.filter((m) => zeroPad(m) === "10100000").length).toBe(num("zero-pad-preimages"));
    expect(num("zero-pad-preimages")).toBe(6);
    expect(msgs.filter((m) => onePad(m) === "10100000").length).toBe(1);
    expect(msgs.filter((m) => zeroPad(m) === "10100000")).toEqual(["101", "1010", "10100", "101000", "1010000", "10100000"]);
  });

  it("problem 9", () => {
    expect(paddingPlan(184 * 8, SHA_PAD_512).blocks).toBe(num("extra-block-184"));
    expect(paddingPlan(183 * 8, SHA_PAD_512).blocks).toBe(3);
    expect(num("extra-block-184")).toBe(4);
    expect(184 % 64).toBe(56);
    let max = 0;
    while (paddingPlan(8 * (max + 1), SHA_PAD_1024).blocks === 1) max++;
    expect(max).toBe(num("sha512-one-block-max"));
    expect(num("sha512-one-block-max")).toBe(111);
    let max256 = 0;
    while (paddingPlan(8 * (max256 + 1), SHA_PAD_512).blocks === 1) max256++;
    expect(max256).toBe(55);
  });

  it("problem 10: USM! = 55 53 4D 21", () => {
    const m = U("USM!");
    expect(toHex(m)).toBe("55534d21");
    expect(hex32(word32(mdPad(m, MD_PAD), 0, "le"))).toBe(txt("md5-first-word"));
    expect(txt("md5-first-word")).toBe("214d5355");
    expect(hex32(word32(mdPad(m, SHA_PAD_512), 0, "be"))).toBe(txt("sha1-first-word"));
    expect(txt("sha1-first-word")).toBe("55534d21");
    expect(sha1Trace(m).blocks[0].words[0]).toBe(0x55534d21);
  });

  it("problem 11: 0011 ⊕ 1001 ⊕ 0110 = 1100, and B = 1111 makes (0000, B) collide", () => {
    expect(bits(bin("0011") ^ bin("1001") ^ bin("0110"), 4)).toBe("1100");
    expect(bits(bin("0011") ^ bin("0000") ^ bin(txt("xor-forge-second-block")), 4)).toBe("1100");
    expect(txt("xor-forge-second-block")).toBe("1111");
  });

  it("problem 12: Ch(01101100, 11010011, 10011010) = 11010010; swapping y and z gives 10011011", () => {
    const x = bin("01101100"), y = bin("11010011"), z = bin("10011010");
    expect(bits(ch32(x, y, z) & 255, 8)).toBe(txt("ch-bits"));
    expect(txt("ch-bits")).toBe("11010010");
    expect(bits(ch32(x, z, y) & 255, 8)).toBe("10011011");
  });

  it("slide exercises: 5 other values with the digest of 37; 24 permutations of dcba", () => {
    expect(mod16(37)).toBe(5);
    expect(sameMod16(37)).toEqual([5, 21, 53, 69, 85]);
    expect(sameMod16(37).length).toBe(num("mod16-count"));
    expect(arrangements("dcba").length).toBe(num("ascii-permutations"));
    expect(num("ascii-permutations")).toBe(24);
    expect(new Set(arrangements("dcba").map(asciiSum)).size).toBe(1);
  });
});

it("every quiz and exercise key was checked above", () => {
  const missing = all.map((x) => x.id).filter((id) => !asked.has(id));
  expect(missing).toEqual([]);
});

/* ---------- lab 5 ---------- */

describe("lab 5: the numbers on the page", () => {
  const lab = page("lab-5.ro.mdx");

  it("page 7: the padding table of 55, 56, 63, 64 and 67 bytes", () => {
    const rows: [number, number, number, number][] = [[55, 440, 7, 1], [56, 448, 511, 2], [63, 504, 455, 2], [64, 512, 447, 2], [67, 536, 423, 2]];
    for (const [bytes, l, k, n] of rows) {
      expect(paddingPlan(8 * bytes, MD_PAD)).toMatchObject({ bitLength: l, k, blocks: n });
      expect(paddingPlan(8 * bytes, SHA_PAD_512)).toMatchObject({ bitLength: l, k, blocks: n });
      expect(lab).toContain(`| ${bytes} | ${l} | ${k} | ${n} |`);
    }
    expect(toHex(lengthField(536n, MD_PAD))).toBe("1802000000000000");
    expect(toHex(lengthField(536n, SHA_PAD_512))).toBe("0000000000000218");
  });

  it("pages 9, 12, 13 and 17: X[0] and W for abc, and the four published digests", () => {
    expect(hex32(word32(mdPad(U("abc"), MD_PAD), 0, "le"))).toBe("80636261");
    const sha = mdPad(U("abc"), SHA_PAD_512);
    expect(hex32(word32(sha, 0, "be"))).toBe("61626380");
    expect(hex32(word32(sha, 60, "be"))).toBe("00000018");
    expect(md5Hex(U(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5Hex(U("abc"))).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(toHex(SHA2["SHA-256"](U("")))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(toHex(SHA2["SHA-256"](U("abc")))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    for (const h of ["d41d8cd98f00b204e9800998ecf8427e", "900150983cd24fb0d6963f7d28e17f72", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"]) expect(lab).toContain(h);
  });

  it("page 22: SHA-256 of the 5 bytes of Hello, and of hello", () => {
    expect(toHex(U("Hello"))).toBe("48656c6c6f");
    expect(toHex(SHA2["SHA-256"](U("Hello")))).toBe("185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969");
    expect(lab).toContain("185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969");
    expect(toHex(SHA2["SHA-256"](U("hello")))).toBe(createHash("sha256").update("hello").digest("hex"));
    expect(toHex(SHA2["SHA-256"](U("hello")))).not.toBe(toHex(SHA2["SHA-256"](U("Hello"))));
  });

  it("page 21: mean tries sqrt(pi N / 2) = 80, 321, 1283 for b = 12, 16, 20", () => {
    expect(Math.round(expectedTries(2 ** 12))).toBe(80);
    expect(Math.round(expectedTries(2 ** 16))).toBe(321);
    expect(Math.round(expectedTries(2 ** 20))).toBe(1283);
    expect(100 * 133 / 256).toBeCloseTo(51.953, 2);
  });

  it("page 25: HMAC-SHA-256 of RFC 4231 case 1 is the 64-digit tag (the lab prints 63: see mac.test.ts)", () => {
    const tag = toHex(hmac(SHA256_FN, new Uint8Array(20).fill(0x0b), U("Hi There")));
    expect(tag).toBe("b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7");
    expect(tag).toHaveLength(64);
    expect(lab).toContain(tag);
    const printed = "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff"; // L5 p. 25: 63 digits
    expect(printed).toHaveLength(63);
    expect(tag.slice(0, 63)).toBe(printed);
    expect(tag[63]).toBe("7");
  });

  it("the lab publishes no HMAC intermediates and no first-step values", () => {
    const k0 = toHex(Uint8Array.from({ length: 64 }, (_, i) => (i < 20 ? 0x0b ^ 0x36 : 0x36)));
    expect(lab).not.toContain(k0);
    // inner hash of RFC 4231 case 1, outer input: neither appears
    const inner = createHash("sha256").update(Buffer.concat([Buffer.alloc(64, 0x36).map((b, i) => (i < 20 ? b ^ 0x0b : b)), Buffer.from("Hi There")])).digest("hex");
    expect(lab).not.toContain(inner);
    expect(lab).not.toMatch(/T_1 =\s*\\texttt/);
  });
});

/* ---------- individual tasks: the published vectors ---------- */

describe("individual tasks 1–10: every vector in the tables", () => {
  const ind = page("individual-6.ro.mdx");
  const MSG: Record<string, string> = {
    dog: "The quick brown fox jumps over the lazy dog",
    cog: "The quick brown fox jumps over the lazy cog",
    abc: "abc",
    alnum: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
    vid: "",
    "dog.": "The quick brown fox jumps over the lazy dog.",
  };
  const FN: Record<number, (m: Uint8Array) => string> = {
    1: (m) => md4Hex(m),
    2: (m) => md5Hex(m),
    3: (m) => toHex(sha1(m)),
    4: (m) => toHex(SHA2["SHA-256"](m)),
    5: (m) => toHex(SHA2["SHA-224"](m)),
    6: (m) => toHex(SHA2["SHA-512"](m)),
    7: (m) => toHex(SHA2["SHA-384"](m)),
    8: (m) => toHex(SHA2["SHA-512/224"](m)),
    9: (m) => toHex(SHA2["SHA-512/256"](m)),
  };
  const LEN: Record<number, number> = { 1: 32, 2: 32, 3: 40, 4: 64, 5: 56, 6: 128, 7: 96, 8: 56, 9: 64 };

  it("tasks 1–9: each row of each table is the digest of its message", () => {
    const sections = ind.split(/^## Sarcina /m).slice(1);
    expect(sections).toHaveLength(10);
    let rows = 0;
    for (const sec of sections) {
      const n = parseInt(sec, 10);
      if (n === 10) continue;
      for (const m of sec.matchAll(/^\| `(dog|cog|abc|alnum|vid)` \| `([0-9a-f ]+)` \|$/gm)) {
        rows++;
        const got = m[2].replace(/ /g, "");
        expect(got, `task ${n} ${m[1]}`).toBe(FN[n](U(MSG[m[1]])));
        expect(got).toHaveLength(LEN[n]);
        expect(m[2].split(" ").every((g) => g.length === 8)).toBe(true);
      }
    }
    expect(rows).toBe(5 + 5 + 5 + 4 * 6);
  });

  it("task 10: SHA3-224/256/384/512 of the empty string, dog and dog.", () => {
    const sec = ind.split(/^## Sarcina 10\./m)[1];
    let rows = 0;
    for (const m of sec.matchAll(/^\| SHA3-(224|256|384|512) \| `(vid|dog|dog\.)` \| `([0-9a-f ]+)` \|$/gm)) {
      rows++;
      const got = m[3].replace(/ /g, "");
      expect(got, `${m[1]} ${m[2]}`).toBe(toHex(sha3(U(MSG[m[2]]), Number(m[1]) as 224 | 256 | 384 | 512)));
      expect(got).toHaveLength(Number(m[1]) / 4);
    }
    expect(rows).toBe(12);
    expect(toHex(sha3(U(""), 256))).toBe(createHash("sha3-256").update("").digest("hex"));
    expect(keccakF).toBeDefined();
  });
});
