/**
 * Module 7 assessment (problems, quiz, exercises): every value of the
 * professor's solved problems 1–11 ("Rezolvare completă" only) as shown on the
 * problems page, a replay of every interleaving of problems 4–11 and of the
 * professor's corrections in the symbolic model, and every answer key of the
 * M7d questions of m7-quiz and of m7-exercises, with the wrong answers their
 * explanations name. The unsolved V1–V4 get no answer keys.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { chain, init, verify, type VerifierState } from "./lamport";
import { checkPassword, enrol, entropyBits, entropyOfSpace, guessProbability, offlineHashes, spaceSize, spaceWithEveryClass, triesForProbability, verifier } from "./passwords";
import { PROBLEM_PROTOCOLS, PROBLEM_SCENARIOS, byte, compensating, lamportTrace, type ProblemScenarioName } from "./problems";
import {
  aenc,
  attackerKnowledge,
  derivable,
  id,
  nonce,
  pattern,
  proto,
  replay,
  sameTerm,
  senc,
  tag,
  xor,
  type Pattern,
  type Protocol,
  type Scenario,
  type Term,
} from "./protocols";

type Q = { id: string; type: string; q: string; answer: unknown; options?: string[]; explain?: string; tags?: string[]; format?: string };
const dir = (f: string) => fileURLToPath(new URL(`../../modules/07-user-authentication/${f}`, import.meta.url));
const load = (file: string) => parse(readFileSync(dir(file), "utf8")) as { id: string; draft?: boolean; questions: Q[] };
const quiz = load("quiz.ro.yaml");
const exercises = load("exercises.ro.yaml");
const all = [...quiz.questions, ...exercises.questions];
const page = readFileSync(dir("problems.ro.mdx"), "utf8");

const asked = new Set<string>();
function key(qid: string): Q {
  const x = all.find((y) => y.id === qid);
  if (!x) throw new Error(`no question ${qid}`);
  asked.add(qid);
  return x;
}
const num = (qid: string) => key(qid).answer as number;
const chosen = (qid: string) => {
  const x = key(qid);
  return x.options![x.answer as number];
};
const optionsOf = (qid: string) => key(qid).options!;

/* ---------- model helpers ---------- */

const run = (name: ProblemScenarioName) => replay(PROBLEM_SCENARIOS[name]);
const accepted = (name: ProblemScenarioName) => run(name).accepted.map((a) => `${a.s}:${a.name}→${a.peer}`);
const failed = (name: ProblemScenarioName) => run(name).messages.flatMap((m) => m.checks.filter((c) => !c.ok).map((c) => c.text));
const label = (name: ProblemScenarioName) => run(name).messages.map((m) => `${m.s}.${m.step}`);
const terms = (name: ProblemScenarioName) => PROBLEM_SCENARIOS[name].messages.map((m) => m.term);
/** Index of the message `${s}.${step}` in the scenario. */
const at = (name: ProblemScenarioName, l: string) => label(name).indexOf(l);
/** Was this message an exact copy of one C had already seen? */
const copied = (name: ProblemScenarioName, l: string) => {
  const i = at(name, l);
  return terms(name).slice(0, i).some((t) => sameTerm(t, terms(name)[i]));
};

/** LaTeX of an option → the model's text: "\mathrm{ID}_A" → "ID_A", "r_B^{(I)}" → "r_B^(I)", no spaces. */
const norm = (s: string) =>
  s
    .replace(/\$/g, "")
    .replace(/\\mathrm\{ID\}/g, "ID")
    .replace(/\^\{\(([IV]+)\)\}/g, "^($1)")
    .replace(/'/g, "′")
    .replace(/\s+/g, "");

/** An order question's answer, as "from→to|session.step|text" rows, compared with the model's messages. */
function orderRows(qid: string) {
  const x = key(qid);
  return (x.answer as number[]).map((i) => {
    const m = x.options![i].match(/^(.+?) → (.+?), (?:sesiunea )?(II|I)(?:\.(\d))?: (.+)$/);
    if (!m) throw new Error(`cannot read option ${x.options![i]}`);
    return { fromTo: `${m[1]}→${m[2]}`, s: m[3], step: m[4] ? Number(m[4]) : undefined, text: norm(m[5]) };
  });
}
function expectOrder(qid: string, name: ProblemScenarioName, from: number) {
  const msgs = run(name).messages.slice(from);
  const rows = orderRows(qid);
  expect(rows.map((r) => r.fromTo)).toEqual(msgs.map((m) => `${m.from}→${m.to}`));
  expect(rows.map((r) => r.s)).toEqual(msgs.map((m) => m.s));
  expect(rows.map((r) => r.text)).toEqual(msgs.map((m) => m.text.replace(/\s+/g, "")));
  for (const [i, r] of rows.entries()) if (r.step !== undefined) expect(r.step).toBe(msgs[i].step);
}

/** An honest run of any protocol between A and B: every pattern instantiated with fresh values. */
function honest(p: Protocol): Scenario {
  const names = { A: "A", B: "B" } as const;
  const make = (pat: Pattern): Term => {
    switch (pat.p) {
      case "nonce":
        return nonce(pat.v);
      case "id":
        return id(names[pat.role]);
      case "tuple":
        return { t: "tuple", items: pat.items.map(make) };
      case "senc":
        return senc("A", "B", make(pat.body));
      case "mac":
        return { t: "mac", key: "A|B", body: make(pat.body) };
      case "aenc":
        return aenc(names[pat.role], make(pat.body));
      case "tag":
        return tag(pat.name);
      case "xor":
        return xor(nonce(pat.v), tag(pat.mask));
      default:
        throw new Error(`no ${pat.p} in the problem protocols`);
    }
  };
  return {
    protocol: p,
    title: "",
    sessions: [{ id: "I", A: { name: "A", peer: "B" }, B: { name: "B" } }],
    messages: p.messages.map((m, i) => ({ s: "I", step: i + 1, term: make(m.body) })),
  };
}

/* ---------- quiz split ---------- */

describe("quiz split", () => {
  it("the quiz is published with exactly 25 questions, the exercises with at most 25, ids unique, every question explained", () => {
    expect([quiz.id, quiz.draft, quiz.questions.length]).toEqual(["m7-quiz", undefined, 25]);
    expect([exercises.id, exercises.draft]).toEqual(["m7-exercises", undefined]);
    expect(exercises.questions.length).toBeLessThanOrEqual(25);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const x of all) expect(x.explain, x.id).toBeTruthy();
  });

  it("exercises come right after problems in module.yaml", () => {
    const mod = parse(readFileSync(dir("module.yaml"), "utf8")) as { items: string[] };
    expect(mod.items.slice(-3)).toEqual(["quiz", "problems", "exercises"]);
  });

  const TYPES: Record<string, string[]> = {
    "1 password spaces": ["entropy-7-of-20", "pw-space-18-5", "pw-online-limit", "pw-entropy-18-5", "pw-half-tries-18-5", "pw-prob-1000", "pw-seven-digits-half"],
    "2 salt and offline cost": ["salted-dictionary-cost", "salt-cost-four-salts", "salted-equal-digests", "salt-cleartext"],
    "3 Lamport state": ["lamport-hash-count", "lamport-accept", "lamport-trace-9", "lamport-trace-9-next"],
    "4 role switching": ["role-switch-mac-order", "role-switch-peer-id"],
    "5 common identifiers": ["common-id-order", "sender-id-fix", "reflection-order"],
    "6 encrypted challenges": ["oracle-when-learns", "oracle-challenge-id"],
    "7 nonce transformations": ["xor-compensating-07", "rotation-compensating", "xor-why"],
    "8 identities at the ends": ["ends-order", "ends-fix", "lowe-order"],
    "9 identity in clear": ["clear-id-what-changes", "clear-claimant-id"],
    "10 separately encrypted fields": ["separate-fields-which", "separate-fields-count"],
    "11 late confirmation": ["late-confirm-built", "late-confirm-earliest"],
  };

  it("every problem type has at least two exam questions across the two files", () => {
    for (const [type, ids] of Object.entries(TYPES)) {
      for (const qid of ids) expect(all.find((x) => x.id === qid)?.tags, `${type}: ${qid}`).toContain("exam");
      expect(ids.length, type).toBeGreaterThanOrEqual(2);
    }
  });

  it("every exam question belongs to a problem type; the M7d quiz section has 13 questions", () => {
    const typed = new Set(Object.values(TYPES).flat());
    for (const x of all.filter((y) => y.tags?.includes("exam"))) expect(typed.has(x.id), x.id).toBe(true);
    const raw = readFileSync(dir("quiz.ro.yaml"), "utf8");
    const m7d = raw.split("# --- M7d")[1];
    expect(m7d.match(/^ {2}- id: /gm)).toHaveLength(13);
  });

  it("hex answers state their length and set the format", () => {
    for (const x of all.filter((y) => y.format === "hex")) {
      expect(x.q, x.id).toMatch(/2 cifre hex/);
      expect(String(x.answer)).toMatch(/^[0-9A-F]{2}$/);
    }
  });
});

/* ---------- problems 1–3 as shown on the page ---------- */

describe("problem 1: password spaces", () => {
  const NI = spaceSize(10, 5) - 1n;
  const NII = spaceWithEveryClass([16, 10], 4);

  it("N_I = 10^5 − 1 = 99 999, N_II = 26^4 − 16^4 − 10^4 = 381 440", () => {
    expect(NI).toBe(99_999n);
    expect(spaceSize(26, 4) - spaceSize(16, 4) - spaceSize(10, 4)).toBe(381_440n);
    expect(NII).toBe(381_440n);
    expect([456_976n, 65_536n, 10_000n]).toEqual([spaceSize(26, 4), spaceSize(16, 4), spaceSize(10, 4)]);
    for (const s of ["99\\,999", "381\\,440", "456\\,976 - 65\\,536 - 10\\,000"]) expect(page).toContain(s);
  });

  it("entropies 16,61 and 18,54 bits", () => {
    expect(entropyOfSpace(NI).toFixed(2)).toBe("16.61");
    expect(entropyOfSpace(NII).toFixed(2)).toBe("18.54");
    expect(page).toContain("16{,}61");
    expect(page).toContain("18{,}54");
  });

  it("500 tries: 0,5000 % and 0,1311 %; 50 % needs 50 000 and 190 720; 5 tries: 0,001311 %", () => {
    expect((guessProbability(500n, NI) * 100).toFixed(4)).toBe("0.5000");
    expect((guessProbability(500n, NII) * 100).toFixed(4)).toBe("0.1311");
    expect(triesForProbability(NI, 1n, 2n)).toBe(50_000n);
    expect(triesForProbability(NII, 1n, 2n)).toBe(190_720n);
    expect(((5 / Number(NII)) * 100).toPrecision(4)).toBe("0.001311");
    for (const s of ["0{,}5000", "0{,}1311", "50 000", "190 720", "0{,}001311"]) expect(page).toContain(s);
  });
});

describe("problem 2: salted verifier and offline cost", () => {
  const [p, q, u, v] = ["mere-coapte", "nuci-verzi", "u-salt", "v-salt"];

  it("records with and without salt; B with q is rejected, C with q accepted", () => {
    const plain = { A: enrol("A", p), B: enrol("B", p), C: enrol("C", q) };
    const salted = { A: enrol("A", p, u), B: enrol("B", p, v), C: enrol("C", q, u) };
    expect(plain.A.verifier).toBe(plain.B.verifier); // D0 = D0
    expect(salted.A.verifier).not.toBe(salted.B.verifier); // D2 ≠ D3
    expect(salted.C.verifier).toBe(verifier(q, u)); // D4
    expect(checkPassword(salted.B, q)).toBe(false); // h(q‖v) = D5 ≠ D3
    expect(verifier(q, v)).not.toBe(salted.B.verifier);
    expect(checkPassword(salted.C, q)).toBe(true);
    // the six named values are distinct
    expect(new Set([verifier(p), verifier(q), verifier(p, u), verifier(p, v), verifier(q, u), verifier(q, v)]).size).toBe(6);
  });

  it("a whole dictionary costs N, 2N and 3N evaluations", () => {
    const N = 1000;
    expect([offlineHashes(N, 1), offlineHashes(N, 2), offlineHashes(N, 3)]).toEqual([N, 2 * N, 3 * N]);
    for (const s of ["\\mathbf{N}", "\\mathbf{2N}", "\\mathbf{3N}"]) expect(page).toContain(s);
  });
});

describe("problem 3: the Lamport state", () => {
  // w_1 … w_6 = 11, 24, 38, 4B, 5D, 6F
  const W = ["", "11", "24", "38", "4B", "5D", "6F"];
  const msgs: [number, number][] = [[1, 5], [2, 5], [3, 3], [2, 4], [3, 3]];

  it("initial state (1, 5, w6 = 6F); the first password is w5 = 5D", () => {
    expect(W[6]).toBe("6F");
    expect(W.indexOf("5D")).toBe(5);
    expect(page).toContain("(\\mathrm{ID}_A, 1, 5, \\texttt{6F})");
  });

  it("the five decisions and states of the table", () => {
    const trace = lamportTrace({ i: 1, n: 5, H: 6 }, msgs);
    expect(trace.map((t) => [t.accepted, t.reason, `(${t.state.i}, ${t.state.n}, w_${t.state.H})`])).toEqual([
      [true, "ok", "(2, 4, w_5)"],
      [false, "wrong-hash", "(2, 4, w_5)"],
      [false, "wrong-session", "(2, 4, w_5)"],
      [true, "ok", "(3, 3, w_4)"],
      [true, "ok", "(4, 2, w_3)"],
    ]);
    for (const row of ["| $(1, \\texttt{5D})$ | acceptă | $h(w_5) = w_6$ | $(2, 4, w_5)$ |", "| $(2, \\texttt{5D})$ | respinge | $h(w_5) = w_6 \\ne w_5$ | $(2, 4, w_5)$ |", "| $(3, \\texttt{38})$ | respinge | $3 \\ne 2$ | $(2, 4, w_5)$ |", "| $(2, \\texttt{4B})$ | acceptă | $h(w_4) = w_5$ | $(3, 3, w_4)$ |", "| $(3, \\texttt{38})$ | acceptă | $h(w_3) = w_4$ | $(4, 2, w_3)$ |"])
      expect(page).toContain(row);
  });

  it("the same trace on a real SHA-256 chain (lib/auth/lamport.ts)", () => {
    const w = chain("parola-p3", "salt", 6);
    let s: VerifierState = init("A", "parola-p3", "salt", 6);
    expect([s.i, s.n]).toEqual([1, 5]);
    const out = msgs.map(([i, j]) => {
      const r = verify(s, { id: "A", i, pi: w[j] });
      s = r.state;
      return [r.accepted, s.i, s.n, w.findIndex((x) => x.every((b, k) => b === s.H[k]))];
    });
    expect(out).toEqual([
      [true, 2, 4, 5],
      [false, 2, 4, 5],
      [false, 2, 4, 5],
      [true, 3, 3, 4],
      [true, 4, 2, 3],
    ]);
  });

  it("two more authentications (w2, then w1), then (6, 0, w1) and the chain is exhausted", () => {
    const rest = lamportTrace({ i: 4, n: 2, H: 3 }, [[4, 2], [5, 1], [6, 0]]);
    expect(rest.map((t) => t.accepted)).toEqual([true, true, false]);
    expect(rest[1].state).toEqual({ i: 6, n: 0, H: 1 });
    expect(rest[2].reason).toBe("exhausted");
    expect(page).toContain("(6, 0, w_1)");
  });
});

/* ---------- problems 4–11: the interleavings and the corrections ---------- */

describe("every scenario of the problems page and the exam variants is executable", () => {
  it.each(Object.keys(PROBLEM_SCENARIOS) as ProblemScenarioName[])("%s", (name) => {
    expect(run(name).messages.filter((m) => !m.possible).map((m) => `${m.s}.${m.step}: ${m.why}`)).toEqual([]);
  });

  it("every scenario the page draws exists", () => {
    const drawn = [...page.matchAll(/<Auth(?:Sequence|Steps) scenario="([^"]+)"/g)].map((m) => m[1]);
    expect(drawn).toHaveLength(16);
    for (const d of drawn) expect(PROBLEM_SCENARIOS).toHaveProperty(d);
  });
});

describe("every problem protocol authenticates in an honest run", () => {
  it.each(Object.entries(PROBLEM_PROTOCOLS))("%s", (_, p) => {
    const r = replay(honest(p));
    expect(r.messages.flatMap((m) => m.checks.filter((c) => !c.ok).map((c) => c.text))).toEqual([]);
    expect(r.accepted.map((a) => `${a.name}→${a.peer}`).sort()).toEqual(["A→B", "B→A"]);
  });
});

describe("problem 4: role switching", () => {
  it("the interleaving of the page: I.1, I.2, II.1, II.2, II.3, I.3, I.4, II.4; B accepts 'A' twice", () => {
    expect(label("p4-attack")).toEqual(["I.1", "I.2", "II.1", "II.2", "II.3", "I.3", "I.4", "II.4"]);
    expect(accepted("p4-attack")).toEqual(["I:B→A", "II:B→A"]);
  });
  it("C encrypts nothing: I.3 is II.3 and II.4 is I.4", () => {
    expect(copied("p4-attack", "I.3")).toBe(true);
    expect(copied("p4-attack", "II.4")).toBe(true);
    const sent = PROBLEM_SCENARIOS["p4-attack"].messages.filter((m) => ["I.1", "I.3", "II.2", "II.4"].includes(`${m.s}.${m.step}`));
    expect(sent.filter((m) => JSON.stringify(m.term).includes('"senc"')).every((m) => copied("p4-attack", `${m.s}.${m.step}`))).toBe(true);
  });
  it("identities in the order sender, receiver stop the copy in I.3", () => {
    expect(accepted("p4-fixed")).toEqual([]);
    expect(run("p4-fixed").messages[5].checks.filter((c) => !c.ok).map((c) => c.text)).toEqual(["așteaptă ID_A, primește ID_B", "așteaptă ID_B, primește ID_A"]);
  });
});

describe("problem 5: common identifiers", () => {
  it("I.3 is the encrypted part of II.2; B accepts without A; session II stays open", () => {
    expect(label("p5-attack")).toEqual(["I.1", "I.2", "II.1", "II.2", "I.3"]);
    expect(accepted("p5-attack")).toEqual(["I:B→A"]);
    const II2 = terms("p5-attack")[3] as { t: "tuple"; items: Term[] };
    expect(sameTerm(II2.items[1], terms("p5-attack")[4])).toBe(true);
    expect(run("p5-attack").messages[4].text).toBe("E_k(ID_A, ID_B, r_B^(I))");
  });
  it("(ID_B, ID_A, r_A) in message 2 stops it", () => {
    expect(accepted("p5-fixed")).toEqual([]);
    expect(failed("p5-fixed")).toEqual(["așteaptă ID_A, primește ID_B", "așteaptă ID_B, primește ID_A"]);
  });
});

describe("problem 6: encrypted challenges", () => {
  it("C learns r_ant after I.2 and r_B^(I) only after II.2; it never learns r_B^(II)", () => {
    const seen = terms("p6-attack");
    const knows = (k: number, x: string) => derivable(nonce(x), attackerKnowledge([senc("A", "B", nonce("r_ant")), ...seen.slice(0, k)]));
    expect([knows(1, "r_ant"), knows(2, "r_ant")]).toEqual([false, true]);
    expect([knows(3, "r_B^(I)"), knows(4, "r_B^(I)")]).toEqual([false, true]);
    expect(knows(5, "r_B^(II)")).toBe(false);
    expect(accepted("p6-attack")).toEqual(["I:B→A"]);
    expect(copied("p6-attack", "II.1")).toBe(false); // a part of I.2, not the whole message
  });
  it("protected tags ℓ_I ≠ ℓ_R: B rejects II.1 before revealing anything", () => {
    expect(accepted("p6-fixed")).toEqual([]);
    expect(failed("p6-fixed")).toEqual(["așteaptă eticheta ℓ_I, primește ℓ_R"]);
    expect(run("p6-fixed").messages).toHaveLength(3);
  });
});

describe("problem 7: nonce transformations", () => {
  it("r_C^(II) = r_B^(I) ⊕ d_2 ⊕ d_1 makes B decrypt r_B^(I) ⊕ d_2 in I.3", () => {
    const rB = nonce("r_B^(I)");
    const [d1, d2] = [tag("d_1"), tag("d_2")];
    const rC2 = xor(rB, d2, d1);
    expect(sameTerm(xor(rC2, d1), xor(rB, d2))).toBe(true);
    expect(sameTerm(terms("p7-attack")[2], { t: "tuple", items: [id("A"), rC2] })).toBe(true);
    expect(accepted("p7-attack")).toEqual(["I:B→A"]);
    expect(copied("p7-attack", "I.3")).toBe(false); // copied from inside II.2
    expect(run("p7-attack").messages.map((m) => m.text).slice(2)).toEqual(["ID_A, r_B^(I) ⊕ d_1 ⊕ d_2", "r_B^(II), E_k(r_B^(I) ⊕ d_2)", "E_k(r_B^(I) ⊕ d_2)"]);
  });
  it("with real bytes: for every r_B and masks d_1 ≠ d_2 the compensating challenge exists and is unique", () => {
    for (const [d1, d2] of [[0x0f, 0xf0], [0x01, 0x80], [0x33, 0x34]])
      for (let rB = 0; rB < 256; rB++) expect(compensating(byte.xor(d1), byte.xor(d2), rB)).toEqual([rB ^ d2 ^ d1]);
  });
  it("tags instead of masks: the label ℓ_R cannot become ℓ_I", () => {
    expect(accepted("p7-fixed")).toEqual([]);
    expect(failed("p7-fixed")).toEqual(["așteaptă eticheta ℓ_I, primește ℓ_R"]);
  });
});

describe("problems 8–11: Lowe-type interleavings (session I: A with C; session II: C(A) with B)", () => {
  const lowe = ["I.1", "II.1", "II.2", "I.2", "I.3", "II.3"];

  it("8: identities in messages 1 and 3 do not help; C learns r_B from I.3", () => {
    expect(label("p8-attack")).toEqual(lowe);
    expect(accepted("p8-attack")).toEqual(["I:A→C", "II:B→A"]);
    expect(copied("p8-attack", "I.2")).toBe(true);
    const know = (k: number) => derivable(nonce("r_B"), attackerKnowledge(terms("p8-attack").slice(0, k)));
    expect([know(4), know(5)]).toEqual([false, true]);
    expect(accepted("p8-fixed")).toEqual([]);
    expect(failed("p8-fixed")).toEqual(["așteaptă ID_C, primește ID_B"]);
  });

  it("9: C replaces the cleartext ID_B with ID_C and keeps the ciphertext", () => {
    expect(label("p9-attack")).toEqual(lowe);
    expect(accepted("p9-attack")).toEqual(["I:A→C", "II:B→A"]);
    expect(run("p9-attack").messages.map((m) => m.text).slice(2, 4)).toEqual(["ID_B, E_A(r_A, r_B)", "ID_C, E_A(r_A, r_B)"]);
    expect(accepted("p9-fixed")).toEqual([]);
    expect(failed("p9-fixed")).toEqual(["așteaptă ID_C, primește ID_B"]);
  });

  it("10: in I.2 the first component is built by C, the second copied from II.2", () => {
    expect(label("p10-attack")).toEqual(lowe);
    expect(accepted("p10-attack")).toEqual(["I:A→C", "II:B→A"]);
    const [II2, I2] = [terms("p10-attack")[2], terms("p10-attack")[3]] as { t: "tuple"; items: Term[] }[];
    expect(sameTerm(I2.items[1], II2.items[1])).toBe(true);
    expect(sameTerm(I2.items[0], II2.items[0])).toBe(false);
    expect(run("p10-attack").messages[3].text).toBe("E_A(r_A, ID_C), E_A(r_B)");
    expect(accepted("p10-fixed")).toEqual([]);
    expect(failed("p10-fixed")).toEqual(["așteaptă ID_C, primește ID_B"]);
  });

  it("11: both sessions end; II.4 is held back and I.4 is built after I.3", () => {
    expect(label("p11-attack")).toEqual([...lowe, "II.4", "I.4"]);
    expect(accepted("p11-attack")).toEqual(["I:A→C", "II:B→A"]);
    expect(copied("p11-attack", "I.4")).toBe(false);
    const seen = terms("p11-attack");
    const I4 = seen[7];
    expect(derivable(I4, attackerKnowledge(seen.slice(0, 4)))).toBe(false); // before I.3
    expect(derivable(I4, attackerKnowledge(seen.slice(0, 5)))).toBe(true); // after I.3
    expect(run("p11-attack").messages[7].text).toBe("E_A(r_A, r_B, ID_C)");
    expect(accepted("p11-fixed")).toEqual([]);
    expect(failed("p11-fixed")).toEqual(["așteaptă ID_C, primește ID_B"]);
  });
});

/* ---------- answer keys: M7d questions of m7-quiz and m7-exercises ---------- */

describe("problem type 1: password spaces (our numbers)", () => {
  const N = spaceWithEveryClass([12, 6], 5);
  it("pw-space-18-5: 18^5 − 12^5 − 6^5 = 1 632 960; the named mistake 1 881 792", () => {
    expect(N).toBe(BigInt(num("pw-space-18-5")));
    expect(spaceSize(18, 5) - spaceSize(12, 5) - spaceSize(6, 5)).toBe(N);
    expect(spaceSize(18, 5) - spaceSize(6, 5)).toBe(1_881_792n);
  });
  it("pw-entropy-18-5 = 20,64 bits; 5 log2 18 = 20,85", () => {
    expect(Math.abs(entropyOfSpace(N) - num("pw-entropy-18-5"))).toBeLessThan(0.005);
    expect(entropyBits(18, 5).toFixed(2)).toBe("20.85");
  });
  it("pw-half-tries-18-5 = ⌈N/2⌉ = 816 480; pw-prob-1000 = 0,0612 %", () => {
    expect(triesForProbability(N, 1n, 2n)).toBe(BigInt(num("pw-half-tries-18-5")));
    expect(Math.abs(guessProbability(1000n, N) * 100 - num("pw-prob-1000"))).toBeLessThan(0.00005);
    expect(guessProbability(1000n, N).toFixed(6)).toBe("0.000612");
  });
  it("pw-seven-digits-half: ⌈(10^7 − 1)/2⌉ = 5 000 000; 4 999 999 gives 49,999995 %", () => {
    const N7 = spaceSize(10, 7) - 1n;
    expect(triesForProbability(N7, 1n, 2n)).toBe(BigInt(num("pw-seven-digits-half")));
    expect(((4_999_999 / Number(N7)) * 100).toFixed(6)).toBe("49.999995");
  });
  it("pw-online-limit: the limit bounds online success by 3/N, the entropy stays log2 N", () => {
    expect(chosen("pw-online-limit")).toMatch(/3\/N.*entropia rămâne aceeași/);
    expect(guessProbability(3n, N)).toBeCloseTo(3 / Number(N), 12);
  });
});

describe("problem type 2: salt (our numbers)", () => {
  it("salt-cost-four-salts: 4 distinct salts × 30 000 = 120 000; per account 210 000", () => {
    const salts = ["u", "u", "v", "w", "w", "w", "z"];
    expect(offlineHashes(30_000, new Set(salts).size)).toBe(num("salt-cost-four-salts"));
    expect(offlineHashes(30_000, salts.length)).toBe(210_000);
  });
  it("salted-equal-digests: the same password under two salts gives two different digests", () => {
    expect(verifier("aceeasi", "u")).not.toBe(verifier("aceeasi", "v"));
    expect(chosen("salted-equal-digests")).toMatch(/^Nimic/);
  });
  it("salt-cleartext: an intercepted password passes the salted check", () => {
    const rec = enrol("B", "parola-interceptata", "sare-unica");
    expect(checkPassword(rec, "parola-interceptata")).toBe(true);
    expect(chosen("salt-cleartext")).toMatch(/^Nimic din stocare/);
  });
});

describe("problem type 3: Lamport (our numbers)", () => {
  const msgs: [number, number][] = [[1, 8], [2, 8], [2, 6], [3, 7], [2, 7]];
  const trace = lamportTrace({ i: 1, n: 8, H: 9 }, msgs);
  it("lamport-trace-9: accepted (1, w8) and (2, w7); final state (3, 6, w7)", () => {
    expect(trace.map((t) => t.reason)).toEqual(["ok", "wrong-hash", "wrong-hash", "wrong-session", "ok"]);
    expect(trace.at(-1)!.state).toEqual({ i: 3, n: 6, H: 7 });
    expect(trace.at(-1)!.state.n).toBe(num("lamport-trace-9"));
  });
  it("the same on a real chain with nMax = 9", () => {
    const w = chain("p", "r", 9);
    let s = init("A", "p", "r", 9);
    expect([s.i, s.n]).toEqual([1, 8]);
    const ok = msgs.map(([i, j]) => {
      const r = verify(s, { id: "A", i, pi: w[j] });
      s = r.state;
      return r.accepted;
    });
    expect(ok).toEqual([true, false, false, false, true]);
    expect([s.i, s.n]).toEqual([3, 6]);
  });
  it("lamport-trace-9-next: (3, w6)", () => {
    expect(chosen("lamport-trace-9-next")).toBe("$(3, w_6)$");
    const next = lamportTrace(trace.at(-1)!.state, [[3, 6]]);
    expect(next[0].accepted).toBe(true);
    for (const [i, j] of [[4, 6], [3, 5], [2, 6]]) expect(lamportTrace(trace.at(-1)!.state, [[i, j]])[0].accepted).toBe(false);
  });
});

describe("problem type 4: role switching, our variants", () => {
  it("role-switch-mac-order: the MAC variant falls to the same interleaving; the order matches the replay", () => {
    expect(accepted("x4-mac")).toEqual(["I:B→A", "II:B→A"]);
    expectOrder("role-switch-mac-order", "x4-mac", 3);
  });
  it("role-switch-peer-id: B finds ID_A where it expects ID_B in I.3", () => {
    expect(accepted("x4-peer-id")).toEqual([]);
    expect(failed("x4-peer-id")).toEqual(["așteaptă ID_B, primește ID_A"]);
    expect(at("x4-peer-id", "I.3")).toBe(run("x4-peer-id").messages.findIndex((m) => m.checks.some((c) => !c.ok)));
    expect(chosen("role-switch-peer-id")).toContain("$\\mathrm{ID}_A$ unde așteaptă $\\mathrm{ID}_B$");
  });
});

describe("problem type 5: common identifiers, our variants", () => {
  it("common-id-order: only ID_A in both answers is still open; the order matches the replay", () => {
    expect(accepted("x5-claimant")).toEqual(["I:B→A"]);
    expectOrder("common-id-order", "x5-claimant", 0);
  });
  it("sender-id-fix: the sender's identity stops it; the common pair (problem 5) does not", () => {
    expect(accepted("x5-sender")).toEqual([]);
    expect(accepted("p5-attack")).toEqual(["I:B→A"]);
    expect(chosen("sender-id-fix")).toContain("identitatea emitentului");
  });
});

describe("problem type 6: encrypted challenges, our variants", () => {
  it("oracle-when-learns: with ID_A in message 3, C still learns r_B^(I) first from II.2", () => {
    expect(accepted("x6-clear-id")).toEqual(["I:B→A"]);
    const seen = terms("x6-clear-id");
    const first = seen.findIndex((_, k) => derivable(nonce("r_B^(I)"), attackerKnowledge([senc("A", "B", nonce("r_ant")), ...seen.slice(0, k + 1)])));
    expect(label("x6-clear-id")[first]).toBe(chosen("oracle-when-learns"));
  });
  it("oracle-challenge-id: B's challenge (r_B, ID_B) is not a valid message 1; B stops at II.1", () => {
    expect(accepted("x6-challenge-id")).toEqual([]);
    expect(failed("x6-challenge-id")).toEqual(["formatul mesajului"]);
    expect(run("x6-challenge-id").messages.at(-1)!.s + "." + run("x6-challenge-id").messages.at(-1)!.step).toBe("II.1");
    expect(chosen("oracle-challenge-id")).toMatch(/^La II\.1/);
  });
});

describe("problem type 7: compensating challenges with our numbers", () => {
  it("xor-compensating-07: 9E ⊕ C3 ⊕ 5A = 07, unique; B then encrypts 5D; the named mistake 5D", () => {
    const sol = compensating(byte.xor(0x5a), byte.xor(0xc3), 0x9e);
    expect(sol.map(byte.hex)).toEqual([key("xor-compensating-07").answer]);
    expect(byte.hex(0x07 ^ 0x5a)).toBe("5D");
    expect(byte.hex(0x9e ^ 0xc3)).toBe("5D");
  });
  it("rotation-compensating: rotl1(x) = ¬9E = 61 gives x = B0, unique; 61 and C2 are the named mistakes", () => {
    const sol = compensating((x) => byte.rotl(x, 1), byte.not, 0x9e);
    expect(sol.map(byte.hex)).toEqual([key("rotation-compensating").answer]);
    expect(byte.hex(byte.not(0x9e))).toBe("61");
    expect(byte.hex(byte.rotl(0x61, 1))).toBe("C2");
  });
  it("xor-why: XOR with a mask is a bijection, so every target is reachable", () => {
    expect(chosen("xor-why")).toContain("bijecții");
    const image = new Set(Array.from({ length: 256 }, (_, x) => byte.xor(0x5a)(x)));
    expect(image.size).toBe(256);
  });
});

describe("problem type 8: identities at the ends, our variant", () => {
  it("ends-order: the variant falls to Lowe's attack; the order matches the replay", () => {
    expect(accepted("x8-swapped")).toEqual(["I:A→C", "II:B→A"]);
    expectOrder("ends-order", "x8-swapped", 0);
  });
  it("ends-fix: ID_B in message 2 stops it; the three distractors do not", () => {
    expect(accepted("x8-swapped-fixed")).toEqual([]);
    expect(chosen("ends-fix")).toContain("\\mathrm{ID}_B)$, iar A verifică");
    const { aenc: E, id: I, n } = pattern;
    const s = PROBLEM_SCENARIOS["x8-swapped"];
    const [A, B, C] = [id("A"), id("B"), id("C")];
    const [rA, rB] = [nonce("r_A"), nonce("r_B")];
    const variants: [Protocol, Term[]][] = [
      // message 2 with ID_A (the mistake of problem 8)
      [proto("d1", [["A", E("B", I("A"), n("rA"))], ["B", E("A", n("rB"), n("rA"), I("A"))], ["A", E("B", I("A"), n("rB"))]]),
        [aenc("C", A, rA), aenc("B", A, rA), aenc("A", rB, rA, A), aenc("A", rB, rA, A), aenc("C", A, rB), aenc("B", A, rB)]],
      // message 3 with ID_B
      [proto("d2", [["A", E("B", I("A"), n("rA"))], ["B", E("A", n("rB"), n("rA"))], ["A", E("B", I("A"), I("B"), n("rB"))]]),
        [aenc("C", A, rA), aenc("B", A, rA), aenc("A", rB, rA), aenc("A", rB, rA), aenc("C", A, C, rB), aenc("B", A, B, rB)]],
      // message 1 with ID_B
      [proto("d3", [["A", E("B", I("A"), I("B"), n("rA"))], ["B", E("A", n("rB"), n("rA"))], ["A", E("B", I("A"), n("rB"))]]),
        [aenc("C", A, C, rA), aenc("B", A, B, rA), aenc("A", rB, rA), aenc("A", rB, rA), aenc("C", A, rB), aenc("B", A, rB)]],
    ];
    for (const [p, ts] of variants) {
      const r = replay({ ...s, protocol: p, messages: s.messages.map((m, i) => ({ ...m, term: ts[i] })) });
      expect(r.possible, p.id).toBe(true);
      expect(r.accepted.map((a) => `${a.s}:${a.name}→${a.peer}`), p.id).toEqual(["I:A→C", "II:B→A"]);
    }
  });
});

describe("problem type 9: identity in clear, our variants", () => {
  it("clear-id-what-changes: C copies the ciphertext and swaps the cleartext identifier", () => {
    expect(accepted("x9-after")).toEqual(["I:A→C", "II:B→A"]);
    const [II2, I2] = [terms("x9-after")[2], terms("x9-after")[3]] as { t: "tuple"; items: Term[] }[];
    expect(sameTerm(I2.items[0], II2.items[0])).toBe(true);
    expect([II2.items[1], I2.items[1]]).toEqual([id("B"), id("C")]);
    expect(chosen("clear-id-what-changes")).toBe("Copiază criptotextul și înlocuiește $\\mathrm{ID}_B$ cu $\\mathrm{ID}_C$");
  });
  it("clear-claimant-id: with ID_B inside, A stops at I.2", () => {
    expect(accepted("x9-claimant-clear")).toEqual([]);
    expect(failed("x9-claimant-clear")).toEqual(["așteaptă ID_C, primește ID_B"]);
    expect(chosen("clear-claimant-id")).toMatch(/^La I\.2/);
  });
});

describe("problem type 10: separately encrypted fields, our variants", () => {
  it("separate-fields-which: E_A(r_B) copied, E_A(ID_C, r_A) built", () => {
    expect(accepted("x10-swapped")).toEqual(["I:A→C", "II:B→A"]);
    expect(run("x10-swapped").messages[3].text).toBe("E_A(r_B), E_A(ID_C, r_A)");
    expect(chosen("separate-fields-which")).toBe("$E_A(r_B)$ copiat și $E_A(\\mathrm{ID}_C, r_A)$ construit");
  });
  it("separate-fields-count: one of the three components is new", () => {
    expect(accepted("x10-three")).toEqual(["I:A→C", "II:B→A"]);
    const seen = terms("x10-three");
    const I2 = seen[3] as { t: "tuple"; items: Term[] };
    const before = attackerKnowledge(seen.slice(0, 3));
    expect(I2.items.filter((x) => !before.some((k) => sameTerm(k, x))).length).toBe(num("separate-fields-count"));
  });
});

describe("problem type 11: late confirmation, our variants", () => {
  it("late-confirm-built: I.2 is copied, I.4 is built", () => {
    expect(accepted("x11-reordered")).toEqual(["I:A→C", "II:B→A"]);
    expect([copied("x11-reordered", "I.2"), copied("x11-reordered", "I.4")]).toEqual([true, false]);
    expect(chosen("late-confirm-built")).toBe("Doar I.4");
  });
  it("late-confirm-earliest: E_A(r_A, ID_C) is derivable right after I.1", () => {
    expect(accepted("x11-no-rb")).toEqual(["I:A→C", "II:B→A"]);
    const seen = terms("x11-no-rb");
    const I4 = seen[7];
    expect(derivable(I4, attackerKnowledge(seen.slice(0, 1)))).toBe(true);
    expect(derivable(I4, [])).toBe(false);
    expect(chosen("late-confirm-earliest")).toBe("I.1");
  });
});

describe("every M7d question has a checked key", () => {
  it("all of them were asked above", () => {
    const raw = readFileSync(dir("quiz.ro.yaml"), "utf8").split("# --- M7d")[1];
    const ids = [...Array.from(raw.matchAll(/^ {2}- id: (\S+)/gm), (m) => m[1]), ...exercises.questions.map((x) => x.id)];
    // registered by key() in the tests above, which run first
    for (const qid of ids) expect(asked.has(qid), qid).toBe(true);
    expect(optionsOf("ends-order")).toHaveLength(6);
  });
});
