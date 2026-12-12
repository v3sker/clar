/**
 * Lamport one-time passwords (slides "Protocoale de autentificare", 25–33):
 * a real hash chain over SHA-256 and the verifier's state machine.
 *
 *   w_0 = p ‖ r,  w_j = h(w_{j−1})           (the slides write h^j(p ‖ r))
 *   verifier state  T[ID] = (i, n, H),  H = w_{n+1}
 *   session i sends (ID, i, p_i = w_n)       with n = nMax − i
 */
import { sha256, toHex } from "../sha256";

/** [w_0, w_1, …, w_length]: w_0 is p ‖ r, every next value is the hash of the one before. */
export function chain(p: string, r: string, length: number): Uint8Array[] {
  const out: Uint8Array[] = [new TextEncoder().encode(p + r)];
  for (let j = 1; j <= length; j++) out.push(sha256(out[j - 1]));
  return out;
}

/** h^times(x): apply SHA-256 `times` times (0 returns x). */
export function hashTimes(x: Uint8Array, times: number): Uint8Array {
  let v = x;
  for (let k = 0; k < times; k++) v = sha256(v);
  return v;
}

/** First 8 hex digits of a chain value, for display only; the protocol compares all 256 bits. */
export const short = (v: Uint8Array) => toHex(v).slice(0, 8);

export type VerifierState = {
  id: string;
  nMax: number;
  /** Number of the next session. */
  i: number;
  /** Position of the value the claimant must send next. */
  n: number;
  /** The last accepted value: w_{n+1}. */
  H: Uint8Array;
};

export type Message = { id: string; i: number; pi: Uint8Array };

export type Reason = "ok" | "exhausted" | "wrong-id" | "wrong-session" | "wrong-hash";

/** Initialisation (slides 26–27): i = 1, n = nMax − 1, H = h^{n+1}(p ‖ r). */
export function init(id: string, p: string, r: string, nMax: number): VerifierState {
  if (!Number.isInteger(nMax) || nMax < 2) throw new RangeError("nMax must be an integer ≥ 2");
  const n = nMax - 1;
  return { id, nMax, i: 1, n, H: chain(p, r, n + 1)[n + 1] };
}

/** The claimant's answer to the counter n (slide 29): p_i = h^n(p ‖ r). */
export function claim(id: string, p: string, r: string, i: number, n: number): Message {
  return { id, i, pi: chain(p, r, n)[n] };
}

const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, k) => x === b[k]);

/**
 * The verifier of slide 30. Accepts only if the session number is the expected
 * one and h(p_i) = H; then i ← i + 1, H ← p_i, n ← nMax − i in one step.
 * A rejected message leaves the state unchanged.
 */
export function verify(state: VerifierState, msg: Message): { accepted: boolean; reason: Reason; state: VerifierState } {
  const reject = (reason: Reason) => ({ accepted: false, reason, state });
  if (state.n < 1) return reject("exhausted");
  if (msg.id !== state.id) return reject("wrong-id");
  if (msg.i !== state.i) return reject("wrong-session");
  if (!equal(sha256(msg.pi), state.H)) return reject("wrong-hash");
  const i = state.i + 1;
  return { accepted: true, reason: "ok", state: { ...state, i, H: msg.pi, n: state.nMax - i } };
}
