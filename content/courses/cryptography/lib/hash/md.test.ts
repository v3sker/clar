import { describe, expect, it } from "vitest";
import { blockReturningToIv, onePad, zeroPad, hex16, ivCollision, lengthExtend, padTrace, TOY_IV, toyChain, toyF, toyHash, toyPad } from "./md";
import { MD_PAD, SHA_PAD_1024, SHA_PAD_512, toHex, utf8 } from "./words";

describe("padTrace", () => {
  it("abc for SHA-256: 3 bytes, 0x80, 52 zero bytes, 8 length bytes = 64 (slide 34)", () => {
    const t = padTrace(3, SHA_PAD_512);
    expect(t.k).toBe(423);
    expect(t.zeroBytes).toBe(52);
    expect(t.blocks).toBe(1);
    expect(t.lengthHex).toBe("0000000000000018");
    expect(t.roles.filter((r) => r === "zero").length).toBe(52);
  });

  it("MD4's 63-byte example: two blocks, length field F8 01 00 … (slide 52)", () => {
    const t = padTrace(63, MD_PAD);
    expect(t.k).toBe(455);
    expect(t.blocks).toBe(2);
    expect(t.lengthHex).toBe("f801000000000000");
  });

  it("the roles agree with mdPad byte by byte, for all three paddings", () => {
    for (const spec of [MD_PAD, SHA_PAD_512, SHA_PAD_1024]) {
      for (const n of [0, 1, 3, 55, 56, 63, 64, 111, 112, 119, 120, 127, 128, 200]) {
        const t = padTrace(n, spec);
        const p = t.padded(new Uint8Array(n).fill(0x61));
        expect(p.length).toBe(t.totalBytes);
        t.roles.forEach((r, i) => {
          if (r === "message") expect(p[i]).toBe(0x61);
          if (r === "one") expect(p[i]).toBe(0x80);
          if (r === "zero") expect(p[i]).toBe(0);
        });
        expect(toHex(p.slice(p.length - spec.lengthBytes))).toBe(t.lengthHex);
      }
    }
  });

  it("a 56-byte message does not fit in one MD5 block: the length goes to a second block", () => {
    expect(padTrace(55, MD_PAD).blocks).toBe(1);
    expect(padTrace(56, MD_PAD).blocks).toBe(2);
  });
});

describe("toy Merkle–Damgård hash", () => {
  it("pads to whole 4-byte blocks with 0x80, zeros and a 2-byte bit length", () => {
    expect(toHex(toyPad(utf8("ab")))).toBe("6162800000000010");
  });

  it("pads 'abc' to two blocks: 61 62 63 80 | 00 00 00 18", () => {
    expect(toHex(toyPad(utf8("abc")))).toBe("6162638000000018");
  });

  it("chains H_i = f(H_{i−1}, M_i) from the IV", () => {
    const padded = toyPad(utf8("abc"));
    const { steps, state } = toyChain(padded);
    expect(steps).toHaveLength(2);
    expect(steps[0].prev).toBe(hex16(TOY_IV));
    expect(steps[1].prev).toBe(steps[0].out);
    expect(state).toBe(toyF(toyF(TOY_IV, padded.slice(0, 4)), padded.slice(4, 8)));
    expect(toyHash(utf8("abc"))).toBe(state);
    expect(steps.map((x) => x.out)).toEqual(["a836", "c187"]); // the values quoted in the lesson
  });

  it("finds a block that returns the state to the IV, so the raw chains of P‖X and X collide (ru p. 24)", () => {
    const x = utf8("hash");
    const c = ivCollision(x);
    expect(toyF(TOY_IV, c.p)).toBe(TOY_IV);
    expect(c.longer).not.toEqual(x);
    expect(c.rawLonger).toBe(c.rawShort);
  });

  it("the length block removes that collision", () => {
    const c = ivCollision(utf8("hash"));
    expect(c.strongLonger).not.toBe(c.strongShort);
  });

  it("every first word has such a block", () => {
    for (const w0 of [0, 1, 0xffff, 0x1234]) expect(toyF(TOY_IV, blockReturningToIv(w0))).toBe(TOY_IV);
  });
});

describe("length extension of h(K ‖ M)", () => {
  const key = utf8("sEcR3t");
  const cat = (...p: Uint8Array[]) => Uint8Array.of(...p.flatMap((a) => [...a]));

  it("forges a valid tag for M ‖ padding ‖ X without knowing K", () => {
    const m = utf8("pay=10");
    const x = utf8("&to=Eva");
    const tag = toyHash(cat(key, m));
    const f = lengthExtend(tag, key.length, m, x);
    expect(f.message.length).toBeGreaterThan(m.length + x.length);
    expect(toyHash(cat(key, f.message))).toBe(f.tag);
  });

  it("works for several key lengths", () => {
    for (const kl of [1, 2, 3, 5, 8]) {
      const k = new Uint8Array(kl).fill(0x55);
      const m = utf8("m");
      const f = lengthExtend(toyHash(cat(k, m)), kl, m, utf8("x"));
      expect(toyHash(cat(k, f.message))).toBe(f.tag);
    }
  });

  it("the glue is exactly the padding of K ‖ M", () => {
    const m = utf8("pay=10");
    const f = lengthExtend(toyHash(cat(key, m)), key.length, m, utf8("z"));
    expect(toHex(f.glue)).toBe(toHex(toyPad(cat(key, m)).slice(key.length + m.length)));
  });
});

describe("padding on short bit strings", () => {
  it("zeros only is ambiguous: 101 and 1010 and 10100 give the same string", () => {
    expect(["101", "1010", "10100"].map((m) => zeroPad(m))).toEqual(["10100000", "10100000", "10100000"]);
  });
  it("a 1 bit first keeps them apart", () => {
    expect(["101", "1010", "10100"].map((m) => onePad(m))).toEqual(["10110000", "10101000", "10100100"]);
    expect(new Set(["", "0", "00", "000"].map((m) => onePad(m))).size).toBe(4);
  });
  it("a full block still gets a whole extra block", () => {
    expect(onePad("10101010")).toBe("1010101010000000");
  });
});
