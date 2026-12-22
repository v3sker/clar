import type { ReactNode } from "react";
import { Step, Stepper } from "@/components/mdx/Stepper";

/**
 * The browser and the server, what each one holds, and the message travelling
 * between them. One picture for requests, redirects, sessions and CSRF.
 */
type Actor = { name: string; holds?: string[]; active?: boolean };

function Box({ actor, kind }: { actor: Actor; kind: "browser" | "server" | "other" }) {
  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-md)] border bg-bg-elevated transition-shadow ${actor.active ? "border-accent shadow-[0_0_0_3px_var(--accent-soft)]" : "border-separator-strong"}`}>
      <div className="flex items-center gap-2 border-b border-separator bg-bg-sunken px-3 py-2">
        <ActorIcon kind={kind} />
        <span className="text-[0.8125rem] font-semibold">{actor.name}</span>
      </div>
      <ul className="flex min-h-16 list-none [&>li]:!mt-0 flex-col gap-1.5 !p-2.5">
        {(actor.holds ?? []).map((h) => (
          <li key={h} className="rounded-[var(--radius-sm)] bg-accent-soft px-2 py-1 font-mono text-[0.75rem] leading-snug wrap-anywhere">
            {h}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ActorIcon({ kind }: { kind: "browser" | "server" | "other" }) {
  return (
    <svg viewBox="0 0 20 20" width="18" aria-hidden fill="none" stroke={kind === "other" ? "var(--danger)" : "var(--accent)"} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      {kind === "server" ? (
        <>
          <rect x="3" y="3" width="14" height="6" rx="1.5" />
          <rect x="3" y="11" width="14" height="6" rx="1.5" />
          <path d="M6 6h.01M6 14h.01M10 6h4M10 14h4" />
        </>
      ) : (
        <>
          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
          <path d="M2.5 7.5h15M5 5.5h.01M7.2 5.5h.01" />
        </>
      )}
    </svg>
  );
}

function Message({ direction, lines, tone = "accent" }: { direction: "right" | "left"; lines: string[]; tone?: "accent" | "danger" | "success" }) {
  const color = `var(--${tone})`;
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1.5">
      <div className="max-w-full rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-center font-mono text-[0.75rem] leading-snug wrap-anywhere" style={{ borderColor: color }}>
        {lines.map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
      {/* Side by side the message travels across; stacked on a phone it travels down or up. */}
      <svg viewBox="0 0 12 28" aria-hidden className={`h-7 w-3 sm:hidden ${direction === "left" ? "rotate-180" : ""}`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2v23M1.5 20 6 25.5l4.5-5.5" />
      </svg>
      <svg viewBox="0 0 120 12" aria-hidden className="h-3 w-full max-w-40 max-sm:hidden" style={direction === "left" ? { transform: "scaleX(-1)" } : undefined} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 6h114M110 1.5 116 6l-6 4.5" />
      </svg>
    </div>
  );
}

export type WireStep = {
  title: string;
  text: string;
  browser?: string[];
  server?: string[];
  /** Who acts when nothing travels. */
  acts?: "browser" | "server";
  to?: "server" | "browser";
  message?: string[];
  tone?: "accent" | "danger" | "success";
  /** Name shown instead of „Browser” (for example another site's page). */
  left?: string;
};

export function WirePicture({ step }: { step: WireStep }) {
  return (
    <div className="grid w-full items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
      <Box kind="browser" actor={{ name: step.left ?? "Browser", holds: step.browser, active: step.acts === "browser" || step.to === "browser" }} />
      {step.message ? <Message direction={step.to === "browser" ? "left" : "right"} lines={step.message} tone={step.tone} /> : <div aria-hidden className="max-sm:hidden" />}
      <Box kind="server" actor={{ name: "Server", holds: step.server, active: step.acts === "server" || step.to === "server" }} />
    </div>
  );
}

export function WireStepper({ title, steps }: { title: string; steps: WireStep[] }): ReactNode {
  return (
    <Stepper title={title} interval={2600}>
      {steps.map((s) => (
        <Step key={s.title} title={s.title} visual={<WirePicture step={s} />}>
          {s.text}
        </Step>
      ))}
    </Stepper>
  );
}
