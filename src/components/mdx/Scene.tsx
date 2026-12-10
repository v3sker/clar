"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ControlButton, IconBack, IconForward, IconPause, IconPlay, IconReplay } from "./PlayerControls";
import { Character } from "./SceneCharacters";
import { bubbleBox, castOf, envelopeSpan, layout, resolveNames, type Actor, type Beat } from "./logic/scene";
import { clampIndex, playTick, stepBy } from "./logic/stepper";

export type SceneProps = {
  /** The story, one beat per frame. */
  beats: Beat[];
  /** Relabel characters: `{ bob: "Serverul" }` keeps Bob's drawing, shows "Serverul". */
  names?: Partial<Record<Actor, string>>;
  /** Who is on stage; default: whoever the beats mention. */
  cast?: Actor[];
  /** Milliseconds per beat while playing. */
  interval?: number;
  /** Heading above the stage, also the accessible name. */
  title?: string;
};

/** Padlock for sealed (encrypted) messages. */
function Lock() {
  return (
    <svg viewBox="0 0 12 14" aria-hidden className="size-3.5 shrink-0">
      <rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="currentColor" />
      <path d="M3.6 6V4.4a2.4 2.4 0 0 1 4.8 0V6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Envelope({ label, sealed }: { label?: string; sealed?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-1 rounded-[0.45rem] border border-separator-strong bg-bg-elevated px-2 py-1 text-fg shadow-[var(--shadow-md)]">
        <svg viewBox="0 0 20 14" aria-hidden className="h-3.5 w-5 shrink-0 text-fg-muted">
          <rect x="1" y="1" width="18" height="12" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="m1.8 2.4 8.2 6.2 8.2-6.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        {sealed && <Lock />}
        {label && <span className="font-mono text-[0.75rem] leading-tight break-words">{label}</span>}
      </div>
    </div>
  );
}

/** What the watcher reads off the wire: the label as it travels (ciphertext when sealed). */
function Seen({ who, label, sealed }: { who: string; label?: string; sealed?: boolean }) {
  return (
    <div className="rounded-[var(--radius-sm)] border border-dashed border-danger bg-bg-elevated px-2 py-1 text-center text-[0.7rem] leading-tight text-fg shadow-[var(--shadow-sm)] sm:text-[0.75rem]">
      <span className="block font-semibold text-danger">{who} vede:</span>
      <span className="inline-flex items-center gap-1 font-mono break-all">
        {sealed && <Lock />}
        {label ?? "un mesaj"}
      </span>
    </div>
  );
}

/** How a frame is drawn: `live` animates, `waiting` holds the start (not on screen yet), `static` parks everything. */
type Phase = "live" | "waiting" | "static";

/** Flight times, kept in step with the keyframes in globals.css. */
const FLY_MS = 1100;
const FLY_VIA_MS = 2200;

/** One frame. */
function Stage({ beat, cast, names, phase }: { beat: Beat; cast: Actor[]; names: Record<Actor, string>; phase: Phase }) {
  const xs = layout(cast);
  const send = beat.send;
  const span = send ? envelopeSpan(xs, send) : null;
  const bubble = beat.say ? bubbleBox(xs[beat.say.who]) : null;
  const dim = (a: Actor) => !!beat.focus && !beat.focus.includes(a);
  const live = phase === "live";
  const envLeft = !span ? 0 : phase === "static" ? span.mid : phase === "waiting" ? span.from : span.to;
  // The watcher's note appears when the envelope reaches them: mid-flight above a watcher in between, else on arrival.
  const seenDelay = span?.via != null ? Math.round(FLY_VIA_MS * 0.4) : FLY_MS;
  const watcher = send?.seenBy;

  return (
    <div data-scene-stage className="relative aspect-[1.45/1] w-full overflow-hidden rounded-[var(--radius-md)] bg-bg-sunken sm:aspect-[2/1]">
      {/* ground line */}
      <div className="absolute inset-x-[4%] bottom-[11%] h-px bg-separator-strong" />

      {span && (
        <>
          <div
            aria-hidden
            className="absolute top-[41%] h-px border-t border-dashed border-separator-strong"
            style={{ left: `${Math.min(span.from, span.to)}%`, width: `${Math.abs(span.to - span.from)}%` }}
          />
          <div
            className={`absolute top-[41%] z-10 flex w-max max-w-[30%] -translate-x-1/2 -translate-y-1/2 justify-center ${live ? (span.via != null ? "scene-fly-via" : "scene-fly") : ""}`}
            style={{ left: `${envLeft}%`, "--x0": `${span.from}%`, "--xv": `${span.via ?? span.mid}%`, "--x1": `${span.to}%` } as CSSProperties}
          >
            <Envelope label={send!.label} sealed={send!.sealed} />
          </div>
        </>
      )}

      {watcher && phase !== "waiting" && (
        <div
          className={`absolute top-[6%] z-20 w-max max-w-[34%] -translate-x-1/2 ${live ? "scene-pop" : ""}`}
          style={{ left: `${Math.min(83, Math.max(17, xs[watcher]))}%`, animationDelay: live ? `${seenDelay}ms` : undefined } as CSSProperties}
        >
          <Seen who={names[watcher]} label={send!.label} sealed={send!.sealed} />
        </div>
      )}

      {cast.map((a) => (
        <div
          key={a}
          className={`absolute bottom-[3%] w-[22%] -translate-x-1/2 transition-opacity duration-300 ${dim(a) ? "opacity-45" : ""}`}
          style={{ left: `${xs[a]}%` }}
        >
          <Character actor={a} alert={watcher === a} speaking={beat.say?.who === a} />
          <p className="text-caption -mt-0.5 text-center font-semibold text-fg">{names[a]}</p>
        </div>
      ))}

      {beat.say && bubble && phase !== "waiting" && (
        <div
          className={`absolute top-[3%] z-20 ${live ? "scene-pop" : ""}`}
          style={{ left: `${bubble.left}%`, width: `${bubble.width}%`, "--tail": `${bubble.tail}%` } as CSSProperties}
        >
          <p className="scene-bubble rounded-[var(--radius-md)] bg-bg-elevated px-3 py-2 text-[0.8125rem] leading-snug shadow-[var(--shadow-md)] sm:text-[0.9rem]">
            <span className="font-semibold">{names[beat.say.who]}: </span>
            {beat.say.text}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Short animated story with the fixed cast Alice / Bob / Eva, driven by a list
 * of beats. Live mode has play / previous / next and dots; with reduced motion
 * (and in print) it becomes a row of static frames, one per beat.
 */
export function Scene({ beats, names, cast: castProp, interval = 4200, title }: SceneProps) {
  const cast = useMemo(() => castOf(beats, castProp), [beats, castProp]);
  const label = useMemo(() => resolveNames(names), [names]);
  const count = beats.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const i = clampIndex(index, count);

  // Animate only once the stage is on screen, and replay the current beat each
  // time the reader scrolls back to it; otherwise the first beat plays unseen
  // while the page loads.
  const stageRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          setVisit((v) => v + 1);
        } else {
          setInView(false);
          setPlaying(false);
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      const { index: next, done } = playTick(i, count);
      setIndex(next);
      if (done) setPlaying(false);
    }, interval);
    return () => clearTimeout(t);
  }, [playing, i, count, interval]);

  const go = useCallback((n: number) => {
    setPlaying(false);
    setIndex(n);
  }, []);
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (i >= count - 1) setIndex(0);
    setPlaying(true);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") go(stepBy(i, count, 1));
    else if (e.key === "ArrowLeft") go(stepBy(i, count, -1));
    else if (e.key === " " && (e.target as HTMLElement).tagName !== "BUTTON") toggle();
    else return;
    e.preventDefault();
  };

  if (count === 0) return null;
  const beat = beats[i];

  return (
    <figure data-scene className="not-prose my-7 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-3 shadow-[var(--shadow-sm)] sm:p-4">
      {title && <p className="text-headline px-2 pt-1 pb-3">{title}</p>}

      {/* Live: animated, one beat at a time. Hidden for reduced motion and print. */}
      <div role="group" aria-label={title ?? "Poveste"} tabIndex={0} onKeyDown={onKeyDown} className="scene-live motion-reduce:hidden print:hidden">
        <div ref={stageRef}>
          <Stage key={`${i}-${visit}`} beat={beat} cast={cast} names={label} phase={inView ? "live" : "waiting"} />
        </div>
        <p aria-live="polite" className="mt-3 min-h-[3.2em] px-2 text-[1rem] leading-relaxed">
          <span className="text-caption mb-0.5 block font-medium text-fg-muted tabular-nums">
            Pasul {i + 1} din {count}
          </span>
          {beat.caption}
        </p>
        <div className="mt-2 flex items-center gap-3 px-1">
          <ControlButton label="Scena anterioară" onClick={() => go(stepBy(i, count, -1))} disabled={i === 0}>
            <IconBack />
          </ControlButton>
          <ControlButton label={playing ? "Pauză" : i >= count - 1 ? "Reia povestea" : "Redă"} onClick={toggle} primary>
            {playing ? <IconPause /> : i >= count - 1 ? <IconReplay /> : <IconPlay />}
          </ControlButton>
          <ControlButton label="Scena următoare" onClick={() => go(stepBy(i, count, 1))} disabled={i >= count - 1}>
            <IconForward />
          </ControlButton>
          <div className="ml-auto flex items-center gap-1" role="tablist" aria-label="Scene">
            {beats.map((_, n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={n === i}
                aria-label={`Scena ${n + 1} din ${count}`}
                onClick={() => go(n)}
                className="group flex size-6 items-center justify-center max-sm:size-8"
              >
                <span
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-[var(--ease-spring)] ${
                    n === i ? "w-5 bg-accent" : "w-1.5 bg-separator-strong group-hover:bg-fg-subtle"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Static frames: reduced motion and print. */}
      <ol className="scene-static hidden list-none gap-4 pl-0 motion-reduce:grid print:grid sm:grid-cols-2">
        {beats.map((b, n) => (
          <li key={n} className="break-inside-avoid">
            <Stage beat={b} cast={cast} names={label} phase="static" />
            <p className="mt-2 text-[0.95rem] leading-snug">
              <span className="font-semibold tabular-nums">{n + 1}. </span>
              {b.caption}
            </p>
          </li>
        ))}
      </ol>
    </figure>
  );
}
