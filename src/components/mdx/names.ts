/**
 * Names of the shared MDX components (ARCHITECTURE.md §3.4), kept free of
 * React imports so content:check can use it.
 *
 * Workstream A ships: Callout, Solution, Check (static), Table.
 * Workstream B adds: Example, Figure, Steps/Stepper, Scene, Math helpers, Ct,
 * and the interactive Check. Register each new component in `./index.tsx`
 * and list its name here.
 */
export const SHARED_MDX_COMPONENTS = ["Callout", "Solution", "Check", "Table"] as const;
