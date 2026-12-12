/**
 * Module 7c: a small symbolic model of challenge–response protocols.
 *
 * Messages are terms (no real cryptography). A protocol is a list of message
 * patterns; an honest participant applies exactly the checks its pattern
 * implies, and nothing more. `replay` runs a transcript and reports which
 * checks pass and whether the adversary C could really produce every message
 * it sends.
 *
 * Attacker model (Probleme practice, p. 1): ciphertexts are opaque and can be
 * forwarded; C cannot change fields inside one without the key; anyone can
 * encrypt with a public key; C controls delivery and may run parallel sessions.
 * Private-key operations (signatures, D_X) are treated as readable by anyone.
 * Public constants (role tags ℓ_I, ℓ_R, XOR masks d_1, d_2) are known to all,
 * and C can XOR values it knows (Probleme practice, problems 6–7).
 *
 * Text uses `_X` for subscripts ("r_A", "ID_B"); the components render it.
 */

/* ---------- terms ---------- */

export type Term =
  | { t: "id"; name: string }
  | { t: "nonce"; name: string }
  | { t: "time"; name: string; at: number }
  | { t: "tuple"; items: Term[] }
  | { t: "senc"; key: string; body: Term }
  | { t: "aenc"; to: string; body: Term }
  | { t: "sign"; by: string; body: Term }
  | { t: "mac"; key: string; body: Term }
  | { t: "cert"; name: string }
  /** A public constant: a role tag or an XOR mask. */
  | { t: "tag"; name: string }
  /** XOR of n-bit values, kept normalised: flat, sorted, equal pairs cancelled. */
  | { t: "xor"; items: Term[] };

const tuple = (items: Term[]): Term => (items.length === 1 ? items[0] : { t: "tuple", items });
export const id = (name: string): Term => ({ t: "id", name });
export const nonce = (name: string): Term => ({ t: "nonce", name });
export const time = (name: string, at: number): Term => ({ t: "time", name, at });
export const pack = (...items: Term[]): Term => tuple(items);
/** The key A and B share; order of the names does not matter. */
export const sharedKey = (a: string, b: string) => [a, b].sort().join("|");
export const senc = (a: string, b: string, ...items: Term[]): Term => ({ t: "senc", key: sharedKey(a, b), body: tuple(items) });
export const mac = (a: string, b: string, ...items: Term[]): Term => ({ t: "mac", key: sharedKey(a, b), body: tuple(items) });
export const aenc = (to: string, ...items: Term[]): Term => ({ t: "aenc", to, body: tuple(items) });
export const sign = (by: string, ...items: Term[]): Term => ({ t: "sign", by, body: tuple(items) });
export const cert = (name: string): Term => ({ t: "cert", name });
export const tag = (name: string): Term => ({ t: "tag", name });
/** x ⊕ y ⊕ …: nested XORs are flattened and a value XORed twice disappears. */
export function xor(...items: Term[]): Term {
  const flat = items.flatMap((x) => (x.t === "xor" ? x.items : [x]));
  const count = new Map<string, Term[]>();
  for (const x of flat) {
    const k = JSON.stringify(x);
    count.set(k, [...(count.get(k) ?? []), x]);
  }
  const kept = [...count.entries()].filter(([, xs]) => xs.length % 2 === 1).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, xs]) => xs[0]);
  if (kept.length === 0) throw new RangeError("x ⊕ x = 0 is not used in these protocols");
  return kept.length === 1 ? kept[0] : { t: "xor", items: kept };
}

export const sameTerm = (a: Term, b: Term): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `signSymbol` is "D" where the slides write the private-key operation as decryption. */
export function formatTerm(term: Term, signSymbol: "S" | "D" = "S"): string {
  const f = (x: Term) => formatTerm(x, signSymbol);
  switch (term.t) {
    case "id":
      return `ID_${term.name}`;
    case "nonce":
    case "time":
      return term.name;
    case "tuple":
      return term.items.map(f).join(", ");
    case "senc":
      return `E_k(${f(term.body)})`;
    case "aenc":
      return `E_${term.to}(${f(term.body)})`;
    case "sign":
      return `${signSymbol}_${term.by}(${f(term.body)})`;
    case "mac":
      return `h_k(${f(term.body)})`;
    case "cert":
      return `cert_${term.name}`;
    case "tag":
      return term.name;
    case "xor":
      return term.items.map(f).join(" ⊕ ");
  }
}

/* ---------- protocols ---------- */

/** "A" starts in most protocols; where the verifier starts, the first message is from "B". */
export type Role = "A" | "B";
const other = (r: Role): Role => (r === "A" ? "B" : "A");

export type Pattern =
  /** A nonce variable: bound the first time it is seen, checked afterwards. */
  | { p: "nonce"; v: string }
  /** A timestamp: checked against the acceptance window. */
  | { p: "time"; v: string }
  | { p: "id"; role: Role }
  | { p: "tuple"; items: Pattern[] }
  | { p: "senc"; body: Pattern }
  | { p: "aenc"; role: Role; body: Pattern }
  | { p: "sign"; role: Role; body: Pattern }
  | { p: "mac"; body: Pattern }
  | { p: "cert"; role: Role }
  /** A public constant that must be there, unchanged. */
  | { p: "tag"; name: string }
  /** The nonce variable v, XORed with the public mask `mask`. */
  | { p: "xor"; v: string; mask: string };

const seq = (items: Pattern[]): Pattern => (items.length === 1 ? items[0] : { p: "tuple", items });
const P = {
  n: (v: string): Pattern => ({ p: "nonce", v }),
  t: (v: string): Pattern => ({ p: "time", v }),
  id: (role: Role): Pattern => ({ p: "id", role }),
  seq: (...items: Pattern[]) => seq(items),
  senc: (...items: Pattern[]): Pattern => ({ p: "senc", body: seq(items) }),
  aenc: (role: Role, ...items: Pattern[]): Pattern => ({ p: "aenc", role, body: seq(items) }),
  sign: (role: Role, ...items: Pattern[]): Pattern => ({ p: "sign", role, body: seq(items) }),
  mac: (...items: Pattern[]): Pattern => ({ p: "mac", body: seq(items) }),
  cert: (role: Role): Pattern => ({ p: "cert", role }),
  tag: (name: string): Pattern => ({ p: "tag", name }),
  xor: (v: string, mask: string): Pattern => ({ p: "xor", v, mask }),
};
/** Pattern builders, for protocols defined outside this file (lib/auth/problems.ts). */
export const pattern = P;

export type Protocol = {
  id: string;
  messages: { from: Role; body: Pattern }[];
  signSymbol?: "S" | "D";
  /** Seconds a timestamp stays acceptable, on either side of the receiver's clock. */
  window?: number;
  /** The roles that learn who the other side is (one for unilateral protocols). */
  auth: Role[];
  /** The receiver also remembers accepted messages and rejects a second copy. */
  replayCache?: boolean;
};

export const proto = (name: string, messages: [Role, Pattern][], extra: Partial<Protocol> = {}): Protocol => ({
  id: name,
  auth: ["A", "B"],
  messages: messages.map(([from, body]) => ({ from, body })),
  ...extra,
});

/** Acceptance window used in the lessons' timestamp examples (our choice, not from the slides). */
export const WINDOW = 60;

/** Is a timestamp acceptable to a receiver whose clock shows `now`? */
export const inWindow = (stamp: number, now: number, window = WINDOW) => Math.abs(now - stamp) <= window;

const { n, t, sign: S, aenc: E, senc: K, mac: H, cert: C, seq: Q } = P;
const idA = P.id("A");
const idB = P.id("B");

export const PROTOCOLS = {
  // slides 40–41
  uniNonce: proto("uni-nonce", [["B", n("rB")], ["A", K(n("rB"), idB)]], { auth: ["B"] }),
  // slide 42, without and with duplicate detection
  uniTimeNoCache: proto("uni-time-nocache", [["A", K(t("tA"), idB)]], { window: WINDOW , auth: ["B"] }),
  uniTime: proto("uni-time", [["A", K(t("tA"), idB)]], { window: WINDOW, replayCache: true , auth: ["B"] }),
  // slides 43–44
  naive: proto("naive", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(n("rA")))], ["A", K(n("rB"))]]),
  // slide 45
  naiveFixed: proto("naive-fixed", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(idB, n("rA")))], ["A", K(idA, n("rB"))]]),
  // slides 46–47
  twoNonce: proto("two-nonce", [["B", n("rB")], ["A", K(n("rA"), n("rB"), idB)], ["B", K(n("rB"), n("rA"))]]),
  // slides 48–50: ISO/IEC 9798-2 (the auxiliary fields M1–M5 are left out)
  isoTwoTime: proto("iso-two-time", [["A", K(t("tA"), n("rA"), idB)], ["B", K(t("tB"), n("rB"), idA)]], { window: WINDOW, replayCache: true }),
  // slides 52–53
  skid3: proto("skid3", [["B", n("rB")], ["A", Q(n("rA"), H(n("rA"), n("rB"), idB))], ["B", H(n("rB"), n("rA"), idA)]]),
  skid2: proto("skid2", [["B", n("rB")], ["A", Q(n("rA"), H(n("rA"), n("rB"), idB))]], { auth: ["B"] }),
  // slide 56 (diagram)
  pkUni: proto("pk-uni", [["B", E("A", idB, n("rB"))], ["A", n("rB")]], { auth: ["B"] }),
  // slide 57 (diagram)
  pkMutual: proto("pk-mutual", [["A", E("B", idA, n("rA"))], ["B", E("A", idB, n("rA"), n("rB"))], ["A", n("rB")]]),
  // slides 57–58
  ns: proto("ns", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"))], ["A", E("B", n("rB"))]]),
  // slide 60
  nsl: proto("nsl", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"), idB)], ["A", E("B", n("rB"))]]),
  // slide 61 exactly as printed (message 3 lacks r_B)
  isoPrinted: proto(
    "iso-printed",
    [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), idA, S("B", n("rB"), n("rA"), idA))], ["A", Q(n("rA2"), idB, S("A", n("rA"), n("rA2"), idB))]],
    { signSymbol: "D" },
  ),
  // the preliminary ISO/IEC 9798-3 exchange (Diffie, van Oorschot, Wiener 1992, §6)
  isoDraft: proto(
    "iso-draft",
    [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), idA, S("B", n("rB"), n("rA"), idA))], ["A", Q(n("rA2"), idB, S("A", n("rA2"), n("rB"), idB))]],
    { signSymbol: "D" },
  ),
  // message 3 signs both original nonces (Handbook of Applied Cryptography §10.3.3, ISO/IEC 9798-3)
  isoFinal: proto(
    "iso-final",
    [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), idA, S("B", n("rB"), n("rA"), idA))], ["A", Q(idB, S("A", n("rA"), n("rB"), idB))]],
    { signSymbol: "D" },
  ),
  // slide 64
  signTime: proto("sign-time", [["A", Q(C("A"), t("tA"), idB, S("A", t("tA"), idB))]], { window: WINDOW, replayCache: true , auth: ["B"] }),
  // slides 65–66
  signNonce: proto("sign-nonce", [["B", n("rB")], ["A", Q(C("A"), idB, S("A", n("rB"), idB))]], { auth: ["B"] }),
  // slides 67–68
  signMutual: proto("sign-mutual", [["B", n("rB")], ["A", Q(C("A"), n("rA"), idB, S("A", n("rB"), idB))], ["B", Q(C("B"), idA, S("B", n("rA"), idA))]]),
} satisfies Record<string, Protocol>;

export type ProtocolName = keyof typeof PROTOCOLS;

/* ---------- transcripts ---------- */

export type Session = {
  id: "I" | "II";
  /** Honest participants of this session; a missing role is played by C. `peer` is whom they intend to talk to, if they know it from the start. */
  A?: { name: string; peer?: string };
  B?: { name: string; peer?: string };
  /** How C appears in this session: "C(A)" when posing as A, "C" under its own name. */
  as?: string;
};

export type Message = {
  s: Session["id"];
  /** Index (from 1) of the protocol message being sent. */
  step: number;
  term: Term;
  /** Clock of the receiver on delivery (timestamp protocols). */
  now?: number;
  /** Narration, Romanian. */
  note?: string;
};

export type Scenario = {
  /** A protocol of this file, or one defined elsewhere (problems.ts). */
  protocol: ProtocolName | Protocol;
  title: string;
  sessions: Session[];
  messages: Message[];
  /** Nonces C chose itself. */
  attackerNonces?: string[];
  /** What C already holds before the first message, e.g. a ciphertext seen in an earlier run (problem 6). */
  attackerKnows?: Term[];
};

export type Check = { text: string; ok: boolean };
export type Delivered = {
  s: Session["id"];
  step: number;
  from: string;
  to: string;
  /** Formatted message. */
  text: string;
  /** Checks of the honest receiver; empty when C receives. */
  checks: Check[];
  /** Name of the honest receiver, if there is one. */
  checker?: string;
  /** False when nobody could have sent this message: see `why`. */
  possible: boolean;
  why?: string;
  note?: string;
};
/** An honest participant that completed all its checks, and whom it believes it talked to. */
export type Acceptance = { s: Session["id"]; role: Role; name: string; peer: string | undefined };
export type Run = { messages: Delivered[]; accepted: Acceptance[]; possible: boolean };

type Env = { ids: Partial<Record<Role, string>>; vars: Map<string, Term> };
type Ctx = { protocol: Protocol; me: Role; env: Env; now: number; checks: Check[]; fmt: (x: Term) => string };

/** Matches a term against a pattern, binding unknown values and recording a check for every known one. */
function match(pat: Pattern, term: Term, c: Ctx): boolean {
  const { env, checks, fmt, me } = c;
  const check = (ok: boolean, good: string, bad = good) => {
    checks.push({ ok, text: ok ? good : bad });
    return ok;
  };
  switch (pat.p) {
    case "tuple": {
      if (term.t !== "tuple" || term.items.length !== pat.items.length) return check(false, "formatul mesajului");
      let ok = true;
      for (let i = 0; i < pat.items.length; i++) ok = match(pat.items[i], term.items[i], c) && ok;
      return ok;
    }
    case "nonce": {
      const known = env.vars.get(pat.v);
      if (!known) {
        // A fresh challenge is any n-bit value: C may send an XOR of values it knows (problem 7).
        if (term.t !== "nonce" && term.t !== "xor") return check(false, "formatul mesajului");
        env.vars.set(pat.v, term);
        return true;
      }
      const same = sameTerm(known, term);
      return check(same, `valoarea ${fmt(known)} este cea așteptată`, `așteaptă ${fmt(known)}, primește ${fmt(term)}`);
    }
    case "id": {
      if (term.t !== "id") return check(false, "formatul mesajului");
      const known = env.ids[pat.role];
      if (!known) {
        env.ids[pat.role] = term.name;
        return true;
      }
      return check(known === term.name, `identificatorul este ID_${known}`, `așteaptă ID_${known}, primește ID_${term.name}`);
    }
    case "time": {
      if (term.t !== "time") return check(false, "formatul mesajului");
      env.vars.set(pat.v, term);
      return check(inWindow(term.at, c.now, c.protocol.window), `${term.name} este în fereastra acceptată`, `${term.name} este în afara ferestrei`);
    }
    case "senc":
    case "mac": {
      const { A, B } = env.ids;
      const good = term.t === pat.p && !!A && !!B && term.key === sharedKey(A, B);
      if (pat.p === "mac") {
        const inner: Check[] = [];
        const same = good && match(pat.body, (term as { body: Term }).body, { ...c, checks: inner });
        return check(same, "MAC-ul recalculat coincide", `MAC-ul recalculat nu coincide${inner.find((x) => !x.ok) ? `: ${inner.find((x) => !x.ok)!.text}` : ""}`);
      }
      if (!good) return check(false, "decriptează cu cheia comună");
      return match(pat.body, (term as { body: Term }).body, c);
    }
    case "aenc": {
      const owner = env.ids[pat.role];
      // Only the key owner can open it; an honest receiver is that owner.
      if (term.t !== "aenc" || pat.role !== me || term.to !== owner) return check(false, "poate decripta cu cheia sa privată");
      return match(pat.body, term.body, c);
    }
    case "sign": {
      const signer = env.ids[pat.role];
      if (term.t !== "sign" || term.by !== signer) return check(false, `semnătura se verifică cu cheia publică a lui ${signer}`);
      checks.push({ ok: true, text: `semnătura se verifică cu cheia publică a lui ${signer}` });
      return match(pat.body, term.body, c);
    }
    case "cert": {
      if (term.t !== "cert") return check(false, "formatul mesajului");
      const known = env.ids[pat.role];
      env.ids[pat.role] ??= term.name;
      return check(!known || known === term.name, `certificatul cert_${term.name} este valid`, `certificatul nu este al lui ${known}`);
    }
    case "tag": {
      const ok = term.t === "tag" && term.name === pat.name;
      return check(ok, `eticheta este ${pat.name}`, `așteaptă eticheta ${pat.name}, primește ${fmt(term)}`);
    }
    case "xor": {
      const base = env.vars.get(pat.v);
      if (!base) return check(false, "formatul mesajului");
      const want = xor(base, tag(pat.mask));
      return check(sameTerm(want, term), `valoarea ${fmt(want)} este cea așteptată`, `așteaptă ${fmt(want)}, primește ${fmt(term)}`);
    }
  }
}

/** What C learns from a message it has seen. */
function learn(term: Term, known: Term[]) {
  known.push(term);
  if (term.t === "tuple") term.items.forEach((x) => learn(x, known));
  else if ((term.t === "senc" && term.key.split("|").includes("C")) || (term.t === "aenc" && term.to === "C")) learn(term.body, known);
  else if (term.t === "sign") learn(term.body, known);
}

/** Everything C knows after seeing these messages (and what it decrypts with its own keys). */
export function attackerKnowledge(seen: Term[]): Term[] {
  const known: Term[] = [];
  seen.forEach((x) => learn(x, known));
  return known;
}

/** Can C build this term from what it knows? */
export function derivable(term: Term, known: Term[], ownNonces: string[] = []): boolean {
  if (known.some((k) => sameTerm(k, term))) return true;
  const d = (x: Term) => derivable(x, known, ownNonces);
  switch (term.t) {
    case "id":
    case "time":
    case "tag":
      return true;
    case "xor":
      return term.items.every(d);
    case "nonce":
      return ownNonces.includes(term.name);
    case "tuple":
      return term.items.every(d);
    case "senc":
    case "mac":
      return term.key.split("|").includes("C") && d(term.body);
    case "aenc":
      return d(term.body);
    case "sign":
      return term.by === "C" && d(term.body);
    case "cert":
      return term.name === "C";
  }
}

export function replay(scenario: Scenario): Run {
  const protocol: Protocol = typeof scenario.protocol === "string" ? PROTOCOLS[scenario.protocol] : scenario.protocol;
  const fmt = (x: Term) => formatTerm(x, protocol.signSymbol);
  const known: Term[] = [];
  scenario.attackerKnows?.forEach((x) => learn(x, known));
  const envs = new Map<string, Env>();
  const passed = new Map<string, number>();
  const stopped = new Set<string>();
  const seen = new Set<string>();

  const envOf = (s: Session, role: Role): Env => {
    const key = `${s.id}${role}`;
    let env = envs.get(key);
    if (!env) {
      const me = s[role]!;
      env = { ids: { [role]: me.name, ...(me.peer ? { [other(role)]: me.peer } : {}) }, vars: new Map() };
      envs.set(key, env);
    }
    return env;
  };

  const messages = scenario.messages.map((m): Delivered => {
    const s = scenario.sessions.find((x) => x.id === m.s)!;
    const spec = protocol.messages[m.step - 1];
    const sender = spec.from;
    const receiver = other(sender);
    const label = (r: Role) => s[r]?.name ?? s.as ?? "C";
    let possible = true;
    let why: string | undefined;

    if (!s[sender]) {
      // C sends: it must be able to build the message.
      if (!derivable(m.term, known, scenario.attackerNonces)) [possible, why] = [false, "C nu poate construi acest mesaj"];
    } else {
      // An honest participant sends: the message must be what it would really produce.
      const env = envOf(s, sender);
      const probe: Ctx = { protocol: { ...protocol, window: Infinity }, me: sender, env, now: 0, checks: [], fmt };
      if (stopped.has(`${s.id}${sender}`)) [possible, why] = [false, `${label(sender)} a oprit deja sesiunea`];
      else if (!produces(spec.body, m.term, probe)) [possible, why] = [false, `${label(sender)} nu trimite acest mesaj`];
    }

    const checks: Check[] = [];
    let checker: string | undefined;
    if (possible && s[receiver]) {
      checker = s[receiver]!.name;
      const key = `${s.id}${receiver}`;
      const env = envOf(s, receiver);
      const ctx: Ctx = { protocol, me: receiver, env, now: m.now ?? 0, checks, fmt };
      if (!stopped.has(key)) {
        let ok = match(spec.body, m.term, ctx);
        if (protocol.replayCache) {
          const stamp = `${checker} ${JSON.stringify(m.term)}`;
          const fresh = !seen.has(stamp);
          checks.push({ ok: fresh, text: fresh ? "mesajul nu a mai fost acceptat" : "mesajul este un duplicat" });
          ok = ok && fresh;
          if (ok) seen.add(stamp);
        }
        if (ok) passed.set(key, (passed.get(key) ?? 0) + 1);
        else stopped.add(key);
      }
    }
    learn(m.term, known);
    return { s: m.s, step: m.step, from: label(sender), to: label(receiver), text: fmt(m.term), checks, checker, possible, why, note: m.note };
  });

  const accepted: Acceptance[] = [];
  for (const s of scenario.sessions) {
    for (const role of protocol.auth) {
      const expected = protocol.messages.filter((x) => other(x.from) === role).length;
      if (!s[role] || expected === 0 || passed.get(`${s.id}${role}`) !== expected) continue;
      accepted.push({ s: s.id, role, name: s[role]!.name, peer: envs.get(`${s.id}${role}`)!.ids[other(role)] });
    }
  }
  return { messages, accepted, possible: messages.every((m) => m.possible) };
}

/** Would an honest sender with this state produce exactly this term? Binds its own fresh values. */
function produces(pat: Pattern, term: Term, c: Ctx): boolean {
  switch (pat.p) {
    case "tuple":
      return term.t === "tuple" && term.items.length === pat.items.length && pat.items.every((p, i) => produces(p, term.items[i], c));
    case "senc":
    case "mac": {
      const { A, B } = c.env.ids;
      return term.t === pat.p && !!A && !!B && term.key === sharedKey(A, B) && produces(pat.body, term.body, c);
    }
    case "aenc":
      return term.t === "aenc" && term.to === c.env.ids[pat.role] && produces(pat.body, term.body, c);
    case "sign":
      return term.t === "sign" && term.by === c.env.ids[pat.role] && produces(pat.body, term.body, c);
    default:
      return match(pat, term, c);
  }
}

/* ---------- the lessons' scenarios ---------- */

const rA = nonce("r_A");
const rB = nonce("r_B");
const rA2 = nonce("r′_A");
const rB2 = nonce("r′_B");
const rC = nonce("r_C");
const tA = time("t_A", 1000);
const tB = time("t_B", 1005);
const A = id("A");
const B = id("B");

const honest = (peerA = "B", peerB: string | undefined = "A"): Session => ({ id: "I", A: { name: "A", peer: peerA }, B: { name: "B", peer: peerB } });
/** B waits for whoever says it is A; C is on the other side. */
const toB = (sid: Session["id"], peer?: string): Session => ({ id: sid, B: { name: "B", peer }, as: "C(A)" });

const m = (s: Session["id"], step: number, term: Term, note?: string, now?: number): Message => ({ s, step, term, note, now });
const run = (protocol: ProtocolName, title: string, sessions: Session[], messages: Message[], attackerNonces?: string[]): Scenario => ({
  protocol,
  title,
  sessions,
  messages,
  attackerNonces,
});

/* The old response of slide 37's replay: recorded in session I, sent again in session II. */
const oldResponse = senc("A", "B", rB, B);

export const SCENARIOS = {
  "uni-nonce": run("uniNonce", "Autentificare unilaterală cu nonce", [honest()], [
    m("I", 1, rB, "B trimite o interogare nouă."),
    m("I", 2, oldResponse, "A criptează interogarea și identificatorul lui B cu cheia comună."),
  ]),
  "uni-replay": run(
    "uniNonce",
    "Un răspuns vechi, retrimis",
    [honest(), toB("II", "A")],
    [
      m("I", 1, rB, "Sesiune corectă: B trimite r_B."),
      m("I", 2, oldResponse, "A răspunde. C copiază răspunsul de pe fir."),
      m("II", 1, rB2, "Mai târziu C se prezintă ca A. B alege un nonce nou, r′_B."),
      m("II", 2, oldResponse, "C trimite răspunsul vechi. El conține r_B, nu r′_B."),
    ],
  ),
  "uni-time-replay": run(
    "uniTimeNoCache",
    "Reluare în interiorul ferestrei",
    [honest(), toB("II", "A")],
    [
      m("I", 1, senc("A", "B", tA, B), "A trimite un singur mesaj; ceasul lui B arată 1010.", 1010),
      m("II", 1, senc("A", "B", tA, B), "C retrimite același mesaj la 1040. Marcajul este încă în fereastră.", 1040),
    ],
  ),
  "uni-time-cache": run(
    "uniTime",
    "Aceeași reluare, cu memorie de duplicate",
    [honest(), toB("II", "A")],
    [
      m("I", 1, senc("A", "B", tA, B), "A trimite mesajul; B îl acceptă și îl ține minte.", 1010),
      m("II", 1, senc("A", "B", tA, B), "C retrimite la 1040: B recunoaște duplicatul.", 1040),
    ],
  ),
  "naive-honest": run("naive", "Protocolul reciproc naiv", [honest("B", undefined)], [
    m("I", 1, pack(A, rA)),
    m("I", 2, pack(rB, senc("A", "B", rA))),
    m("I", 3, senc("A", "B", rB)),
  ]),
  "naive-attack": run(
    "naive",
    "Reflectare: două sesiuni, B răspunde la propria interogare",
    [toB("I"), toB("II")],
    [
      m("I", 1, pack(A, rA), "C se dă drept A și alege el valoarea r_A."),
      m("I", 2, pack(rB, senc("A", "B", rA)), "B răspunde și trimite interogarea r_B. C nu are cheia pentru E_k(r_B)."),
      m("II", 1, pack(A, rB), "C deschide a doua sesiune și trimite r_B ca interogare proprie."),
      m("II", 2, pack(rB2, senc("A", "B", rB)), "B criptează r_B. Este exact răspunsul care îi lipsea lui C."),
      m("I", 3, senc("A", "B", rB), "C mută criptotextul în sesiunea I. B verifică r_B și acceptă."),
    ],
    ["r_A"],
  ),
  "naive-attack-fixed": run(
    "naiveFixed",
    "Același atac, cu identificatori în criptări",
    [toB("I"), toB("II")],
    [
      m("I", 1, pack(A, rA), "C se dă drept A."),
      m("I", 2, pack(rB, senc("A", "B", B, rA)), "Răspunsul lui B poartă acum ID_B."),
      m("II", 1, pack(A, rB), "C trimite r_B ca interogare în a doua sesiune."),
      m("II", 2, pack(rB2, senc("A", "B", B, rB)), "B criptează r_B împreună cu ID_B."),
      m("I", 3, senc("A", "B", B, rB), "În sesiunea I, B așteaptă ID_A, deci respinge."),
    ],
    ["r_A"],
  ),
  "two-nonce": run("twoNonce", "Autentificare reciprocă cu două nonce-uri", [honest()], [
    m("I", 1, rB),
    m("I", 2, senc("A", "B", rA, rB, B)),
    m("I", 3, senc("A", "B", rB, rA)),
  ]),
  "iso-two-time": run("isoTwoTime", "ISO/IEC 9798-2: reciproc în doi pași", [honest()], [
    m("I", 1, senc("A", "B", tA, rA, B), undefined, 1001),
    m("I", 2, senc("A", "B", tB, rB, A), undefined, 1006),
  ]),
  skid3: run("skid3", "SKID3", [honest()], [
    m("I", 1, rB),
    m("I", 2, pack(rA, mac("A", "B", rA, rB, B))),
    m("I", 3, mac("A", "B", rB, rA, A)),
  ]),
  "pk-uni": run("pkUni", "Decriptare: autentificare unilaterală", [honest()], [
    m("I", 1, aenc("A", B, rB)),
    m("I", 2, rB),
  ]),
  "pk-mutual": run("pkMutual", "Decriptare: autentificare reciprocă", [honest("B", undefined)], [
    m("I", 1, aenc("B", A, rA)),
    m("I", 2, aenc("A", B, rA, rB)),
    m("I", 3, rB),
  ]),
  "ns-honest": run("ns", "Needham–Schroeder cu cheie publică", [honest("B", undefined)], [
    m("I", 1, aenc("B", rA, A)),
    m("I", 2, aenc("A", rA, rB)),
    m("I", 3, aenc("B", rB)),
  ]),
  lowe: run(
    "ns",
    "Atacul lui Lowe",
    [toB("I"), { id: "II", A: { name: "A", peer: "C" }, as: "C" }],
    [
      m("II", 1, aenc("C", rA, A), "A începe, corect, o sesiune cu C."),
      m("I", 1, aenc("B", rA, A), "C decriptează și recriptează pentru B, dându-se drept A."),
      m("I", 2, aenc("A", rA, rB), "B răspunde pentru A. C nu poate deschide acest mesaj."),
      m("II", 2, aenc("A", rA, rB), "C îl trimite neschimbat lui A, în sesiunea lor."),
      m("II", 3, aenc("C", rB), "A găsește r_A, deci întoarce al doilea nonce criptat pentru C. Așa află C valoarea r_B."),
      m("I", 3, aenc("B", rB), "C criptează r_B pentru B. B acceptă că vorbește cu A."),
    ],
  ),
  "lowe-fixed": run(
    "nsl",
    "Corecția lui Lowe oprește atacul",
    [toB("I"), { id: "II", A: { name: "A", peer: "C" }, as: "C" }],
    [
      m("II", 1, aenc("C", rA, A), "A începe o sesiune cu C."),
      m("I", 1, aenc("B", rA, A), "C îl retransmite lui B, dându-se drept A."),
      m("I", 2, aenc("A", rA, rB, B), "B pune ID_B în răspuns."),
      m("II", 2, aenc("A", rA, rB, B), "A vorbește cu C, dar citește ID_B. Oprește sesiunea și nu dezvăluie r_B."),
    ],
  ),
  /* Slide 61 as printed: an old message 1 and message 3 are enough. */
  "iso-printed-replay": run(
    "isoPrinted",
    "Protocolul de pe slide, reluat fără nicio cheie",
    [honest("B", undefined), toB("II")],
    [
      m("I", 1, pack(A, rA)),
      m("I", 2, pack(rB, A, sign("B", rB, rA, A))),
      m("I", 3, pack(rA2, B, sign("A", rA, rA2, B))),
      m("II", 1, pack(A, rA), "C retrimite primul mesaj vechi."),
      m("II", 2, pack(rB2, A, sign("B", rB2, rA, A)), "B alege un nonce nou."),
      m("II", 3, pack(rA2, B, sign("A", rA, rA2, B)), "C retrimite al treilea mesaj vechi. Nimic din el nu depinde de B."),
    ],
  ),
  "iso-draft-honest": run("isoDraft", "Protocolul ISO preliminar", [honest("B", undefined)], [
    m("I", 1, pack(A, rA)),
    m("I", 2, pack(rB, A, sign("B", rB, rA, A))),
    m("I", 3, pack(rA2, B, sign("A", rA2, rB, B))),
  ]),
  "iso-attack": run(
    "isoDraft",
    "Intercalare: A semnează pentru C răspunsul cerut de B",
    [toB("I"), { id: "II", B: { name: "A" }, as: "C(B)" }],
    [
      m("I", 1, pack(A, rC), "C se dă drept A și trimite B-ului o valoare aleasă de el."),
      m("I", 2, pack(rB, A, sign("B", rB, rC, A)), "B răspunde. Pentru mesajul 3, C are nevoie de o semnătură a lui A peste r_B."),
      m("II", 1, pack(B, rB), "C se dă drept B față de A și îi trimite r_B ca interogare."),
      m("II", 2, pack(rA, B, sign("A", rA, rB, B)), "A răspunde ca de obicei: semnează nonce-ul său, r_B și ID_B."),
      m("I", 3, pack(rA, B, sign("A", rA, rB, B)), "Aceasta are exact forma mesajului 3. B o acceptă."),
    ],
    ["r_C"],
  ),
  "iso-attack-fixed": run(
    "isoFinal",
    "Același atac, când mesajul 3 semnează ambele nonce-uri",
    [toB("I"), { id: "II", B: { name: "A" }, as: "C(B)" }],
    [
      m("I", 1, pack(A, rC), "C se dă drept A."),
      m("I", 2, pack(rB, A, sign("B", rB, rC, A)), "B răspunde."),
      m("II", 1, pack(B, rB), "C îi trimite lui A nonce-ul r_B."),
      m("II", 2, pack(rA, B, sign("A", rA, rB, B)), "A semnează cu propriul nonce nou, r_A."),
      m("I", 3, pack(B, sign("A", rA, rB, B)), "B așteaptă r_C pe prima poziție și găsește r_A: respinge."),
    ],
    ["r_C"],
  ),
  "sign-time": run("signTime", "Semnătură cu marcaj temporal", [honest()], [
    m("I", 1, pack(cert("A"), tA, B, sign("A", tA, B)), undefined, 1010),
  ]),
  "sign-nonce": run("signNonce", "Semnătură cu nonce: unilateral", [honest()], [
    m("I", 1, rB),
    m("I", 2, pack(cert("A"), B, sign("A", rB, B))),
  ]),
  "sign-mutual": run("signMutual", "Două semnături: reciproc", [honest()], [
    m("I", 1, rB),
    m("I", 2, pack(cert("A"), rA, B, sign("A", rB, B))),
    m("I", 3, pack(cert("B"), A, sign("B", rA, A))),
  ]),
} satisfies Record<string, Scenario>;

export type ScenarioName = keyof typeof SCENARIOS;
