import type { Actor } from "./logic/scene";

/**
 * The cast, drawn for Clar: simple line-art figures, one colour each
 * (Alice blue, Bob green, Eva red), with a distinguishing feature so they read
 * at a glance and without colour: Alice has a bun, Bob has glasses, Eva wears
 * a hood. Colours come from theme tokens, so they follow light and dark.
 */
const COLOR: Record<Actor, string> = { alice: "var(--accent)", bob: "var(--success)", eva: "var(--danger)" };

export function Character({ actor, alert, speaking }: { actor: Actor; alert?: boolean; speaking?: boolean }) {
  const c = COLOR[actor];
  const line = { fill: "none", stroke: "var(--fg)", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 100 124" role="img" aria-label={actor} className="mx-auto block w-full max-w-[9rem] overflow-visible" data-actor={actor}>
      {/* soft ring when this actor is watching the wire */}
      {alert && <circle cx="50" cy="38" r="31" fill="none" stroke={c} strokeWidth="2" strokeDasharray="3 5" className="scene-ring" />}
      {/* body */}
      <path d="M17 122v-26a33 33 0 0 1 66 0v26Z" fill={c} fillOpacity={0.22} stroke={c} strokeWidth="2.4" strokeLinejoin="round" />
      {/* hands */}
      <path d="M27 108q-6 4-3 10M73 108q6 4 3 10" {...line} stroke={c} />
      {/* head */}
      <circle cx="50" cy="38" r="22" fill="var(--bg-elevated)" stroke="var(--fg)" strokeWidth="2.4" />
      {actor === "alice" && (
        <>
          <path d="M28.5 38c-1-14 8-22 21.5-22s22 8 21.5 22c-5-5-8-11-9-14-7 5-20 5-27 1-2 4-4 9-7 13Z" fill={c} fillOpacity={0.9} stroke="var(--fg)" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="50" cy="13" r="7" fill={c} fillOpacity={0.9} stroke="var(--fg)" strokeWidth="2.4" />
        </>
      )}
      {actor === "bob" && <path d="M28.5 36c-1-13 7-21 21.5-21s22.500 8 21.500 21c-4-6-9-8-21.500-8S32.500 30 28.500 36Z" fill={c} fillOpacity={0.9} stroke="var(--fg)" strokeWidth="2.4" strokeLinejoin="round" />}
      {actor === "eva" && (
        <>
          {/* hood: a dark cowl around the face */}
          <path d="M24 52c-5-22 3-42 26-42s31 20 26 42c-3-7-6-10-10-12-8-6-24-6-32 0-4 2-7 5-10 12Z" fill={c} fillOpacity={0.9} stroke="var(--fg)" strokeWidth="2.4" strokeLinejoin="round" />
        </>
      )}
      {/* face */}
      {actor === "eva" ? (
        <>
          <path d="M39 40h8M53 40h8" {...line} strokeWidth={2.6} />
        </>
      ) : (
        <>
          <circle cx="42" cy="41" r="2.2" fill="var(--fg)" />
          <circle cx="58" cy="41" r="2.2" fill="var(--fg)" />
        </>
      )}
      {actor === "bob" && (
        <path d="M34 41a7.500 7.500 0 1 0 15 0 7.500 7.500 0 1 0-15 0M51 41a7.500 7.500 0 1 0 15 0 7.500 7.500 0 1 0-15 0M49 41h2" {...line} strokeWidth={1.8} />
      )}
      {speaking ? (
        <ellipse cx="50" cy="52" rx="4" ry="3.2" fill="var(--fg)" />
      ) : actor === "eva" ? (
        <path d="M44 52q6 3 12 0" {...line} strokeWidth={2} />
      ) : (
        <path d="M44 51q6 4 12 0" {...line} strokeWidth={2} />
      )}
    </svg>
  );
}
