/**
 * Module 5 (public-key), lessons rsa-oaep and miller-rabin. Every value comes
 * from ../lib/pk/oaep and ../lib/pk/miller-rabin (tested); these components
 * only lay them out.
 */
import type { ReactNode } from "react";
import { BitGrid, type BitRow } from "@/components/mdx/BitGrid";
import type { SpanInput } from "@/components/mdx/logic/bitgrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { fromHex, H4, i2osp, mgf1Trace, oaepDecode, oaepEncode, os2ip, rsaOaepEncrypt, TOY_KEY } from "../lib/pk/oaep";
import { modPow } from "../lib/pk/arith";
import { millerRabinTrace, type MillerRabinTrace } from "../lib/pk/miller-rabin";
import { toHex } from "../lib/sha256";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const sup = (n: number | bigint) => [...String(n)].map((d) => SUP[+d]).join("");

/* ---------- OAEP on the toy key: k = 16, 4-byte hash ---------- */

const K = 16;
const toyOpts = { k: K, hash: H4 };
/** Hex in groups of 4 bytes, so long values can wrap on a phone. */
const hex4 = (b: Uint8Array) => toHex(b).replace(/(.{8})(?=.)/g, "$1 ");
const bytes = (n: number) => (n === 1 ? "1 octet" : `${n} octeți`);

const Grid = ({ rows, spans }: { rows: BitRow[]; spans?: SpanInput[] }) => <BitGrid format="hex" group={4} wrap={rows.some((r) => r.value.length >= 2 * K) ? K / 2 : undefined} rows={rows} spans={spans} />;

/** EME-OAEP encoding, then RSA, on the toy key. `message` is ASCII, `seed` is hex. */
export function OaepEncodeSteps({ message = "DA", seed = "5a17c0de", title }: { message?: string; seed?: string; title?: string }) {
  const t = oaepEncode(new TextEncoder().encode(message), fromHex(seed), toyOpts);
  const h = H4.hLen;
  const at = h + t.PS.length;
  const m = os2ip(t.EM);
  const C = rsaOaepEncrypt(t.M, t.seed, TOY_KEY, { hash: H4 });
  const v = (b: Uint8Array) => ({ octeți: b.length, valoare: hex4(b) });
  const steps: StepData[] = [
    {
      title: "lHash = Hash(L)",
      values: v(t.lHash),
      detail: "Eticheta L lipsește, deci se calculează hash-ul șirului vid. Destinatarul îl va recalcula și îl va compara.",
      visual: <Grid rows={[{ label: "lHash", value: toHex(t.lHash) }]} />,
    },
    {
      title: "DB = lHash ‖ PS ‖ 01 ‖ M",
      values: v(t.DB),
      detail: `PS are k − mLen − 2hLen − 2 = ${K} − ${t.M.length} − ${2 * h} − 2 = ${bytes(t.PS.length)} 00. Octetul 01 arată unde începe mesajul „${message}” = ${toHex(t.M)}.`,
      visual: (
        <Grid
          rows={[{ label: "DB", value: toHex(t.DB), highlight: `${at + 1}-${t.DB.length - 1}` }]}
          spans={[
            { range: `0-${h - 1}`, label: "lHash" },
            ...(t.PS.length ? [{ range: `${h}-${at - 1}`, label: "PS" }] : []),
            { range: `${at + 1}-${t.DB.length - 1}`, label: "M" },
          ]}
        />
      ),
    },
    {
      title: "seed, ales aleator",
      values: v(t.seed),
      detail: `${bytes(h)} aleatori, noi la fiecare criptare. Aici sunt fixați ca să poți urmări calculul.`,
      visual: <Grid rows={[{ label: "seed", value: toHex(t.seed), tone: "note", highlight: `0-${h - 1}` }]} />,
    },
    {
      title: "dbMask = MGF1(seed, k − hLen − 1)",
      values: v(t.dbMask),
      detail: `Din ${bytes(h)} de seed, MGF1 produce o mască de ${bytes(t.dbMask.length)}, cât DB.`,
      visual: <Grid rows={[{ label: "dbMask", value: toHex(t.dbMask), tone: "note", highlight: `0-${t.dbMask.length - 1}` }]} />,
    },
    {
      title: "maskedDB = DB ⊕ dbMask",
      values: v(t.maskedDB),
      detail: "Structura regulată a lui DB dispare. În locul zerourilor din PS se vede chiar masca.",
      visual: (
        <Grid
          rows={[
            { label: "DB", value: toHex(t.DB) },
            { label: "dbMask", value: toHex(t.dbMask), op: "xor", tone: "note" },
            { label: "maskedDB", value: toHex(t.maskedDB), result: true },
          ]}
        />
      ),
    },
    {
      title: "seedMask = MGF1(maskedDB, hLen)",
      values: v(t.seedMask),
      detail: "Acum invers: din blocul mascat se obține o mască scurtă pentru seed.",
      visual: <Grid rows={[{ label: "seedMask", value: toHex(t.seedMask), tone: "note", highlight: `0-${h - 1}` }]} />,
    },
    {
      title: "maskedSeed = seed ⊕ seedMask",
      values: v(t.maskedSeed),
      detail: "Nici seed-ul nu pleacă în clar.",
      visual: (
        <Grid
          rows={[
            { label: "seed", value: toHex(t.seed) },
            { label: "seedMask", value: toHex(t.seedMask), op: "xor", tone: "note" },
            { label: "maskedSeed", value: toHex(t.maskedSeed), result: true },
          ]}
        />
      ),
    },
    {
      title: "EM = 00 ‖ maskedSeed ‖ maskedDB",
      values: v(t.EM),
      detail: `Blocul codificat are exact k = ${bytes(K)}. Primul octet, 00, ține numărul sub n.`,
      visual: (
        <Grid
          rows={[{ label: "EM", value: toHex(t.EM), highlight: "0" }]}
          spans={[
            { range: `1-${h}`, label: "maskedSeed" },
            { range: `${h + 1}-${K - 1}`, label: "maskedDB" },
          ]}
        />
      ),
    },
    {
      title: "C = I2OSP(OS2IP(EM)ᵉ mod n, k)",
      values: v(C),
      detail: (
        <p>
          EM, citit ca număr, este m = <span className="break-all">{String(m)}</span>. Abia acum intră RSA: c = m{sup(TOY_KEY.e)} mod n, scris înapoi pe {bytes(K)}.
        </p>
      ),
      visual: (
        <Grid
          rows={[
            { label: "EM", value: toHex(t.EM) },
            { label: "n", value: toHex(i2osp(TOY_KEY.n, K)) },
            { label: "C", value: toHex(C), tone: "accent", highlight: `0-${K - 1}`, result: true },
          ]}
        />
      ),
    },
  ];
  return <Stepper title={title ?? `OAEP pas cu pas: M = „${message}”, k = ${K}, hLen = ${h}`} steps={steps} columns={["valoare"]} />;
}

/** RSA decryption and EME-OAEP decoding of a ciphertext (hex) for the toy key. */
export function OaepDecodeSteps({ c, title }: { c: string; title?: string }) {
  const EM = i2osp(modPow(os2ip(fromHex(c)), TOY_KEY.d, TOY_KEY.n), K);
  const t = oaepDecode(EM, toyOpts);
  if (!t) throw new Error(`<OaepDecodeSteps c="${c}">: not a valid ciphertext for the toy key`);
  const h = H4.hLen;
  const at = h + t.PS.length;
  const text = new TextDecoder().decode(t.M);
  const steps: StepData[] = [
    {
      title: "EM = I2OSP(cᵈ mod n, k)",
      values: { valoare: hex4(EM) },
      detail: "Cheia privată d anulează exponentul e. Blocul se taie în Y (un octet), maskedSeed (hLen octeți) și maskedDB (restul).",
      visual: (
        <Grid
          rows={[
            { label: "C", value: c },
            { label: "EM", value: toHex(EM), result: true, highlight: "0" },
          ]}
          spans={[
            { range: `1-${h}`, label: "maskedSeed" },
            { range: `${h + 1}-${K - 1}`, label: "maskedDB" },
          ]}
        />
      ),
    },
    {
      title: "seed = maskedSeed ⊕ MGF1(maskedDB, hLen)",
      values: { valoare: hex4(t.seed) },
      detail: "maskedDB se citește direct din EM, deci masca seed-ului se poate recalcula prima.",
      visual: (
        <Grid
          rows={[
            { label: "maskedSeed", value: toHex(t.maskedSeed) },
            { label: "seedMask", value: toHex(t.seedMask), op: "xor", tone: "note" },
            { label: "seed", value: toHex(t.seed), result: true },
          ]}
        />
      ),
    },
    {
      title: "DB = maskedDB ⊕ MGF1(seed, k − hLen − 1)",
      values: { valoare: hex4(t.DB) },
      detail: "Cu seed-ul în mână, refaci masca mare și o scoți.",
      visual: (
        <Grid
          rows={[
            { label: "maskedDB", value: toHex(t.maskedDB) },
            { label: "dbMask", value: toHex(t.dbMask), op: "xor", tone: "note" },
            { label: "DB", value: toHex(t.DB), result: true },
          ]}
        />
      ),
    },
    {
      title: "Verificările și mesajul",
      values: { valoare: hex4(t.M) },
      detail: `Y = 00, primii ${h} octeți sunt lHash, urmează doar 00 până la 01. Toate sunt în regulă, deci M = ${toHex(t.M)} = „${text}”.`,
      visual: (
        <Grid
          rows={[{ label: "DB", value: toHex(t.DB), tone: "success", highlight: `${at + 1}-${t.DB.length - 1}` }]}
          spans={[
            { range: `0-${h - 1}`, label: "lHash′" },
            ...(t.PS.length ? [{ range: `${h}-${at - 1}`, label: "PS" }] : []),
            { range: `${at + 1}-${t.DB.length - 1}`, label: "M" },
          ]}
        />
      ),
    },
  ];
  return <Stepper title={title ?? "Decriptarea și decodificarea OAEP"} steps={steps} columns={["valoare"]} />;
}

/** The hash blocks of MGF1 side by side and the mask cut from them (toy hash). */
export function Mgf1Grid({ seed = "5a17c0de", maskLen = 11, title }: { seed?: string; maskLen?: number; title?: string }) {
  const { blocks, mask } = mgf1Trace(fromHex(seed), maskLen, H4);
  const T = blocks.map((b) => toHex(b.hash)).join("");
  return (
    <BitGrid
      title={title ?? `MGF1: ${maskLen} octeți de mască din seed = ${seed}`}
      format="hex"
      group={4}
      rows={[
        { label: "T", value: T },
        { label: "masca", value: toHex(mask), tone: "note", highlight: `0-${maskLen - 1}`, result: true },
      ]}
      spans={blocks.map((b, i) => ({ range: `${i * H4.hLen}-${(i + 1) * H4.hLen - 1}`, label: `contor ${i}` }))}
    />
  );
}

/* ---------- OAEP data flow (original SVG) ---------- */

/** EME-OAEP data flow. Narrow on purpose, so labels stay readable at 390 px. */
export function OaepDiagram() {
  const line = { fill: "none", stroke: "var(--fg-muted)", strokeWidth: 1.4, markerEnd: "url(#oaep-arrow)" };
  const box = (x: number, y: number, w: number, label: ReactNode, tone: "plain" | "mask" | "msg" | "out" = "plain") => {
    const [fill, stroke, color] = {
      plain: ["var(--bg)", "var(--fg-muted)", "var(--fg)"],
      mask: ["var(--note-soft)", "var(--note)", "var(--note)"],
      msg: ["var(--success-soft)", "var(--success)", "var(--success)"],
      out: ["var(--accent-soft)", "var(--accent)", "var(--accent)"],
    }[tone];
    return (
      <g>
        <rect x={x} y={y} width={w} height={32} rx={6} fill={fill} stroke={stroke} strokeWidth={1.4} />
        <text x={x + w / 2} y={y + 21} textAnchor="middle" fontSize={15} fontWeight={500} fill={color}>
          {label}
        </text>
      </g>
    );
  };
  const xorNode = (cx: number, cy: number) => (
    <g stroke="var(--accent)" strokeWidth={1.6}>
      <circle cx={cx} cy={cy} r={12} fill="var(--bg-elevated)" />
      <path d={`M${cx - 7} ${cy}H${cx + 7}M${cx} ${cy - 7}V${cy + 7}`} />
    </g>
  );
  const note = (x: number, y: number, s: string, anchor: "middle" | "start" | "end" = "middle") => (
    <text x={x} y={y} textAnchor={anchor} fontSize={13.5} fill="var(--fg-muted)">
      {s}
    </text>
  );
  return (
    <svg viewBox="0 0 420 388" width={500} role="presentation" fontFamily="var(--font-sans)">
      <defs>
        <marker id="oaep-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      {note(84, 16, "hLen octeți")}
      {note(298, 16, "DB: k − hLen − 1 octeți")}
      {box(46, 26, 76, "seed", "mask")}
      {box(188, 26, 64, "lHash")}
      {box(252, 26, 50, "PS")}
      {box(302, 26, 34, "01")}
      {box(336, 26, 72, "M", "msg")}

      <path d="M84 58V221" {...line} />
      <path d="M320 58V101" {...line} />
      <path d="M84 114H165" {...line} />
      {box(168, 98, 62, "MGF1")}
      <path d="M230 114H305" {...line} />
      {note(267, 106, "dbMask")}
      {xorNode(320, 114)}
      <path d="M320 126V157" {...line} />
      {box(264, 160, 112, "maskedDB", "out")}

      <path d="M320 192V311" {...line} />
      <path d="M320 234H233" {...line} />
      {box(168, 218, 62, "MGF1")}
      <path d="M168 234H99" {...line} />
      {note(133, 226, "seedMask")}
      {xorNode(84, 234)}
      <path d="M84 246V311" {...line} />

      {box(4, 314, 36, "00")}
      {box(40, 314, 108, "maskedSeed", "out")}
      {box(148, 314, 268, "maskedDB", "out")}
      {note(210, 370, "EM: k octeți, apoi c = OS2IP(EM)ᵉ mod n")}
      <circle cx={84} cy={114} r={3} fill="var(--fg-muted)" />
      <circle cx={320} cy={234} r={3} fill="var(--fg-muted)" />
    </svg>
  );
}

/* ---------- Miller–Rabin ---------- */

/** The squaring chain so far, as boxes joined by "square" arrows. */
function Chain({ t, upTo }: { t: MillerRabinTrace; upTo: number }) {
  const last = t.chain.length - 1;
  const tone = (r: number) =>
    r > upTo
      ? "border-dashed border-separator text-transparent"
      : r === last && upTo === last
        ? t.passes
          ? "border-success bg-success-soft text-success"
          : "border-danger bg-danger-soft text-danger"
        : r === upTo
          ? "border-accent bg-accent-soft text-accent"
          : "border-separator-strong bg-bg text-fg";
  return (
    <div className="flex w-full flex-wrap items-end gap-x-2 gap-y-3 py-1">
      {t.chain.map((x, r) => (
        <div key={r} className="flex items-end gap-2">
          {r > 0 && (
            <span aria-hidden className="pb-2 text-fg-muted">
              <svg viewBox="0 0 34 22" width={34} height={22}>
                <path d="M2 16H30M25 11.5 30.5 16 25 20.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                <text x={15} y={9} textAnchor="middle" fontSize={11} fill="currentColor">
                  x²
                </text>
              </svg>
            </span>
          )}
          <div className="grid justify-items-center gap-1">
            <span className="text-caption text-fg-muted">x{sub(r)}</span>
            <span className={`min-w-14 rounded-[var(--radius-sm)] border px-3 py-1.5 text-center font-mono text-[1.05rem] font-medium tabular-nums ${tone(r)}`}>{r > upTo ? "?" : String(x)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function verdict(t: MillerRabinTrace): string {
  const m1 = `${t.n} − 1`;
  switch (t.outcome) {
    case "starts-1":
      return `Lanțul pornește din 1: ${t.n} trece testul pentru baza ${t.a}.`;
    case "starts-minus-1":
      return `Lanțul pornește din ${t.n - 1n} = ${m1}, adică −1: ${t.n} trece testul pentru baza ${t.a}.`;
    case "reaches-minus-1":
      return `${t.n - 1n} = ${m1}, adică −1 modulo ${t.n}: ${t.n} trece testul pentru baza ${t.a}.`;
    case "root-of-1": {
      const prev = t.chain[t.chain.length - 2];
      return `S-a ajuns la 1 din ${prev}, care nu este nici 1, nici −1. Modulo un număr prim așa ceva nu se poate: ${t.n} este compus. În plus, cmmdc(${prev} − 1, ${t.n}) = ${t.factor} este un divizor.`;
    }
    case "never-minus-1":
      return `Lanțul s-a terminat (r = s − 1 = ${t.s - 1}) fără să treacă prin ${t.n - 1n}: ${t.n} este compus.`;
  }
}

/** One Miller–Rabin round for n and base a: the split of n − 1, then the squaring chain. */
export function MillerRabinSteps({ n, a, title }: { n: number; a: number; title?: string }) {
  const t = millerRabinTrace(BigInt(n), BigInt(a));
  const last = t.chain.length - 1;
  const steps: StepData[] = [
    {
      title: `Scrii ${n} − 1 = 2${sup(t.s)} · ${t.d}`,
      values: { s: String(t.s), d: String(t.d) },
      detail: `Împarți ${n - 1} la 2 cât se poate: s = ${t.s}, iar partea impară este d = ${t.d}.`,
      visual: <Chain t={t} upTo={-1} />,
    },
    ...t.chain.map((x, r) => ({
      title: r === 0 ? `x₀ = ${a}${sup(t.d)} mod ${n} = ${x}` : `x${sub(r)} = ${t.chain[r - 1]}² mod ${n} = ${x}`,
      values: { r: String(r), "xᵣ": String(x) },
      detail: r === last ? verdict(t) : `Nu este nici 1, nici ${n - 1}, deci ridici la pătrat mai departe.`,
      visual: <Chain t={t} upTo={r} />,
    })),
  ];
  return <Stepper title={title ?? `Miller–Rabin: n = ${n}, baza a = ${a}`} steps={steps} columns={["r", "xᵣ"]} />;
}
