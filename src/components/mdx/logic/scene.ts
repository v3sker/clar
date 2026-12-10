/** Pure logic behind <Scene>: the cast, relabeling, layout and frames. */

export const ACTORS = ["alice", "bob", "eva"] as const;
export type Actor = (typeof ACTORS)[number];

export const DEFAULT_NAMES: Record<Actor, string> = { alice: "Alice", bob: "Bob", eva: "Eva" };

export type Beat = {
  /** Narration under the stage; also the accessible description of the frame. */
  caption: string;
  /** Speech bubble above one actor. */
  say?: { who: Actor; text: string };
  /** A message (envelope) travelling from one actor to another. */
  send?: { from: Actor; to: Actor; label?: string; sealed?: boolean; seenBy?: Actor };
  /** Everyone not listed is dimmed. Omit to show everyone equally. */
  focus?: Actor[];
};

/** Relabeling: `{ bob: "Serverul" }` keeps the character, changes the name shown. */
export function resolveNames(names?: Partial<Record<Actor, string>>): Record<Actor, string> {
  const out = { ...DEFAULT_NAMES };
  for (const a of ACTORS) if (names?.[a]?.trim()) out[a] = names[a]!.trim();
  return out;
}

/** The cast: explicit list, or the actors mentioned in the beats (in cast order). */
export function castOf(beats: Beat[], explicit?: Actor[]): Actor[] {
  const used = new Set<Actor>(explicit ?? []);
  if (!explicit) {
    for (const b of beats) {
      if (b.say) used.add(b.say.who);
      if (b.send) {
        used.add(b.send.from);
        used.add(b.send.to);
        if (b.send.seenBy) used.add(b.send.seenBy);
      }
      for (const f of b.focus ?? []) used.add(f);
    }
  }
  // Stage order: Alice left, Eva between (she sits on the wire), Bob right.
  const order: Actor[] = ["alice", "eva", "bob"];
  const cast = order.filter((a) => used.has(a));
  return cast.length > 0 ? cast : ["alice", "bob"];
}

/** Horizontal centre of each actor, in percent of the stage width. */
export function layout(cast: Actor[]): Record<Actor, number> {
  const xs = cast.length === 1 ? [50] : cast.length === 2 ? [18, 82] : [14, 50, 86];
  const out = { alice: 50, bob: 50, eva: 50 } as Record<Actor, number>;
  cast.forEach((a, i) => (out[a] = xs[i]));
  return out;
}

/** Bubble box: left edge and tail offset (both in percent of the stage), clamped inside it. */
export function bubbleBox(centre: number, width = 54): { left: number; width: number; tail: number } {
  const left = Math.min(100 - 2 - width, Math.max(2, centre - width / 2));
  return { left, width, tail: Math.min(92, Math.max(8, ((centre - left) / width) * 100)) };
}

/** How far from a character's centre an envelope starts and stops, in percent of the stage, so it never covers a head. */
export const ENVELOPE_GAP = 11;

/**
 * The envelope's route, in percent of the stage width. It leaves beside the
 * sender and stops beside the receiver (never on top of a head). When the
 * watcher (`seenBy`) stands between them, `via` is the point above the watcher
 * where the envelope pauses so the reader sees who reads it. A static frame
 * parks the envelope at `mid` (or `via`).
 */
export function envelopeSpan(
  xs: Record<Actor, number>,
  send: NonNullable<Beat["send"]>,
): { from: number; to: number; mid: number; via: number | null } {
  const a = xs[send.from];
  const b = xs[send.to];
  const dir = b >= a ? 1 : -1;
  const gap = Math.min(ENVELOPE_GAP, Math.abs(b - a) / 3);
  const from = a + dir * gap;
  const to = b - dir * gap;
  const w = send.seenBy && send.seenBy !== send.from && send.seenBy !== send.to ? xs[send.seenBy] : null;
  const via = w !== null && (w - a) * (w - b) < 0 ? w : null;
  return { from, to, mid: via ?? (from + to) / 2, via };
}

/** Beats that reference an actor missing from an explicit cast (for content authors' typos). */
export function beatsOutsideCast(beats: Beat[], cast: Actor[]): number[] {
  const inCast = new Set(cast);
  const bad: number[] = [];
  beats.forEach((b, i) => {
    const used = [b.say?.who, b.send?.from, b.send?.to, b.send?.seenBy].filter((a): a is Actor => !!a);
    if (used.some((a) => !inCast.has(a))) bad.push(i);
  });
  return bad;
}

/** Animation lengths, kept in step with the keyframes in globals.css. */
export const FLY_MS = 1100;
export const FLY_VIA_MS = 2200;
export const POP_MS = 320;
/** Catch-up playback: steps the reader skipped run at this fraction of their speed. */
export const FAST = 0.35;
/** Pause after each fast step, so the reader can tell the steps apart. */
export const FAST_HOLD_MS = 250;

/** When the watcher's note appears: as the envelope reaches them (mid-flight if they stand between). */
export function seenDelayMs(via: number | null): number {
  return via != null ? Math.round(FLY_VIA_MS * 0.4) : FLY_MS;
}

/** How long a beat's animation runs at normal speed, in ms. */
export function beatMs(beat: Beat, cast: Actor[]): number {
  let end = beat.say ? POP_MS : 0;
  if (beat.send) {
    const { via } = envelopeSpan(layout(cast), beat.send);
    end = Math.max(end, via != null ? FLY_VIA_MS : FLY_MS);
    if (beat.send.seenBy) end = Math.max(end, seenDelayMs(via) + POP_MS);
  }
  return end;
}

/** How long a skipped beat stays on screen during fast catch-up. */
export function fastBeatMs(beat: Beat, cast: Actor[]): number {
  return Math.round(beatMs(beat, cast) * FAST) + FAST_HOLD_MS;
}

/**
 * Steps to replay quickly before jumping to `target`, given the last step the
 * reader has already seen played (`played`, −1 for none): every step in
 * between, so the story is never skipped. Going back, or to the next step, needs none.
 */
export function catchUpSteps(played: number, target: number): number[] {
  const out: number[] = [];
  for (let n = Math.max(0, played + 1); n < target; n++) out.push(n);
  return out;
}
