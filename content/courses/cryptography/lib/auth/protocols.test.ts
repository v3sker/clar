import { describe, expect, it } from "vitest";
import {
  PROTOCOLS,
  SCENARIOS,
  WINDOW,
  cert,
  derivable,
  id,
  inWindow,
  nonce,
  pack,
  replay,
  sign,
  time,
  type Scenario,
  type ScenarioName,
  type Term,
} from "./protocols";

const run = (name: ScenarioName) => replay(SCENARIOS[name]);
/** "session:name→peer" for every honest participant that accepted. */
const accepted = (name: ScenarioName) => run(name).accepted.map((a) => `${a.s}:${a.name}→${a.peer}`);
const failed = (name: ScenarioName) => run(name).messages.flatMap((m) => m.checks.filter((c) => !c.ok).map((c) => c.text));

describe("every scenario shown in the lessons is executable", () => {
  it.each(Object.keys(SCENARIOS) as ScenarioName[])("%s", (name) => {
    expect(run(name).messages.filter((m) => !m.possible).map((m) => m.why)).toEqual([]);
  });
});

describe("honest runs authenticate", () => {
  it.each<[ScenarioName, string[]]>([
    ["uni-nonce", ["I:B→A"]],
    ["naive-honest", ["I:A→B", "I:B→A"]],
    ["two-nonce", ["I:A→B", "I:B→A"]],
    ["iso-two-time", ["I:A→B", "I:B→A"]],
    ["skid3", ["I:A→B", "I:B→A"]],
    ["pk-uni", ["I:B→A"]],
    ["pk-mutual", ["I:A→B", "I:B→A"]],
    ["ns-honest", ["I:A→B", "I:B→A"]],
    ["iso-draft-honest", ["I:A→B", "I:B→A"]],
    ["sign-time", ["I:B→A"]],
    ["sign-nonce", ["I:B→A"]],
    ["sign-mutual", ["I:A→B", "I:B→A"]],
  ])("%s", (name, expected) => {
    expect(accepted(name)).toEqual(expected);
    expect(failed(name)).toEqual([]);
  });

  it("SKID2 keeps only B's authentication of A (slide 53)", () => {
    const skid2: Scenario = { ...SCENARIOS.skid3, protocol: "skid2", messages: SCENARIOS.skid3.messages.slice(0, 2) };
    expect(replay(skid2).accepted.map((a) => a.name)).toEqual(["B"]);
  });
});

describe("replay (slides 37–42)", () => {
  it("a fresh nonce rejects an old response", () => {
    expect(accepted("uni-replay")).toEqual(["I:B→A"]);
    expect(failed("uni-replay")).toEqual(["așteaptă r′_B, primește r_B"]);
  });
  it("a timestamp alone accepts a duplicate inside the window; a cache does not", () => {
    expect(accepted("uni-time-replay")).toEqual(["I:B→A", "II:B→A"]);
    expect(accepted("uni-time-cache")).toEqual(["I:B→A"]);
    expect(failed("uni-time-cache")).toEqual(["mesajul este un duplicat"]);
  });
  it("window boundaries (quiz m7-quiz#timestamp-window)", () => {
    expect(inWindow(5000, 5000 + 90, 90)).toBe(true);
    expect(inWindow(5000, 5000 + 91, 90)).toBe(false);
    expect(inWindow(5000, 5000 - 90, 90)).toBe(true);
    expect(PROTOCOLS.uniTime.window).toBe(WINDOW);
  });
});

describe("signature with a timestamp (slide 64, quiz m7-quiz#signature-wrong-recipient)", () => {
  it("a message A signed for C fails only B's identifier check", () => {
    const forC = pack(cert("A"), time("t_A", 1000), id("C"), sign("A", time("t_A", 1000), id("C")));
    const forwarded = replay({
      protocol: "signTime",
      title: "",
      sessions: [
        { id: "I", B: { name: "B" }, as: "C(A)" },
        { id: "II", A: { name: "A", peer: "C" }, as: "C" },
      ],
      messages: [
        { s: "II", step: 1, term: forC },
        { s: "I", step: 1, term: forC, now: 1010 },
      ],
    });
    expect(forwarded.possible).toBe(true);
    expect(forwarded.messages[1].checks.filter((c) => !c.ok).map((c) => c.text)).toEqual(Array(2).fill("așteaptă ID_B, primește ID_C")); // cleartext and signed copy
    expect(forwarded.accepted).toEqual([]);
  });
});

describe("naive mutual protocol (slides 43–45)", () => {
  it("the reflection attack of slide 44 is accepted", () => {
    expect(accepted("naive-attack")).toEqual(["I:B→A"]);
  });
  it("identities inside the ciphertexts stop that interleaving", () => {
    expect(accepted("naive-attack-fixed")).toEqual([]);
    expect(failed("naive-attack-fixed")).toEqual(["așteaptă ID_A, primește ID_B"]);
  });
});

describe("Needham–Schroeder (slides 57–60)", () => {
  it("Lowe's attack: B believes it talks to A, A only ever talked to C", () => {
    expect(accepted("lowe")).toEqual(["I:B→A", "II:A→C"]);
  });
  it("Lowe's fix: A stops at message 2 and r_B never reaches C", () => {
    expect(accepted("lowe-fixed")).toEqual([]);
    expect(failed("lowe-fixed")).toEqual(["așteaptă ID_C, primește ID_B"]);
  });
});

describe("slide 61–62 erratum (ISO protocol with private-key operations)", () => {
  it("as printed, message 3 carries nothing from B, so a plain replay passes", () => {
    expect(accepted("iso-printed-replay")).toEqual(["I:A→B", "I:B→A", "II:B→A"]);
  });

  it("as printed, the last message of slide 62 cannot be produced by anyone", () => {
    // Everything C has seen by then: B's answer and A's answer in the second session.
    const [rA, rB, rC, rC2] = ["r_A", "r_B", "r_C", "r′_C"].map(nonce);
    const seen: Term[] = [sign("B", rB, rC, id("A")), rB, sign("A", rA, rB, id("B"))];
    const slideLast = pack(rC2, id("B"), sign("A", rA, rC2, id("B")));
    expect(derivable(slideLast, seen, ["r_C", "r′_C"])).toBe(false);
    expect(derivable(pack(rC, id("B"), seen[2]), seen, ["r_C"])).toBe(true);
  });

  it("A, answering as responder, names the initiator B, not itself as slide 62 prints", () => {
    const attack = SCENARIOS["iso-attack"];
    const printed: Scenario = {
      ...attack,
      messages: attack.messages.map((m, i) => (i === 3 ? { ...m, term: pack(nonce("r_A"), id("B"), sign("A", nonce("r_A"), nonce("r_B"), id("A"))) } : m)),
    };
    expect(replay(printed).possible).toBe(false);
  });

  it("with r_B in message 3 (preliminary ISO), the interleaving attack is accepted", () => {
    expect(accepted("iso-attack")).toEqual(["I:B→A"]);
  });

  it("signing both original nonces stops it", () => {
    expect(accepted("iso-attack-fixed")).toEqual([]);
    expect(failed("iso-attack-fixed")).toEqual(["așteaptă r_C, primește r_A"]);
  });
});

describe("attacker model (Probleme practice, p. 1)", () => {
  it("C cannot create or alter a ciphertext without the key", () => {
    const attack = SCENARIOS["naive-attack"];
    const forged = { ...attack, messages: [attack.messages[0], attack.messages[1], attack.messages[4]] };
    expect(replay(forged).possible).toBe(false);
  });
  it("anyone can encrypt with a public key, but only the owner reads", () => {
    const known: Term[] = [{ t: "aenc", to: "A", body: nonce("r_B") }];
    expect(derivable({ t: "aenc", to: "B", body: id("A") }, known)).toBe(true);
    expect(derivable(nonce("r_B"), known)).toBe(false);
  });
});
