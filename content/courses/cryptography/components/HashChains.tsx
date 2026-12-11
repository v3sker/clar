"use client";
/**
 * Module 6b (hash-functions: merkle-damgard, block-cipher-hashing). Every
 * value comes from ../lib/hash/md and ../lib/hash/blockhash (tested); these
 * components only lay them out. The file is a client module because of the
 * padding calculator; the rest renders the same on the server.
 */
import { useId, useState, type ReactNode } from "react";
import { BitGrid } from "@/components/mdx/BitGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import {
  AES_IV,
  blockHash,
  compress,
  hirose,
  invertPlainEncryption,
  mdc2,
  mdc4,
  type Scheme,
} from "../lib/hash/blockhash";
import { hex16, ivCollision, lengthExtend, padTrace, TOY_IV, toyChain, toyHash, toyPad } from "../lib/hash/md";
import { MD_PAD, SHA_PAD_1024, SHA_PAD_512, toHex, utf8, type PadSpec } from "../lib/hash/words";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const spaced = (hex: string) => hex.match(/.{1,2}/g)?.join(" ") ?? "";
const inputClass =
  "min-h-11 w-full rounded-[var(--radius-sm)] border border-separator-strong bg-bg px-3 text-[1rem] text-fg outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";

/* ---------- padding calculator ---------- */

const ALGOS: { id: string; name: string; spec: PadSpec; note: string }[] = [
  { id: "md5", name: "MD5 (și MD4)", spec: MD_PAD, note: "blocuri de 512 biți, lungimea pe 64 de biți, octetul cel mai puțin semnificativ primul" },
  { id: "sha256", name: "SHA-256 (și SHA-1)", spec: SHA_PAD_512, note: "blocuri de 512 biți, lungimea pe 64 de biți, octetul cel mai semnificativ primul" },
  { id: "sha512", name: "SHA-512", spec: SHA_PAD_1024, note: "blocuri de 1024 de biți, lungimea pe 128 de biți, octetul cel mai semnificativ primul" },
];

/** The first n letters of the alphabet, repeated: n = 3 is "abc", the message of slide 34. */
const letters = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + (i % 26))).join("");

/**
 * Choose an algorithm and a message length; the padded message is drawn byte
 * by byte, with the message, the 1 bit (byte 80), the zeros and the length
 * field marked. The message is the alphabet repeated, so n = 3 is "abc".
 */
export function PaddingCalculator({ initialLength = 3 }: { initialLength?: number }) {
  const id = useId();
  const [algo, setAlgo] = useState("sha256");
  const [n, setN] = useState(initialLength);
  const a = ALGOS.find((x) => x.id === algo) ?? ALGOS[1];
  const len = Math.max(0, Math.min(300, Math.floor(n) || 0));
  const t = padTrace(len, a.spec);
  const bytes = a.spec.blockBytes;
  const padded = t.padded(utf8(letters(len)));
  const hex = toHex(padded);
  const spans = [
    len > 0 ? { range: `0-${len - 1}`, label: "mesaj" } : null,
    { range: `${len}-${len}`, label: "80" },
    t.zeroBytes > 0 ? { range: `${len + 1}-${len + t.zeroBytes}`, label: `${t.zeroBytes} × 00` } : null,
    { range: `${t.totalBytes - a.spec.lengthBytes}-${t.totalBytes - 1}`, label: "lungimea" },
  ].filter((s): s is { range: string; label: string } => s !== null);

  return (
    <section aria-labelledby={`${id}-t`} className="not-prose my-7 overflow-hidden rounded-[var(--radius-lg)] border border-separator bg-bg-elevated shadow-[var(--shadow-sm)]">
      <header className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h3 id={`${id}-t`} className="text-headline m-0 font-semibold text-fg">
          Calculatorul de padding
        </h3>
        <p className="text-caption mt-1 text-fg-muted">Alege algoritmul și lungimea mesajului. Mesajul este alfabetul repetat: 3 octeți înseamnă „abc”.</p>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
        <label className="grid gap-1.5">
          <span className="text-caption font-medium text-fg-muted">Algoritmul</span>
          <select value={algo} onChange={(e) => setAlgo(e.target.value)} className={inputClass}>
            {ALGOS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-caption font-medium text-fg-muted">Lungimea mesajului, în octeți (0–300)</span>
          <input type="number" inputMode="numeric" min={0} max={300} value={n} onChange={(e) => setN(Number(e.target.value))} className={`${inputClass} font-mono tabular-nums`} />
        </label>
      </div>
      <p className="text-caption px-4 pb-3 text-fg-muted sm:px-5">{a.note}.</p>
      <div className="grid gap-3 border-t border-separator bg-bg-sunken px-4 py-4 sm:px-5" aria-live="polite">
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-4 gap-y-2 text-[0.9375rem]">
          {(
            [
              ["ℓ (biți)", String(t.bitLength)],
              ["k (zerouri)", String(t.k)],
              ["total (biți)", String(t.totalBits)],
              ["blocuri", String(t.blocks)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-caption text-fg-muted">{k}</dt>
              <dd className="m-0 font-mono font-semibold text-fg tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <BitGrid format="hex" wrap={16} rows={[{ label: "octeți", value: hex }]} spans={spans} />
        <p className="text-caption m-0 text-fg-muted">
          Câmpul de lungime, în ordinea octeților algoritmului: <span className="font-mono text-fg">{spaced(t.lengthHex)}</span>. Octetul 80 conține bitul 1 urmat de 7 zerouri; blocul are {bytes} de octeți.
        </p>
      </div>
    </section>
  );
}

/* ---------- the toy Merkle–Damgård chain ---------- */

/** The toy hash of a short text: padding, then one compression per block (IV = 4F1A). */
export function ToyChainSteps({ text, title }: { text: string; title?: string }) {
  const m = utf8(text);
  const padded = toyPad(m);
  const { steps: chain } = toyChain(padded);
  const steps: StepData[] = [
    {
      title: "Completarea",
      values: { bloc: "—", "Hᵢ₋₁": "—", Hᵢ: hex16(TOY_IV) },
      detail: (
        <>
          Mesajul „{text}” are {m.length} octeți, adică ℓ = {8 * m.length} de biți. Se adaugă octetul 80, zerouri și lungimea pe 2 octeți: {chain.length} blocuri de câte 4 octeți. Lanțul pornește de la H₀ = IV = {hex16(TOY_IV)}.
        </>
      ),
      visual: (
        <BitGrid
          format="hex"
          rows={[{ label: "completat", value: toHex(padded) }]}
          group={4}
          spans={[
            { range: `0-${m.length - 1}`, label: "mesaj" },
            { range: `${m.length}-${m.length}`, label: "80" },
            { range: `${padded.length - 2}-${padded.length - 1}`, label: "ℓ" },
          ]}
        />
      ),
    },
    ...chain.map((s) => ({
      title: `Blocul ${s.i}`,
      values: { bloc: spaced(s.block), "Hᵢ₋₁": s.prev, Hᵢ: s.out },
      detail: (
        <>
          H{sub(s.i)} = f(H{sub(s.i - 1)}, M{sub(s.i)}) = f({s.prev}, {spaced(s.block)}) = {s.out}.
          {s.i === chain.length ? " Acesta este rezumatul." : ` Intră în blocul ${s.i + 1} ca stare.`}
        </>
      ),
      visual: <BitGrid format="hex" rows={[{ label: `H${sub(s.i - 1)}`, value: s.prev, tone: "note" }, { label: `M${sub(s.i)}`, value: s.block }, { label: `H${sub(s.i)}`, value: s.out, result: true, tone: "accent" }]} />,
    })),
  ];
  return <Stepper title={title ?? `Hash-ul de jucărie pe „${text}”`} steps={steps} columns={["bloc", "Hᵢ₋₁", "Hᵢ"]} />;
}

/* ---------- H_i = H_0: why the length block matters ---------- */

export function IvCollisionTable({ x = "hash" }: { x?: string }) {
  const c = ivCollision(utf8(x));
  const row = (label: string, a: string, b: string, differ: boolean) => (
    <tr className="border-b border-separator last:border-0">
      <th className="px-4 py-2 text-left font-medium text-fg">{label}</th>
      <td className="px-4 py-2 text-right font-mono tabular-nums">{a}</td>
      <td className={`px-4 py-2 text-right font-mono tabular-nums ${differ ? "text-success" : "text-danger"}`}>{b}</td>
    </tr>
  );
  return (
    <div className="not-prose my-6 overflow-x-auto rounded-[var(--radius-md)] border border-separator bg-bg-elevated">
      <table className="w-full border-collapse text-[0.9375rem]">
        <caption className="text-caption px-4 pt-3 text-left text-fg-muted">
          P = {spaced(toHex(c.p))} are f(IV, P) = IV. X = „{x}”, deci P ‖ X are {c.longer.length} octeți și X are {utf8(x).length}.
        </caption>
        <thead>
          <tr className="border-b border-separator text-left text-fg-muted">
            <th className="px-4 py-2 font-medium">Rezumat</th>
            <th className="px-4 py-2 text-right font-medium">h(X)</th>
            <th className="px-4 py-2 text-right font-medium">h(P ‖ X)</th>
          </tr>
        </thead>
        <tbody>
          {row("fără bloc de lungime", hex16(c.rawShort), hex16(c.rawLonger), c.rawShort !== c.rawLonger)}
          {row("cu MD-strengthening", hex16(c.strongShort), hex16(c.strongLonger), c.strongShort !== c.strongLonger)}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- length extension on h(K ‖ M) ---------- */

/** Eva extends the tag of h(K ‖ M) without knowing K. `secret` is used only to let the "server" check the forgery. */
export function LengthExtensionDemo({ secret = "sEcR3t", message = "pay=10", extra = "&to=Eva" }: { secret?: string; message?: string; extra?: string }) {
  const k = utf8(secret);
  const m = utf8(message);
  const x = utf8(extra);
  const cat = (...p: Uint8Array[]) => Uint8Array.of(...p.flatMap((a) => [...a]));
  const tag = toyHash(cat(k, m));
  const f = lengthExtend(tag, k.length, m, x);
  const check = toyHash(cat(k, f.message));
  const steps: StepData[] = [
    {
      title: "Ce știe Eva",
      values: { etichetă: hex16(tag), "|K|": String(k.length) },
      detail: (
        <>
          Eva vede mesajul „{message}” și eticheta t = h(K ‖ M) = {hex16(tag)}. Nu știe K, dar știe că are {k.length} octeți.
        </>
      ),
      visual: <BitGrid format="hex" rows={[{ label: "M", value: toHex(m) }, { label: "t", value: hex16(tag), tone: "accent" }]} />,
    },
    {
      title: "Padding-ul lui K ‖ M",
      values: { etichetă: hex16(tag), "|K|": String(k.length) },
      detail: <>Serverul a completat K ‖ M cu {f.glue.length} octeți: {spaced(toHex(f.glue))}. Eva îi poate calcula, pentru că depind doar de lungimea {k.length + m.length}.</>,
      visual: (
        <BitGrid
          format="hex"
          rows={[{ label: "M ‖ pad", value: toHex(cat(m, f.glue)) }]}
          spans={[
            { range: `0-${m.length - 1}`, label: "M" },
            { range: `${m.length}-${m.length + f.glue.length - 1}`, label: "padding" },
          ]}
        />
      ),
    },
    {
      title: "Lanțul continuă din t",
      values: { etichetă: hex16(f.tag), "|K|": String(k.length) },
      detail: (
        <>
          Starea după K ‖ M ‖ pad este chiar t. Eva pornește de la ea (nu de la IV), completează „{extra}” ca și cum ar urma după {f.prior} octeți și obține t′ = {hex16(f.tag)}.
        </>
      ),
      visual: (
        <BitGrid
          format="hex"
          rows={f.steps.flatMap((s) => [
            { label: `H${sub(s.i - 1)}`, value: s.prev, tone: "note" as const },
            { label: `M${sub(s.i)}`, value: s.block },
            { label: `H${sub(s.i)}`, value: s.out, result: true, tone: "accent" as const },
          ])}
        />
      ),
    },
    {
      title: "Serverul verifică",
      values: { etichetă: hex16(check), "|K|": String(k.length) },
      detail: (
        <>
          Serverul calculează h(K ‖ M′) = {hex16(check)} pentru M′ = M ‖ pad ‖ „{extra}”. {check === f.tag ? "Egal cu t′: falsificarea e acceptată, deși Eva nu a văzut K." : "Diferit."}
        </>
      ),
      visual: <BitGrid format="hex" rows={[{ label: "M′", value: toHex(f.message) }, { label: "t′", value: hex16(f.tag), tone: "accent" }, { label: "h(K‖M′)", value: hex16(check), result: true }]} />,
    },
  ];
  return <Stepper title="Extinderea lungimii pe hash-ul de jucărie" steps={steps} columns={["etichetă", "|K|"]} />;
}

/* ---------- the three single-length schemes (original diagram) ---------- */

const C = { fg: "var(--fg)", muted: "var(--fg-muted)", accent: "var(--accent)", note: "var(--note)", bg: "var(--bg)" };

function B({ x, y, w, h, tone = "plain", children }: { x: number; y: number; w: number; h: number; tone?: "plain" | "cipher" | "note"; children: ReactNode }) {
  const fill = tone === "cipher" ? "var(--accent-soft)" : tone === "note" ? "var(--note-soft)" : C.bg;
  const stroke = tone === "cipher" ? C.accent : tone === "note" ? C.note : C.muted;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={fill} stroke={stroke} strokeWidth={1.4} />
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize={14} fill={tone === "cipher" ? C.accent : tone === "note" ? C.note : C.fg} fontWeight={tone === "cipher" ? 600 : 500}>
        {children}
      </text>
    </g>
  );
}

const Arrow = ({ d, id }: { d: string; id: string }) => <path d={d} fill="none" stroke={C.muted} strokeWidth={1.3} markerEnd={`url(#bh-arrow-${id})`} />;

type Panel = { id: string; name: string; top: string; left: string; both?: boolean };
const PANELS: Panel[] = [
  { id: "dm", name: "Davies–Meyer", top: "Hᵢ₋₁", left: "xᵢ" },
  { id: "mmo", name: "Matyas–Meyer–Oseas", top: "xᵢ", left: "Hᵢ₋₁" },
  { id: "mp", name: "Miyaguchi–Preneel", top: "xᵢ", left: "Hᵢ₋₁", both: true },
];

/** Davies–Meyer, Matyas–Meyer–Oseas and Miyaguchi–Preneel: three small drawings that stack on a phone. Put inside <Figure>. */
export function SchemesDiagram() {
  return (
    <div className="flex flex-wrap items-start justify-center gap-x-6 gap-y-2">
      {PANELS.map((p) => (
        <svg key={p.id} viewBox="0 0 220 314" width={220} role="presentation" fontFamily="inherit">
          <defs>
            <marker id={`bh-arrow-${p.id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={C.muted} />
            </marker>
          </defs>
          <B x={80} y={12} w={70} h={30} tone={p.top === "xᵢ" ? "plain" : "note"}>{p.top}</B>
          <B x={6} y={72} w={70} h={30} tone={p.left === "xᵢ" ? "plain" : "note"}>{p.left}</B>
          <Arrow id={p.id} d="M115 42V118" />
          <Arrow id={p.id} d="M41 102V140H82" />
          <text x={48} y={128} fontSize={11} fill={C.muted}>cheie</text>
          <B x={84} y={120} w={62} h={40} tone="cipher">E</B>
          <Arrow id={p.id} d="M115 160V196" />
          <Arrow id={p.id} d="M115 62H190V212H133" />
          {p.both ? <Arrow id={p.id} d="M41 140V212H97" /> : null}
          <circle cx={115} cy={212} r={11} fill="var(--bg-elevated)" stroke={C.accent} strokeWidth={1.5} />
          <path d="M108 212H122M115 205V219" stroke={C.accent} strokeWidth={1.5} />
          <Arrow id={p.id} d="M115 223V250" />
          <B x={80} y={252} w={70} h={30} tone="note">Hᵢ</B>
          <text x={115} y={306} textAnchor="middle" fontSize={13} fill={C.fg} fontWeight={600}>
            {p.name}
          </text>
        </svg>
      ))}
    </div>
  );
}

/* ---------- Steppers over the AES-based and double-length schemes ---------- */

const NAME: Record<Scheme, string> = { dm: "Davies–Meyer", mmo: "Matyas–Meyer–Oseas", mp: "Miyaguchi–Preneel" };

/** A single-length scheme on AES-128, block by block. `blocks` are 32 hex digits. */
export function SchemeSteps({ scheme, blocks, iv = AES_IV }: { scheme: Scheme; blocks: string[]; iv?: string }) {
  const r = blockHash(scheme, blocks, iv);
  const steps: StepData[] = r.steps.map((s) => ({
    title: `Blocul ${s.i}`,
    values: { "Hᵢ₋₁": s.prev, Hᵢ: s.out },
    detail: (
      <>
        {scheme === "dm" ? (
          <>cheia AES este blocul x{sub(s.i)}, iar intrarea este H{sub(s.i - 1)}</>
        ) : (
          <>cheia AES este H{sub(s.i - 1)} (g = identitatea, pentru că AES-128 are cheie de 128 de biți), iar intrarea este x{sub(s.i)}</>
        )}
        : E = {s.enc}, apoi XOR cu {scheme === "dm" ? `H${sub(s.i - 1)}` : scheme === "mmo" ? `x${sub(s.i)}` : `x${sub(s.i)} și H${sub(s.i - 1)}`}.
      </>
    ),
    visual: (
      <BitGrid
        format="hex"
        wrap={8}
        rows={[
          { label: "cheia", value: s.key, tone: "note" },
          { label: "intrarea", value: s.input },
          { label: "E", value: s.enc, tone: "accent" },
          ...s.xors.map((v) => ({ label: v === s.prev ? `H${sub(s.i - 1)}` : `x${sub(s.i)}`, value: v, op: "xor", tone: "note" as const })),
          { label: `H${sub(s.i)}`, value: s.out, result: true },
        ]}
      />
    ),
  }));
  return <Stepper title={`${NAME[scheme]}, AES-128`} steps={steps} columns={["Hᵢ₋₁", "Hᵢ"]} />;
}

/** Plain encryption has no feedforward: knowing x, anyone recovers H. Davies–Meyer's XOR blocks that. */
export function FeedforwardDemo({ block, h = AES_IV }: { block: string; h?: string }) {
  const dm = compress("dm", h, block);
  return (
    <BitGrid
      title="Fără XOR, ieșirea se poate desface"
      format="hex"
      wrap={8}
      rows={[
        { label: "H", value: h, tone: "note" },
        { label: "Eₓ(H)", value: dm.enc, tone: "accent" },
        { label: "Dₓ(Eₓ(H))", value: invertPlainEncryption(block, dm.enc), tone: "success", result: true },
        { label: "Eₓ(H) ⊕ H", value: dm.out },
        { label: "Dₓ(Eₓ(H) ⊕ H)", value: invertPlainEncryption(block, dm.out), tone: "danger" },
      ]}
    />
  );
}

/** MDC-2, MDC-4 (DES) or Hirose (AES-256) on the given blocks (16 hex digits for MDC, 32 for Hirose). */
export function DoubleLengthSteps({ scheme, blocks }: { scheme: "mdc2" | "mdc4" | "hirose"; blocks: string[] }) {
  if (scheme === "hirose") {
    const r = hirose(blocks);
    const steps: StepData[] = r.steps.map((s) => ({
      title: `Blocul ${s.i}`,
      values: { G: s.outG, H: s.outH },
      detail: (
        <>
          Cheia AES-256 este H{sub(s.i - 1)} ‖ x{sub(s.i)}. G{sub(s.i)} = E(G{sub(s.i - 1)}) ⊕ G{sub(s.i - 1)}, iar H{sub(s.i)} se obține la fel din G{sub(s.i - 1)} ⊕ c.
        </>
      ),
      visual: (
        <BitGrid
          format="hex"
          wrap={8}
          rows={[
            { label: `G${sub(s.i - 1)}`, value: s.G, tone: "note" },
            { label: `H${sub(s.i - 1)}`, value: s.H, tone: "note" },
            { label: `x${sub(s.i)}`, value: s.block },
            { label: `G${sub(s.i)}`, value: s.outG, tone: "accent", result: true },
            { label: `H${sub(s.i)}`, value: s.outH, tone: "accent" },
          ]}
        />
      ),
    }));
    return <Stepper title="Hirose, AES-256: 256 de biți din blocuri de 128" steps={steps} columns={["G", "H"]} />;
  }
  const r = scheme === "mdc2" ? mdc2(blocks) : mdc4(blocks);
  const steps: StepData[] = r.steps.map((s) => {
    const m = "first" in s ? s.first : s;
    const out = "first" in s ? { a: s.outG, b: s.outGt } : { a: s.outH, b: s.outHt };
    return {
      title: `Blocul ${s.i}`,
      values: { "H sau G": out.a, "H̃ sau G̃": out.b },
      detail: (
        <>
          Doi pași Matyas–Meyer–Oseas cu DES: C = {m.C}, C̃ = {m.Ct}. Jumătățile se încrucișează: {m.outH} = jumătatea stângă a lui C ‖ jumătatea dreaptă a lui C̃, {m.outHt} invers.
          {"first" in s ? ` MDC-4 mai face un pas, cu cheile derivate din aceste valori: ieșirea blocului este ${out.a} ‖ ${out.b}.` : ""}
        </>
      ),
      visual: (
        <BitGrid
          format="hex"
          rows={[
            { label: "x", value: m.block },
            { label: "C", value: m.C, tone: "accent" },
            { label: "C̃", value: m.Ct, tone: "accent" },
            { label: "H", value: m.outH, result: true },
            { label: "H̃", value: m.outHt },
          ]}
        />
      ),
    };
  });
  return <Stepper title={scheme === "mdc2" ? "MDC-2, DES: 128 de biți din blocuri de 64" : "MDC-4, DES"} steps={steps} columns={["H sau G", "H̃ sau G̃"]} />;
}
