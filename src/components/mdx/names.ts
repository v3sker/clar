/**
 * Names of the shared MDX components (ARCHITECTURE.md §3.4), kept free of
 * React imports so content:check can use it.
 *
 * Workstream A shipped: Callout, Solution, Check (static), Table.
 * Workstream B added: Example, Figure, Stepper/Steps/Step, Scene, Ct, Num, Eq.
 * Added later: LetterGrid (#34), PhpSandbox and PhpExercise (src/components/php).
 * Register each new component in `./index.tsx` and list its name here.
 */
export const SHARED_MDX_COMPONENTS = [
  "Callout",
  "Example",
  "Solution",
  "Check",
  "Figure",
  "Stepper",
  "Steps",
  "Step",
  "Scene",
  "Ct",
  "Num",
  "Eq",
  "LetterGrid",
  "BitGrid",
  "PhpSandbox",
  "PhpExercise",
  "Table",
] as const;
