/**
 * Module 7 assessment: the protocols of problems 4–11 of "Probleme practice la
 * Autentificarea utilizatorilor" (P), their attacks as printed in the solved
 * part ("Rezolvare completă"), the professor's corrections, and the variants
 * used by the exam questions of m7-quiz and m7-exercises (our own; none is one
 * of the unsolved V1–V4).
 *
 * Everything runs in the symbolic model of ./protocols.ts (P p. 1): opaque
 * ciphertexts, public-key encryption by anyone, parallel sessions. Session
 * labels follow P: in problems 8–11, session I is A's legitimate run with C and
 * session II is C posing as A towards B.
 *
 * Names: r_B^(I) is the nonce B generates in session I; r_C is a value C picks.
 */
import { aenc, id, mac, nonce, pack, pattern as P, proto, senc, tag, xor, type Message, type Protocol, type Scenario, type Session, type Term } from "./protocols";

const { n, id: pid, seq: Q, senc: K, aenc: E, mac: H, tag: T, xor: X } = P;
const idA = pid("A");
const idB = pid("B");

/* ---------- protocols ---------- */

export const PROBLEM_PROTOCOLS = {
  // P4: U → V: ID_U; V → U: r_V; U → V: r_U, E_k(r_V); V → U: E_k(r_U). Role "A" is U, role "B" is V.
  p4: proto("p4-role-switch", [["A", idA], ["B", n("rV")], ["A", Q(n("rU"), K(n("rV")))], ["B", K(n("rU"))]]),
  p4Fixed: proto("p4-fixed", [["A", idA], ["B", n("rV")], ["A", Q(n("rU"), K(idA, idB, n("rV")))], ["B", K(idB, idA, n("rU"))]]),
  // exam variants of P4 (ours): a MAC instead of encryption; the verifier's identity inside the answers
  p4Mac: proto("p4-mac", [["A", idA], ["B", n("rV")], ["A", Q(n("rU"), H(n("rV")))], ["B", H(n("rU"))]]),
  p4PeerId: proto("p4-peer-id", [["A", idA], ["B", n("rV")], ["A", Q(n("rU"), K(n("rV"), idB))], ["B", K(n("rU"), idA)]]),

  // P5
  p5: proto("p5-common-ids", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(idA, idB, n("rA")))], ["A", K(idA, idB, n("rB"))]]),
  p5Fixed: proto("p5-fixed", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(idB, idA, n("rA")))], ["A", K(idA, idB, n("rB"))]]),
  // exam variants (ours): only the claimant's identity in both answers; each sender's own identity
  p5Claimant: proto("p5-claimant-id", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(idA, n("rA")))], ["A", K(idA, n("rB"))]]),
  p5Sender: proto("p5-sender-id", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(idB, n("rA")))], ["A", K(idA, n("rB"))]]),

  // P6
  p6: proto("p6-encrypted-challenges", [["A", Q(idA, K(n("rA")))], ["B", Q(n("rA"), K(n("rB")))], ["A", n("rB")]]),
  p6Fixed: proto("p6-fixed", [["A", Q(idA, K(T("ℓ_I"), n("rA")))], ["B", Q(n("rA"), K(T("ℓ_R"), n("rB")))], ["A", n("rB")]]),
  // exam variants (ours): B's challenge carries ID_B; message 3 repeats ID_A in clear
  p6ChallengeId: proto("p6-challenge-id", [["A", Q(idA, K(n("rA")))], ["B", Q(n("rA"), K(n("rB"), idB))], ["A", n("rB")]]),
  p6ClearId: proto("p6-clear-id", [["A", Q(idA, K(n("rA")))], ["B", Q(n("rA"), K(n("rB")))], ["A", Q(idA, n("rB"))]]),

  // P7
  p7: proto("p7-xor-masks", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(X("rA", "d_1")))], ["A", K(X("rB", "d_2"))]]),
  p7Fixed: proto("p7-fixed", [["A", Q(idA, n("rA"))], ["B", Q(n("rB"), K(T("ℓ_R"), n("rA")))], ["A", K(T("ℓ_I"), n("rB"))]]),

  // P8
  p8: proto("p8-ends", [["A", E("B", n("rA"), idA, idB)], ["B", E("A", n("rA"), n("rB"), idA)], ["A", E("B", n("rB"), idA, idB)]]),
  p8Fixed: proto("p8-fixed", [["A", E("B", n("rA"), idA, idB)], ["B", E("A", n("rA"), n("rB"), idA, idB)], ["A", E("B", n("rB"), idA, idB)]]),
  // exam variant (ours): ID_A first in messages 1 and 3, nonces swapped in message 2; and its one-message fix
  p8Swapped: proto("p8-swapped", [["A", E("B", idA, n("rA"))], ["B", E("A", n("rB"), n("rA"))], ["A", E("B", idA, n("rB"))]]),
  p8SwappedFixed: proto("p8-swapped-fixed", [["A", E("B", idA, n("rA"))], ["B", E("A", n("rB"), n("rA"), idB)], ["A", E("B", idA, n("rB"))]]),

  // P9
  p9: proto("p9-clear-id", [["A", E("B", n("rA"), idA)], ["B", Q(idB, E("A", n("rA"), n("rB")))], ["A", E("B", n("rB"))]]),
  p9Fixed: proto("p9-fixed", [["A", E("B", n("rA"), idA)], ["B", Q(idB, E("A", n("rA"), n("rB"), idB))], ["A", E("B", n("rB"))]]),
  // exam variants (ours): the identifier after the ciphertext; the claimant's identity in clear, the verifier's inside
  p9After: proto("p9-id-after", [["A", E("B", n("rA"), idA)], ["B", Q(E("A", n("rB"), n("rA")), idB)], ["A", E("B", n("rB"))]]),
  p9ClaimantClear: proto("p9-claimant-clear", [["A", Q(idA, E("B", n("rA")))], ["B", E("A", n("rA"), n("rB"), idB)], ["A", E("B", n("rB"))]]),

  // P10
  p10: proto("p10-separate", [["A", E("B", n("rA"), idA)], ["B", Q(E("A", n("rA"), idB), E("A", n("rB")))], ["A", E("B", n("rB"))]]),
  p10Fixed: proto("p10-fixed", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"), idB)], ["A", E("B", n("rB"))]]),
  // exam variants (ours): three separate components; the components swapped
  p10Three: proto("p10-three", [["A", E("B", n("rA"), idA)], ["B", Q(E("A", n("rA")), E("A", idB), E("A", n("rB")))], ["A", E("B", n("rB"))]]),
  p10Swapped: proto("p10-swapped", [["A", E("B", n("rA"), idA)], ["B", Q(E("A", n("rB")), E("A", idB, n("rA")))], ["A", E("B", n("rB"))]]),

  // P11
  p11: proto("p11-late", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"))], ["A", E("B", n("rB"), idA)], ["B", E("A", n("rA"), n("rB"), idB)]]),
  p11Fixed: proto("p11-fixed", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"), idB)], ["A", E("B", n("rB"), idA)], ["B", E("A", n("rA"), n("rB"), idB)]]),
  // exam variants (ours): confirmation without r_B; confirmation with the fields reordered
  p11NoRb: proto("p11-no-rb", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"))], ["A", E("B", n("rB"), idA)], ["B", E("A", n("rA"), idB)]]),
  p11Reordered: proto("p11-reordered", [["A", E("B", n("rA"), idA)], ["B", E("A", n("rA"), n("rB"))], ["A", E("B", n("rB"), idA)], ["B", E("A", n("rB"), n("rA"), idB)]]),
} satisfies Record<string, Protocol>;

export type ProblemProtocolName = keyof typeof PROBLEM_PROTOCOLS;

/* ---------- transcripts ---------- */

const [A, B, C] = [id("A"), id("B"), id("C")];
const r = (name: string) => nonce(name);
const rBI = r("r_B^(I)");
const rBII = r("r_B^(II)");
const rA = r("r_A");
const rB = r("r_B");
const rC = r("r_C");
const rCI = r("r_C^(I)");
const rAnt = r("r_ant");
const [lI, lR, d1, d2] = [tag("ℓ_I"), tag("ℓ_R"), tag("d_1"), tag("d_2")];

const m = (s: Session["id"], step: number, term: Term, note?: string): Message => ({ s, step, term, note });
const run = (protocol: ProblemProtocolName, title: string, sessions: Session[], messages: Message[], extra: Partial<Scenario> = {}): Scenario => ({
  protocol: PROBLEM_PROTOCOLS[protocol],
  title,
  sessions,
  messages,
  ...extra,
});

/** B as verifier, waiting for "A"; C plays the other side. */
const toB = (sid: Session["id"]): Session => ({ id: sid, B: { name: "B" }, as: "C(A)" });
/** B as claimant (protocol role "A") towards "A"; C answers as A. */
const fromB = (sid: Session["id"]): Session => ({ id: sid, A: { name: "B", peer: "A" }, as: "C(A)" });
/** P8–P11: session I, A talks to C legitimately; session II, C poses as A to B. */
const lowe: Session[] = [{ id: "I", A: { name: "A", peer: "C" }, as: "C" }, toB("II")];

/** P4 and its variants: the same interleaving, with `answer3` and `answer4` the cryptographic parts. */
const roleSwitch = (protocol: ProblemProtocolName, title: string, answer3: (x: Term) => Term, answer4: (x: Term) => Term, stop = false) =>
  run(protocol, title, [toB("I"), fromB("II")], [
    m("I", 1, A, "C se prezintă lui B ca A. B este verificator."),
    m("I", 2, rBI, "B trimite interogarea r_B^(I). C nu poate răspunde singur."),
    m("II", 1, B, "B pornește, independent, o sesiune către A. Aici B este solicitantul."),
    m("II", 2, rBI, "C, ca „A”, îi trimite lui B propria interogare r_B^(I)."),
    m("II", 3, pack(rBII, answer3(rBI)), "B răspunde ca solicitant: alege r_B^(II) și criptează r_B^(I)."),
    ...(stop
      ? [m("I", 3, pack(rBII, answer3(rBI)), "C copiază răspunsul în sesiunea I.")]
      : [
          m("I", 3, pack(rBII, answer3(rBI)), "C copiază II.3 în I.3. B găsește r_B^(I) și acceptă."),
          m("I", 4, answer4(rBII), "B, ca verificator, răspunde la r_B^(II)."),
          m("II", 4, answer4(rBII), "C copiază I.4 în II.4. B acceptă din nou."),
        ]),
  ]);

/** P5 and its variants: two sessions with B, the second one opened with r_B^(I). */
const commonIds = (protocol: ProblemProtocolName, title: string, answer: (x: Term) => Term) =>
  run(protocol, title, [toB("I"), toB("II")], [
    m("I", 1, pack(A, rC), "C declară identitatea A și alege r_C."),
    m("I", 2, pack(rBI, answer(rC)), "B răspunde cu nonce-ul său proaspăt r_B^(I)."),
    m("II", 1, pack(A, rBI), "C deschide a doua sesiune cu r_B^(I) ca interogare."),
    m("II", 2, pack(rBII, answer(rBI)), "B criptează r_B^(I) pentru „A”. Sesiunea II poate rămâne neterminată."),
    m("I", 3, answer(rBI), "C mută partea criptată în I.3, fără s-o decripteze."),
  ], { attackerNonces: ["r_C"] });

/** P6 and its variants: C holds T = E_k(r_ant) from an earlier run; B decrypts for it. */
const oracle = (protocol: ProblemProtocolName, title: string, t: Term, challenge: (x: Term) => Term, last: Term, stop = false) =>
  run(protocol, title, [toB("I"), toB("II")], [
    m("I", 1, pack(A, t), "C trimite criptotextul interceptat T, fără să-l poată citi."),
    m("I", 2, pack(rAnt, challenge(rBI)), "B decriptează T și publică r_ant; trimite și interogarea criptată."),
    m("II", 1, pack(A, challenge(rBI)), "C copiază interogarea lui B ca mesaj 1 al unei sesiuni noi."),
    ...(stop
      ? []
      : [
          m("II", 2, pack(rBI, challenge(rBII)), "B decriptează și îi dă lui C, în clar, r_B^(I)."),
          m("I", 3, last, "C trimite r_B^(I). B îl recunoaște și acceptă."),
        ]),
  ], { attackerKnows: [t] });

/** P8–P11: the first three messages of Lowe's interleaving. */
const loweStart = (msg1: (x: Term, who: string) => Term, msg2: Term) => [
  m("I", 1, msg1(rA, "C"), "A pornește, legitim, o sesiune cu C."),
  m("II", 1, msg1(rA, "B"), "C decriptează, află r_A și recriptează pentru B, ca A."),
  m("II", 2, msg2, "B răspunde. C nu poate deschide criptotextul pentru A."),
];

export const PROBLEM_SCENARIOS = {
  /* ----- problem 4 ----- */
  "p4-attack": roleSwitch("p4", "Problema 4: B răspunde, ca solicitant, la propria interogare", (x) => senc("A", "B", x), (x) => senc("A", "B", x)),
  "p4-fixed": roleSwitch("p4Fixed", "Problema 4, corectat: identitățile în ordinea emitent, destinatar", (x) => senc("A", "B", B, A, x), (x) => senc("A", "B", A, B, x), true),

  /* ----- problem 5 ----- */
  "p5-attack": commonIds("p5", "Problema 5: același tuplu în ambele direcții", (x) => senc("A", "B", A, B, x)),
  "p5-fixed": commonIds("p5Fixed", "Problema 5, corectat: B scrie întâi ID_B", (x) => senc("A", "B", B, A, x)),

  /* ----- problem 6 ----- */
  "p6-attack": oracle("p6", "Problema 6: B decriptează pentru C", senc("A", "B", rAnt), (x) => senc("A", "B", x), rBI),
  "p6-fixed": oracle("p6Fixed", "Problema 6, corectat: etichete ℓ_I și ℓ_R în criptotexte", senc("A", "B", lI, rAnt), (x) => senc("A", "B", lR, x), rBI, true),

  /* ----- problem 7 ----- */
  "p7-attack": run("p7", "Problema 7: o interogare care compensează măștile", [toB("I"), toB("II")], [
    m("I", 1, pack(A, rCI), "C alege r_C^(I)."),
    m("I", 2, pack(rBI, senc("A", "B", xor(rCI, d1))), "B trimite r_B^(I). Pentru I.3 așteaptă E_k(r_B^(I) ⊕ d_2)."),
    m("II", 1, pack(A, xor(rBI, d2, d1)), "C calculează r_C^(II) = r_B^(I) ⊕ d_2 ⊕ d_1: toate trei sunt publice."),
    m("II", 2, pack(rBII, senc("A", "B", xor(rBI, d2, d1, d1))), "B criptează r_C^(II) ⊕ d_1. Cele două d_1 se anulează: rămâne r_B^(I) ⊕ d_2."),
    m("I", 3, senc("A", "B", xor(rBI, d2)), "C copiază criptotextul. B decriptează exact r_B^(I) ⊕ d_2."),
  ], { attackerNonces: ["r_C^(I)"] }),
  "p7-fixed": run("p7Fixed", "Problema 7, corectat: etichete în locul măștilor", [toB("I"), toB("II")], [
    m("I", 1, pack(A, rCI), "C alege r_C^(I)."),
    m("I", 2, pack(rBI, senc("A", "B", lR, rCI)), "Răspunsul lui B poartă eticheta ℓ_R."),
    m("II", 1, pack(A, rBI), "C trimite chiar r_B^(I) ca interogare."),
    m("II", 2, pack(rBII, senc("A", "B", lR, rBI)), "B criptează r_B^(I), dar tot cu ℓ_R."),
    m("I", 3, senc("A", "B", lR, rBI), "În I.3, B cere ℓ_I. Nicio alegere a interogării nu schimbă eticheta."),
  ], { attackerNonces: ["r_C^(I)"] }),

  /* ----- problem 8 ----- */
  "p8-attack": run("p8", "Problema 8: identitățile din mesajele 1 și 3 nu ajută", lowe, [
    ...loweStart((x, who) => aenc(who, x, A, id(who)), aenc("A", rA, rB, A)),
    m("I", 2, aenc("A", rA, rB, A), "C copiază II.2 în sesiunea cu A. A găsește r_A și ID_A."),
    m("I", 3, aenc("C", rB, A, C), "A criptează r_B pentru C, partenerul ales. Așa află C r_B."),
    m("II", 3, aenc("B", rB, A, B), "C construiește mesajul 3 pentru B. B acceptă că vorbește cu A."),
  ]),
  "p8-fixed": run("p8Fixed", "Problema 8, corectat: ID_B în mesajul 2", lowe, [
    ...loweStart((x, who) => aenc(who, x, A, id(who)), aenc("A", rA, rB, A, B)),
    m("I", 2, aenc("A", rA, rB, A, B), "A așteaptă ID_C și găsește ID_B: se oprește, r_B rămâne secret."),
  ]),

  /* ----- problem 9 ----- */
  "p9-attack": run("p9", "Problema 9: C schimbă identificatorul din clar", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(B, aenc("A", rA, rB))),
    m("I", 2, pack(C, aenc("A", rA, rB)), "C înlocuiește ID_B cu ID_C și păstrează criptotextul."),
    m("I", 3, aenc("C", rB), "A vede ID_C și r_A: trimite r_B criptat pentru C."),
    m("II", 3, aenc("B", rB), "C recriptează r_B pentru B. B acceptă."),
  ]),
  "p9-fixed": run("p9Fixed", "Problema 9, corectat: ID_B în interiorul criptotextului", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(B, aenc("A", rA, rB, B))),
    m("I", 2, pack(C, aenc("A", rA, rB, B)), "Clarul spune ID_C, criptotextul spune ID_B: A respinge."),
  ]),

  /* ----- problem 10 ----- */
  "p10-attack": run("p10", "Problema 10: un criptotext construit, unul copiat", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(aenc("A", rA, B), aenc("A", rB))),
    m("I", 2, pack(aenc("A", rA, C), aenc("A", rB)), "C construiește E_A(r_A, ID_C) cu cheia publică a lui A și copiază E_A(r_B)."),
    m("I", 3, aenc("C", rB), "A verifică separat ambele părți și trimite r_B pentru C."),
    m("II", 3, aenc("B", rB), "C recriptează r_B pentru B. B acceptă."),
  ]),
  "p10-fixed": run("p10Fixed", "Problema 10, corectat: un singur tuplu criptat", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), aenc("A", rA, rB, B)),
    m("I", 2, aenc("A", rA, rB, B), "C poate doar copia tuplul întreg. A găsește ID_B și respinge."),
  ]),

  /* ----- problem 11 ----- */
  "p11-attack": run("p11", "Problema 11: confirmarea vine prea târziu", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), aenc("A", rA, rB)),
    m("I", 2, aenc("A", rA, rB), "C copiază II.2. A verifică doar r_A."),
    m("I", 3, aenc("C", rB, A), "A trimite r_B criptat pentru C."),
    m("II", 3, aenc("B", rB, A), "C recriptează pentru B. B acceptă și trimite confirmarea."),
    m("II", 4, aenc("A", rA, rB, B), "C oprește această confirmare: conține ID_B."),
    m("I", 4, aenc("A", rA, rB, C), "C construiește o confirmare nouă cu ID_C: știe r_A și r_B."),
  ]),
  "p11-fixed": run("p11Fixed", "Problema 11, corectat: ID_B verificat înaintea mesajului 3", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), aenc("A", rA, rB, B)),
    m("I", 2, aenc("A", rA, rB, B), "A găsește ID_B, nu ID_C: nu mai trimite mesajul 3."),
  ]),

  /* ----- exam variants (ours) ----- */
  "x4-mac": roleSwitch("p4Mac", "Varianta cu MAC", (x) => mac("A", "B", x), (x) => mac("A", "B", x)),
  "x4-peer-id": roleSwitch("p4PeerId", "Varianta cu identitatea verificatorului", (x) => senc("A", "B", x, A), (x) => senc("A", "B", x, A), true),
  "x5-claimant": commonIds("p5Claimant", "Varianta cu ID_A în ambele răspunsuri", (x) => senc("A", "B", A, x)),
  "x5-sender": commonIds("p5Sender", "Varianta cu identitatea emitentului", (x) => senc("A", "B", B, x)),
  "x6-challenge-id": oracle("p6ChallengeId", "Varianta cu ID_B în interogarea lui B", senc("A", "B", rAnt), (x) => senc("A", "B", x, B), rBI, true),
  "x6-clear-id": oracle("p6ClearId", "Varianta cu ID_A în mesajul 3", senc("A", "B", rAnt), (x) => senc("A", "B", x), pack(A, rBI)),
  "x8-swapped": run("p8Swapped", "Varianta cu ID_A în față", lowe, [
    ...loweStart((x, who) => aenc(who, A, x), aenc("A", rB, rA)),
    m("I", 2, aenc("A", rB, rA)),
    m("I", 3, aenc("C", A, rB)),
    m("II", 3, aenc("B", A, rB)),
  ]),
  "x8-swapped-fixed": run("p8SwappedFixed", "Varianta cu ID_A în față, corectată", lowe, [
    ...loweStart((x, who) => aenc(who, A, x), aenc("A", rB, rA, B)),
    m("I", 2, aenc("A", rB, rA, B)),
  ]),
  "x9-after": run("p9After", "Varianta cu identificatorul după criptotext", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(aenc("A", rB, rA), B)),
    m("I", 2, pack(aenc("A", rB, rA), C)),
    m("I", 3, aenc("C", rB)),
    m("II", 3, aenc("B", rB)),
  ]),
  "x9-claimant-clear": run("p9ClaimantClear", "Varianta cu ID_A în clar și ID_B criptat", lowe, [
    ...loweStart((x, who) => pack(A, aenc(who, x)), aenc("A", rA, rB, B)),
    m("I", 2, aenc("A", rA, rB, B)),
  ]),
  "x10-three": run("p10Three", "Varianta cu trei componente", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(aenc("A", rA), aenc("A", B), aenc("A", rB))),
    m("I", 2, pack(aenc("A", rA), aenc("A", C), aenc("A", rB))),
    m("I", 3, aenc("C", rB)),
    m("II", 3, aenc("B", rB)),
  ]),
  "x10-swapped": run("p10Swapped", "Varianta cu componentele inversate", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), pack(aenc("A", rB), aenc("A", B, rA))),
    m("I", 2, pack(aenc("A", rB), aenc("A", C, rA))),
    m("I", 3, aenc("C", rB)),
    m("II", 3, aenc("B", rB)),
  ]),
  "x11-no-rb": run("p11NoRb", "Varianta cu confirmarea fără r_B", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), aenc("A", rA, rB)),
    m("I", 2, aenc("A", rA, rB)),
    m("I", 3, aenc("C", rB, A)),
    m("II", 3, aenc("B", rB, A)),
    m("II", 4, aenc("A", rA, B)),
    m("I", 4, aenc("A", rA, C)),
  ]),
  "x11-reordered": run("p11Reordered", "Varianta cu confirmarea reordonată", lowe, [
    ...loweStart((x, who) => aenc(who, x, A), aenc("A", rA, rB)),
    m("I", 2, aenc("A", rA, rB)),
    m("I", 3, aenc("C", rB, A)),
    m("II", 3, aenc("B", rB, A)),
    m("II", 4, aenc("A", rB, rA, B)),
    m("I", 4, aenc("A", rB, rA, C)),
  ]),
} satisfies Record<string, Scenario>;

export type ProblemScenarioName = keyof typeof PROBLEM_SCENARIOS;

/* ---------- problem 7 with numbers: n-bit nonces as integers ---------- */

/**
 * The compensating challenge of problem 7 for real n-bit values: B answers a
 * challenge x with E_k(f(x)) and expects E_k(g(r_B)) back. C needs f(x) = g(r_B),
 * so x = f⁻¹(g(r_B)); found by search over all n-bit values, which also shows
 * whether it is unique.
 */
export function compensating(f: (x: number) => number, g: (x: number) => number, rB: number, bits = 8): number[] {
  const target = g(rB);
  const out: number[] = [];
  for (let x = 0; x < 1 << bits; x++) if (f(x) === target) out.push(x);
  return out;
}

/** Byte helpers for the exam variants of problem 7. */
export const byte = {
  xor: (mask: number) => (x: number) => (x ^ mask) & 0xff,
  not: (x: number) => ~x & 0xff,
  rotl: (x: number, s: number) => ((x << s) | (x >> (8 - s))) & 0xff,
  hex: (x: number) => x.toString(16).toUpperCase().padStart(2, "0"),
};

/* ---------- problem 3: the Lamport verifier with named chain values ---------- */

/** The state (i, n, H = w_k) of P3, with chain values named by their index. */
export type LamportState = { i: number; n: number; H: number };
export type LamportStep = { msg: [number, number]; accepted: boolean; reason: "ok" | "exhausted" | "wrong-session" | "wrong-hash"; state: LamportState };

/**
 * P3's rule on symbolic values: accept (i′, w_j) only if n ≥ 1, i′ = i and
 * h(w_j) = w_{j+1} = H; then (i, n, H) ← (i + 1, n − 1, w_j) atomically. The
 * chain values are distinct, so h(w_j) = w_k exactly when j + 1 = k.
 */
export function lamportTrace(start: LamportState, msgs: [number, number][]): LamportStep[] {
  let s = start;
  return msgs.map(([i, j]) => {
    let reason: LamportStep["reason"] = "ok";
    if (s.n < 1) reason = "exhausted";
    else if (i !== s.i) reason = "wrong-session";
    else if (j + 1 !== s.H) reason = "wrong-hash";
    if (reason === "ok") s = { i: s.i + 1, n: s.n - 1, H: j };
    return { msg: [i, j], accepted: reason === "ok", reason, state: s };
  });
}
