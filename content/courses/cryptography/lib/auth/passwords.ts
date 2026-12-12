/**
 * Passwords for module 7 (Protocoale de autentificare a utilizatorilor,
 * slides 10–21 and 34–36): password-space size with composition rules,
 * entropy, guessing, offline cost, the salted verifier and biometric error
 * rates.
 *
 * Counts are exact (BigInt); floating point is used only for logarithms and
 * for probabilities shown to the student.
 */
import { sha256Hex } from "../sha256";

/* ---------- Password space ---------- */

/** The character classes of the 95 printable ASCII characters (space counts as a symbol). */
export const CHAR_CLASSES = [
  { id: "lower", size: 26, label: "litere mici" },
  { id: "upper", size: 26, label: "litere mari" },
  { id: "digit", size: 10, label: "cifre" },
  { id: "symbol", size: 33, label: "simboluri" },
] as const;

/**
 * Number of strings of length n over the union of disjoint classes that contain
 * at least one symbol of every class (inclusion–exclusion):
 * N = Σ over subsets S of the classes of (−1)^|S| · (c − |S|)^n,
 * where |S| is the total size of the classes left out.
 */
export function spaceWithEveryClass(classSizes: readonly number[], n: number): bigint {
  assertLength(n);
  if (classSizes.length === 0) throw new RangeError("at least one class");
  classSizes.forEach((s) => assertPositive(s, "class size"));
  const c = classSizes.reduce((a, b) => a + b, 0);
  let total = 0n;
  for (let mask = 0; mask < 1 << classSizes.length; mask++) {
    let removed = 0;
    let parity = 0;
    classSizes.forEach((size, i) => {
      if (mask & (1 << i)) {
        removed += size;
        parity ^= 1;
      }
    });
    const term = BigInt(c - removed) ** BigInt(n);
    total += parity ? -term : term;
  }
  return total;
}

/** N = c^n: every string of length n over c symbols (slide 15). */
export function spaceSize(c: number, n: number): bigint {
  assertPositive(c, "c");
  assertLength(n);
  return BigInt(c) ** BigInt(n);
}

/** Every word of length n over `symbols` with at least one symbol from each group, in order. For tiny examples. */
export function listWords(groups: readonly string[], n: number): string[] {
  assertLength(n);
  const symbols = [...groups.join("")];
  if (symbols.length ** n > 10_000) throw new RangeError("too many words to list");
  let words = [""];
  for (let i = 0; i < n; i++) words = words.flatMap((w) => symbols.map((s) => w + s));
  return words.filter((w) => groups.every((g) => [...g].some((s) => w.includes(s))));
}

/* ---------- Entropy and guessing ---------- */

/** H = n · log₂ c bits, for n symbols chosen independently and uniformly (slide 15). */
export function entropyBits(c: number, n: number): number {
  assertPositive(c, "c");
  assertLength(n);
  return n * Math.log2(c);
}

/** H = log₂ N bits for a password chosen uniformly from N possible ones. */
export function entropyOfSpace(N: bigint): number {
  if (N < 1n) throw new RangeError("the space must be non-empty");
  const digits = N.toString();
  // log₂ of the leading digits plus the scale: stays precise beyond 2^53.
  const head = digits.slice(0, 15);
  return Math.log2(Number(head)) + (digits.length - head.length) * Math.log2(10);
}

/** Probability of hitting a uniformly chosen password with q distinct tries: min(q, N) / N. */
export function guessProbability(q: bigint, N: bigint): number {
  if (N < 1n || q < 0n) throw new RangeError("need N >= 1 and q >= 0");
  if (q >= N) return 1;
  return Number((q * 10n ** 15n) / N) / 1e15;
}

/** Smallest number of distinct tries with success probability at least num/den: ⌈N · num / den⌉. */
export function triesForProbability(N: bigint, num: bigint, den: bigint): bigint {
  if (N < 1n || den < 1n || num < 0n || num > den) throw new RangeError("need 0 <= num/den <= 1");
  return (N * num + den - 1n) / den;
}

/* ---------- Offline cost ---------- */

/**
 * Hash evaluations needed to run a whole dictionary of `words` candidates against
 * every account, when results are reused across accounts that share a salt.
 * Without salt all accounts share the "empty salt", so distinctSalts = 1.
 */
export function offlineHashes(words: number, distinctSalts: number): number {
  if (!Number.isInteger(words) || words < 0) throw new RangeError("words must be a non-negative integer");
  assertPositive(distinctSalts, "distinctSalts");
  return words * distinctSalts;
}

/* ---------- The salted verifier ---------- */

export type PasswordRecord = { id: string; salt: string; verifier: string };

/**
 * s = h(p ‖ r), stored next to r (slides 19–20). An empty salt gives the plain
 * verifier h(p) of slide 17. SHA-256 keeps the example readable: a real system
 * uses Argon2id, scrypt or PBKDF2.
 */
export function verifier(password: string, salt = ""): string {
  return sha256Hex(password + salt);
}

export function enrol(id: string, password: string, salt = ""): PasswordRecord {
  return { id, salt, verifier: verifier(password, salt) };
}

/** h(p′ ‖ r) =? s. */
export function checkPassword(record: PasswordRecord, candidate: string): boolean {
  return verifier(candidate, record.salt) === record.verifier;
}

/**
 * Offline dictionary attack on a stolen table: every candidate is hashed once per
 * distinct salt and compared with the verifiers that use that salt.
 */
export function dictionaryAttack(records: readonly PasswordRecord[], words: readonly string[]) {
  const salts = [...new Set(records.map((r) => r.salt))];
  const found: Record<string, string> = {};
  let hashes = 0;
  for (const word of words) {
    for (const salt of salts) {
      const digest = verifier(word, salt);
      hashes++;
      for (const r of records) if (r.salt === salt && r.verifier === digest) found[r.id] = word;
    }
  }
  return { found, hashes, salts: salts.length };
}

/* The lesson's three accounts. Salts are short only to stay readable. */
export const DEMO_ACCOUNTS = [
  { id: "ana", password: "soare", salt: "q7f2" },
  { id: "ion", password: "soare", salt: "m4k9" },
  { id: "maria", password: "munte", salt: "x2d8" },
] as const;

export const DEMO_DICTIONARY = ["parola", "123456", "munte", "soare", "qwerty"] as const;

export const demoRecords = (salted: boolean): PasswordRecord[] => DEMO_ACCOUNTS.map((a) => enrol(a.id, a.password, salted ? a.salt : ""));

/* ---------- Biometric error rates ---------- */

/** Similarity scores (0–100) of ten genuine and ten impostor attempts: made-up numbers for the worked example. */
export const DEMO_GENUINE = [91, 88, 84, 82, 79, 76, 72, 68, 63, 55] as const;
export const DEMO_IMPOSTOR = [71, 64, 58, 52, 47, 41, 36, 30, 24, 18] as const;

/**
 * An attempt is accepted when its score is at least the threshold.
 * FAR = accepted impostors / impostors; FRR = rejected genuine users / genuine (slide 34).
 */
export function errorRates(genuine: readonly number[], impostor: readonly number[], threshold: number) {
  if (genuine.length === 0 || impostor.length === 0) throw new RangeError("need both kinds of attempts");
  const falseAccepts = impostor.filter((s) => s >= threshold).length;
  const falseRejects = genuine.filter((s) => s < threshold).length;
  return { falseAccepts, falseRejects, far: falseAccepts / impostor.length, frr: falseRejects / genuine.length };
}

function assertPositive(x: number, name: string) {
  if (!Number.isInteger(x) || x < 1) throw new RangeError(`${name} must be a positive integer`);
}
function assertLength(n: number) {
  if (!Number.isInteger(n) || n < 0) throw new RangeError("length must be a non-negative integer");
}
