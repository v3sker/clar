import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { aesCipher } from "../block/modes";
import { cbcMac, cbcMacForgery, cmac, cmacSubkeys, cmacSubkeysRotated, cmacTrace, hmac, hmacTrace, naiveMac, sha256Extend, sha256Glue, SHA256_FN, SHA3_256_FN, bitsToBytes, bytesToBits } from "./mac";
import { bitsToHex as upperHex, hexToBits } from "../block/bits";
const bitsToHex = (b: string) => upperHex(b).toLowerCase();
import { sha256 } from "../sha256";
import { fromHex, toHex, utf8 } from "./words";

const same = (n: number, byte: number) => new Uint8Array(n).fill(byte);

describe("HMAC-SHA-256", () => {
  it("RFC 4231 test case 1 (key 0b×20, 'Hi There'): the full 64-digit tag", () => {
    const tag = toHex(hmac(SHA256_FN, same(20, 0x0b), utf8("Hi There")));
    expect(tag).toBe("b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7");
    expect(tag.length).toBe(64);
  });
  it("slide-erratum (L5 p. 25): the printed tag has 63 digits; the last digit, 7, is missing", () => {
    const printed = "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff";
    const tag = toHex(hmac(SHA256_FN, same(20, 0x0b), utf8("Hi There")));
    expect(printed.length).toBe(63);
    expect(tag.startsWith(printed)).toBe(true);
    expect(tag.slice(-1)).toBe("7");
  });
  it("RFC 4231 case 2 (short key) and case 6 (key longer than B, hashed first)", () => {
    expect(toHex(hmac(SHA256_FN, utf8("Jefe"), utf8("what do ya want for nothing?")))).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    const t = hmacTrace(SHA256_FN, same(131, 0xaa), utf8("Test Using Larger Than Block-Size Key - Hash Key First"));
    expect(t.keyHashed).toBe(true);
    expect(toHex(t.tag)).toBe("60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54");
  });
  it("trace: K0 is B bytes, K0⊕ipad is 0x36-masked, outer = H(K0⊕opad ‖ inner)", () => {
    const t = hmacTrace(SHA256_FN, same(20, 0x0b), utf8("Hi There"));
    expect(t.K0.length).toBe(64);
    expect(toHex(t.K0)).toBe("0b".repeat(20) + "00".repeat(44));
    expect(toHex(t.K0xIpad)).toBe("3d".repeat(20) + "36".repeat(44));
    expect(toHex(t.K0xOpad)).toBe("57".repeat(20) + "5c".repeat(44));
    expect(t.inner.length).toBe(32);
  });
  it("a 100-byte key is hashed, then padded: K0 has B = 64 bytes (quiz hmac-k0-hashed-key)", () => {
    const t = hmacTrace(SHA256_FN, same(100, 7), utf8("x"));
    expect(t.keyHashed).toBe(true);
    expect(t.K0.length).toBe(64);
    expect(toHex(t.K0)).toBe(toHex(sha256(same(100, 7))) + "00".repeat(32));
  });
  it("matches node:crypto, also with SHA3-256 (B = 136) and truncation to t bytes", () => {
    const key = utf8("cheia mea secretă");
    const m = utf8("transfer 100 MDL");
    expect(toHex(hmac(SHA256_FN, key, m))).toBe(createHmac("sha256", key).update(m).digest("hex"));
    expect(toHex(hmac(SHA3_256_FN, key, m))).toBe(createHmac("sha3-256", key).update(m).digest("hex"));
    expect(toHex(hmac(SHA256_FN, key, m, 10))).toBe(createHmac("sha256", key).update(m).digest("hex").slice(0, 20));
  });
});

describe("length extension on h(K ‖ M)", () => {
  const K = utf8("secret-key-16byt");
  const M = utf8("amount=100&to=Bob");
  const ext = utf8("&amount=9999&to=Eva");
  it("the glue is the SHA-256 padding of K ‖ M", () => {
    const g = sha256Glue(K.length + M.length);
    expect((K.length + M.length + g.length) % 64).toBe(0);
    expect(g[0]).toBe(0x80);
  });
  it("forges the tag of K ‖ M ‖ glue ‖ ext knowing only the old tag and |K|", () => {
    const old = naiveMac(SHA256_FN, K, M);
    const f = sha256Extend(old, K.length + M.length, ext);
    const full = new Uint8Array([...M, ...f.suffix]);
    expect(toHex(f.tag)).toBe(toHex(naiveMac(SHA256_FN, K, full)));
    expect(toHex(sha256(new Uint8Array([...K, ...full])))).toBe(toHex(f.tag));
  });
  it("does not work against HMAC: the forged value is not the HMAC of the extended message", () => {
    const old = hmac(SHA256_FN, K, M);
    const f = sha256Extend(old, K.length + M.length, ext);
    const full = new Uint8Array([...M, ...f.suffix]);
    expect(toHex(f.tag)).not.toBe(toHex(hmac(SHA256_FN, K, full)));
  });
  it("the computed round constants agree with the library hash (an indirect check of K[t])", () => {
    const f = sha256Extend(sha256(utf8("a")), 1, new Uint8Array());
    expect(toHex(f.tag)).toBe(toHex(sha256(new Uint8Array([0x61, ...sha256Glue(1)]))));
  });
});

const KEY = "2b7e151628aed2a6abf7158809cf4f3c";
const aes = aesCipher(KEY);
const M64 = "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710";
const msg = (bytes: number) => hexToBits(M64.slice(0, 2 * bytes));

describe("AES-CMAC, RFC 4493", () => {
  it("subkeys: L, K1, K2", () => {
    const s = cmacSubkeys(aes);
    expect(bitsToHex(s.L)).toBe("7df76b0c1ab899b33e42f047b91b546f");
    expect(bitsToHex(s.K1)).toBe("fbeed618357133667c85e08f7236a8de");
    expect(bitsToHex(s.K2)).toBe("f7ddac306ae266ccf90bc11ee46d513b");
    expect([s.doubled1, s.doubled2]).toEqual([false, true]);
  });
  it("slide-erratum (MAC p. 49): rotating instead of shifting gives K2 = …513a, not …513b", () => {
    const rot = cmacSubkeysRotated(aes);
    const ok = cmacSubkeys(aes);
    expect(bitsToHex(rot.K1)).toBe(bitsToHex(ok.K1)); // top bit of L is 0: no difference yet
    expect(bitsToHex(rot.K2)).toBe("f7ddac306ae266ccf90bc11ee46d513a");
    expect(bitsToHex(rot.K2)).not.toBe(bitsToHex(ok.K2));
  });
  it("the four RFC 4493 messages (0, 16, 40, 64 bytes)", () => {
    expect(bitsToHex(cmac(aes, ""))).toBe("bb1d6929e95937287fa37d129b756746");
    expect(bitsToHex(cmac(aes, msg(16)))).toBe("070a16b46b4d4144f79bdd9dd04a287c");
    expect(bitsToHex(cmac(aes, msg(40)))).toBe("dfa66747de9ae63030ca32611497c827");
    expect(bitsToHex(cmac(aes, msg(64)))).toBe("51f0bebf7e3b9d92fc49741779363cfe");
  });
  it("last-block cases: 16 and 64 bytes use K1; 0 and 40 use K2 with 10…0 padding", () => {
    expect(cmacTrace(aes, msg(16)).lastCase).toBe("full");
    expect(cmacTrace(aes, msg(64)).lastCase).toBe("full");
    const t = cmacTrace(aes, msg(40));
    expect(t.lastCase).toBe("padded");
    expect(bitsToHex(t.lastPadded)).toBe("30c81c46a35ce411" + "8000000000000000");
    expect(t.lastPadded.slice(64)).toBe("1" + "0".repeat(63)); // quiz cmac-pad-zeros
    expect(cmacTrace(aes, "").blocks).toEqual([""]);
    expect(bitsToHex(cmacTrace(aes, "").lastPadded)).toBe("80000000000000000000000000000000");
  });
});

describe("CBC-MAC", () => {
  it("one block is just E_K(m); the tag of two blocks chains through E_K", () => {
    const m = msg(16);
    expect(cbcMac(aes, [m])).toBe(aes.encrypt(m));
    const m2 = hexToBits("ae2d8a571e03ac9c9eb76fac45af8e51");
    expect(cbcMac(aes, [m, m2])).toBe(aes.encrypt(aes.encrypt(m).split("").map((b, i) => (b === m2[i] ? "0" : "1")).join("")));
  });
  it("forgery: m ‖ (m ⊕ T) has the same tag T as m", () => {
    const m = msg(16);
    const f = cbcMacForgery(aes, m);
    expect(f.forgedTag).toBe(f.T);
    expect(f.forged.length).toBe(2);
    expect(f.second).not.toBe(m);
    expect(f.steps[1].input).toBe(m); // (m ⊕ T) ⊕ T = m: the second call of E_K repeats the first
  });
});

describe("byte helpers", () => {
  it("bytes ↔ bits", () => {
    expect(bitsToHex(bytesToBits(fromHex("a1b2")))).toBe("a1b2");
    expect(toHex(bitsToBytes("1010000110110010"))).toBe("a1b2");
    expect(createHash("sha256").update("").digest("hex")).toBe(toHex(sha256(new Uint8Array())));
  });
});
