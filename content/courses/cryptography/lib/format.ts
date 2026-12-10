/**
 * Romanian number and duration formatting for instruments (PEDAGOGY §5:
 * decimal comma, space-separated thousands).
 */

/** 65537 → "65 537"; 1234.5 → "1 234,5". Non-breaking thin grouping is a plain space here. */
export function formatNumberRo(x: number, maxFractionDigits = 2): string {
  const neg = x < 0;
  const fixed = Math.abs(x).toFixed(maxFractionDigits);
  let [int, frac = ""] = fixed.split(".");
  frac = frac.replace(/0+$/, "");
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (neg ? "−" : "") + int + (frac ? "," + frac : "");
}

/** Exact integer with space separators: 4950n → "4 950". */
export function formatBigIntRo(n: bigint): string {
  const s = n.toString();
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** A large positive value as mantissa · 10^exp with 3 significant digits: 2.088e11 → { mantissa: "2,09", exp: 11 }. */
export function scientificRo(x: number | bigint): { mantissa: string; exp: number } {
  let mant: number;
  let exp: number;
  if (typeof x === "bigint") {
    const s = x.toString();
    exp = s.length - 1;
    mant = Number(s.slice(0, 15)) / 10 ** Math.min(14, s.length - 1);
  } else {
    if (!(x > 0)) return { mantissa: formatNumberRo(x), exp: 0 };
    exp = Math.floor(Math.log10(x));
    mant = x / 10 ** exp;
  }
  // Rounding may carry 9,995 → 10,0.
  let rounded = Math.round(mant * 100) / 100;
  if (rounded >= 10) { rounded = rounded / 10; exp += 1; }
  return { mantissa: formatNumberRo(rounded, 2), exp };
}

export const SECONDS = { minute: 60, hour: 3600, day: 86_400, year: 365 * 86_400 } as const;

/**
 * A duration in the largest sensible unit, in Romanian.
 * A year is 365 days. Above 10^6 years the value is given in scientific form.
 */
export function formatDurationRo(seconds: number): string {
  if (!Number.isFinite(seconds)) return "practic infinit";
  if (seconds < 1) return "sub o secundă";
  const unit = (v: number, one: string, many: string) => {
    const r = Math.round(v * 10) / 10;
    return r === 1 ? `1 ${one}` : `${formatNumberRo(r, 1)} ${many}`;
  };
  if (seconds < SECONDS.minute) return unit(seconds, "secundă", "secunde");
  if (seconds < SECONDS.hour) return unit(seconds / SECONDS.minute, "minut", "minute");
  if (seconds < SECONDS.day) return unit(seconds / SECONDS.hour, "oră", "ore");
  if (seconds < SECONDS.year) return unit(seconds / SECONDS.day, "zi", "zile");
  const years = seconds / SECONDS.year;
  if (years < 1e6) return unit(years, "an", "ani");
  const { mantissa, exp } = scientificRo(years);
  return `${mantissa} · 10^${exp} ani`;
}
