import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { euclid } from "@/components/mdx/demo/euclid";

/**
 * Showcase instrument: the pattern a course follows. A pure, tested function
 * computes the steps; this component only maps them to <Stepper> data.
 */
export function EuclidDemo({ a, b }: { a: number; b: number }) {
  const { steps } = euclid(a, b);
  const data: StepData[] = steps.map((s) => ({
    title: `${s.a} = ${s.q}·${s.b} + ${s.r}`,
    detail: s.r === 0 ? `Restul este 0, deci algoritmul se oprește: cmmdc este ${s.b}.` : `Împarți ${s.a} la ${s.b}; restul ${s.r} devine următorul împărțitor.`,
    values: { a: s.a, b: s.b, q: s.q, r: s.r },
  }));
  return <Stepper title={`Algoritmul lui Euclid pentru ${a} și ${b}`} steps={data} columns={["a", "b", "q", "r"]} />;
}
