/**
 * Program traces shown by `<CodeTrace>`: which line runs, what the variables
 * hold afterwards and what has been printed. Each trace is computed here and
 * compared in trace.test.ts with what PHP itself prints for the same code.
 */
export type TraceStep = { line: number; vars: Record<string, string>; output: string; note: string };
export type Trace = { code: string; steps: TraceStep[] };

const show = (v: unknown) => (typeof v === "string" ? `"${v}"` : String(v));
const snapshot = (vars: Record<string, unknown>) => Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== undefined).map(([k, v]) => [`$${k}`, show(v)]));

function whileLoop(): Trace {
  const code = '$i = 1;\nwhile ($i <= 3) {\n    echo "Produs $i ";\n    $i++;\n}';
  const steps: TraceStep[] = [];
  let i = 1;
  let output = "";
  steps.push({ line: 1, vars: snapshot({ i }), output, note: "Contorul pornește de la 1." });
  while (i <= 3) {
    steps.push({ line: 2, vars: snapshot({ i }), output, note: `${i} <= 3 este true, deci blocul se execută.` });
    output += `Produs ${i} `;
    steps.push({ line: 3, vars: snapshot({ i }), output, note: `Se afișează „Produs ${i}”.` });
    i++;
    steps.push({ line: 4, vars: snapshot({ i }), output, note: `Contorul crește la ${i}.` });
  }
  steps.push({ line: 2, vars: snapshot({ i }), output, note: `${i} <= 3 este false, iar ciclul se oprește.` });
  return { code, steps };
}

function accumulator(): Trace {
  const code = '$suma = 0;\nfor ($i = 1; $i <= 4; $i++) {\n    $suma += $i;\n}\necho "Suma: $suma";';
  const steps: TraceStep[] = [];
  let suma = 0;
  steps.push({ line: 1, vars: snapshot({ suma }), output: "", note: "Acumulatorul pornește de la 0, înaintea ciclului." });
  let i = 1;
  for (; i <= 4; i++) {
    steps.push({ line: 2, vars: snapshot({ suma, i }), output: "", note: `${i} <= 4 este true.` });
    const before = suma;
    suma += i;
    steps.push({ line: 3, vars: snapshot({ suma, i }), output: "", note: `${before} + ${i} = ${suma}` });
  }
  steps.push({ line: 2, vars: snapshot({ suma, i }), output: "", note: `${i} <= 4 este false: ciclul se încheie.` });
  steps.push({ line: 5, vars: snapshot({ suma, i }), output: `Suma: ${suma}`, note: "Se afișează rezultatul final." });
  return { code, steps };
}

export const REGIONS: [string, string][] = [["Centru", "Chișinău"], ["Nord", "Bălți"], ["Sud", "Comrat"]];

function foreachLoop(): Trace {
  const code = `$orase = [\n${REGIONS.map(([k, v]) => `    "${k}" => "${v}",`).join("\n")}\n];\nforeach ($orase as $regiune => $oras) {\n    echo "$regiune: $oras; ";\n}`;
  const steps: TraceStep[] = [{ line: 1, vars: {}, output: "", note: "Tabloul are trei perechi cheie–valoare." }];
  let output = "";
  let last: Record<string, unknown> = {};
  for (const [regiune, oras] of REGIONS) {
    last = { regiune, oras };
    steps.push({ line: 6, vars: snapshot(last), output, note: `Perechea curentă: ${regiune} => ${oras}.` });
    output += `${regiune}: ${oras}; `;
    steps.push({ line: 7, vars: snapshot(last), output, note: "Se afișează cheia și valoarea." });
  }
  steps.push({ line: 6, vars: snapshot(last), output, note: "Nu mai sunt perechi: ciclul se oprește." });
  return { code, steps };
}

export const TRACES = { while: whileLoop(), accumulator: accumulator(), foreach: foreachLoop() };
export type TraceName = keyof typeof TRACES;

/** The shop order of Tema 1, slides 67–69. */
export function order(price: number, quantity: number) {
  const subtotal = price * quantity;
  const percent = subtotal >= 300 ? 10 : 0;
  const discount = (subtotal * percent) / 100;
  const afterDiscount = subtotal - discount;
  const delivery = afterDiscount >= 500 ? 0 : 50;
  return { subtotal, percent, discount, afterDiscount, delivery, total: afterDiscount + delivery };
}
