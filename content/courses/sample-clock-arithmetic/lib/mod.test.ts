import { describe, expect, it } from "vitest";
import { inverse, mod, orbit } from "./mod";

describe("what-is-mod", () => {
  it("clock table", () => {
    expect(mod(10 + 5, 12)).toBe(3);
    expect(mod(9 + 8, 12)).toBe(5);
    expect(mod(12 + 12, 12)).toBe(0); // the clock face labels 0 as 12
  });
  it("17 mod 5 = 2, 17 = 3·5 + 2", () => {
    expect(mod(17, 5)).toBe(2);
    expect(3 * 5 + 2).toBe(17);
  });
  it("quiz: congruent to 2 mod 5", () => {
    expect([7, 12, 15, -3].map((x) => mod(x, 5) === 2)).toEqual([true, true, false, true]);
  });
});

describe("modular-addition", () => {
  it("Wednesday + 10 days = Saturday", () => {
    const days = ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"];
    expect(mod(10, 7)).toBe(3);
    expect(days[mod(days.indexOf("miercuri") + 10, 7)]).toBe("sâmbătă");
  });
  it("(23 + 15) mod 7 by reducing first", () => {
    expect(mod(23, 7)).toBe(2);
    expect(mod(15, 7)).toBe(1);
    expect(mod(2 + 1, 7)).toBe(3);
    expect(mod(38, 7)).toBe(3);
    expect(5 * 7 + 3).toBe(38);
  });
  it("negative hours, and JS % keeps the sign", () => {
    expect(mod(1 - 3, 12)).toBe(10);
    expect(-2 % 12).toBe(-2);
  });
});

describe("modular-multiplication", () => {
  it("steps of 3 on 7 positions visit every position", () => {
    expect(orbit(3, 7)).toEqual([0, 3, 6, 2, 5, 1, 4]);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((k) => mod(3 * k, 7))).toEqual([0, 3, 6, 2, 5, 1, 4, 0]);
  });
  it("steps of 2 on 6 positions visit half", () => {
    expect(orbit(2, 6)).toEqual([0, 2, 4]);
  });
  it("inverses", () => {
    expect(mod(3 * 5, 7)).toBe(1);
    expect(inverse(3, 7)).toBe(5);
    expect(inverse(2, 6)).toBeNull();
    expect([4, 6, 7, 8].map((n) => inverse(2, n) !== null)).toEqual([false, false, true, false]);
  });
});

describe("problems", () => {
  it("100 mod 7 = 2", () => {
    expect(mod(100, 7)).toBe(2);
    expect(14 * 7 + 2).toBe(100);
  });
  it("inverse of 4 mod 9 = 7", () => {
    expect(inverse(4, 9)).toBe(7);
    expect(4 * 7).toBe(3 * 9 + 1);
  });
});
