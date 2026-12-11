import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { chi, idx, iota, keccakF, permutationCalls, pi, rho, RHO_OFFSETS, roundTrace, ROUND_CONSTANTS, sha3, sha3Pad, SHA3, spongeTrace, stateBytes, theta, xorInto, zeroState } from "./keccak";
import { toHex, utf8 } from "./words";

const names = { 224: "sha3-224", 256: "sha3-256", 384: "sha3-384", 512: "sha3-512" } as const;
const sizes = [224, 256, 384, 512] as const;

describe("round constants and offsets, computed from FIPS 202", () => {
  it("RC[0..3] and RC[23] match the FIPS 202 / Keccak reference values", () => {
    expect(ROUND_CONSTANTS[0]).toBe(0x0000000000000001n);
    expect(ROUND_CONSTANTS[1]).toBe(0x0000000000008082n);
    expect(ROUND_CONSTANTS[2]).toBe(0x800000000000808an);
    expect(ROUND_CONSTANTS[3]).toBe(0x8000000080008000n);
    expect(ROUND_CONSTANTS[23]).toBe(0x8000000080008008n);
  });
  it("rho offsets: (0,0) = 0, (1,0) = 1, (0,2) = 3, (2,1) = 6, and 24 distinct non-zero ones", () => {
    expect(RHO_OFFSETS[idx(0, 0)]).toBe(0);
    expect(RHO_OFFSETS[idx(1, 0)]).toBe(1);
    expect(RHO_OFFSETS[idx(0, 2)]).toBe(3);
    expect(RHO_OFFSETS[idx(2, 1)]).toBe(6);
    expect(new Set(RHO_OFFSETS.slice(1)).size).toBe(24);
  });
});

describe("the five steps", () => {
  it("pi is a permutation of lanes and chi, theta, rho keep the all-zero state fixed", () => {
    const z = zeroState();
    expect(theta(z)).toEqual(z);
    expect(rho(z)).toEqual(z);
    expect(pi(z)).toEqual(z);
    expect(chi(z)).toEqual(z);
    const A = z.map((_, i) => BigInt(i + 1));
    expect([...pi(A)].sort()).toEqual([...A].sort());
  });
  it("on the zero state a round gives only RC[i] in lane (0,0)", () => {
    const t = roundTrace(zeroState(), 0);
    expect(t.output[0]).toBe(1n);
    expect(t.output.slice(1).every((v) => v === 0n)).toBe(true);
  });
  it("roundTrace is the composition of the steps; 24 rounds is keccakF", () => {
    const A = xorInto(zeroState(), utf8("abc"));
    const t = roundTrace(A, 0);
    expect(t.output).toEqual(iota(chi(pi(rho(theta(A)))), 0));
    let s = A;
    for (let i = 0; i < 24; i++) s = roundTrace(s, i).output;
    expect(s).toEqual(keccakF(A));
  });
  it("Keccak-f[1600] on the zero state matches the reference (first lane F1258F7940E1DDE7)", () => {
    expect(keccakF(zeroState())[0]).toBe(0xf1258f7940e1dde7n);
  });
});

describe("SHA-3", () => {
  it("FIPS 202 examples: SHA3-256 and SHA3-512 of the empty message", () => {
    expect(toHex(sha3(new Uint8Array(), 256))).toBe("a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a");
    expect(toHex(sha3(new Uint8Array(), 512))).toBe(
      "a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a615b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26",
    );
  });
  it("agrees with node:crypto for all four sizes on lengths around every rate boundary", () => {
    for (const bits of sizes) {
      const r = SHA3[bits].r / 8;
      for (const n of [0, 1, 3, r - 2, r - 1, r, r + 1, 2 * r - 1, 2 * r, 2 * r + 5, 300]) {
        const m = Uint8Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255);
        expect(toHex(sha3(m, bits))).toBe(createHash(names[bits]).update(m).digest("hex"));
      }
    }
  });
  it("padding: 0x06 … 0x80, or 0x86 when one byte is left", () => {
    const p = sha3Pad(utf8("abc"), 136);
    expect(p.length).toBe(136);
    expect([p[3], p[135]]).toEqual([0x06, 0x80]);
    expect(sha3Pad(new Uint8Array(135), 136)[135]).toBe(0x86);
    expect(sha3Pad(new Uint8Array(136), 136).length).toBe(272);
  });
  it("parameters: r + c = 1600 and c = 2d", () => {
    for (const bits of sizes) {
      const p = SHA3[bits];
      expect(p.r + p.c).toBe(1600);
      expect(p.c).toBe(2 * p.d);
    }
  });
  it("trace: the digest is the first d/8 bytes of the last state; calls = ⌊n/r⌋ + 1", () => {
    const t = spongeTrace(new Uint8Array(200), 256);
    expect(t.absorb.length).toBe(permutationCalls(200, 256));
    expect(t.absorb.length).toBe(2);
    expect(t.digest).toEqual(stateBytes(t.absorb[1].permuted, 32));
    expect(permutationCalls(272, 256)).toBe(3); // quiz sha3-calls-272
    expect(SHA3[512].r / 8).toBe(72); // quiz sha3-512-rate
  });
});
