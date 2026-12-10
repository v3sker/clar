/**
 * Module 4 (block-ciphers), lessons triple-des-and-desx, ecb-and-cbc and
 * cfb-ofb-ctr. Every value comes from ../lib/block/triple and
 * ../lib/block/modes (tested); these components only lay them out.
 */
import type { ReactNode } from "react";
import { BitGrid } from "@/components/mdx/BitGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { hexToBits } from "../lib/block/bits";
import {
  aesCipher,
  blockDiffs,
  cbcDecrypt,
  cbcEncrypt,
  cfb,
  ctr,
  desCipher,
  ecb,
  encryptBytes,
  flipBit,
  fromHex,
  hex,
  ofb,
  padlockBitmap,
  PICTURE,
  repeatedBlocks,
  toyCipher,
  type StreamStep,
} from "../lib/block/modes";
import { desxTrace, tripleTrace, type TripleOrder } from "../lib/block/triple";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => [...String(n)].map((d) => SUB[+d]).join("");
const h2 = (v: number) => v.toString(16).toUpperCase().padStart(2, "0");

/* ---------- 3DES and DES-X ---------- */

/** The three DES stages of 3DES on one block, with every intermediate value. */
export function TripleSteps({
  block,
  keys,
  order = "EDE",
  decrypt = false,
  title,
}: {
  block: string;
  keys: [string, string] | [string, string, string];
  order?: TripleOrder;
  decrypt?: boolean;
  title?: string;
}) {
  const t = tripleTrace(block, keys, { order, decrypt });
  const name = (op: "E" | "D", k: number) => `${op}${sub(k)}`;
  const steps: StepData[] = [
    {
      title: decrypt ? "Criptotextul" : "Textul clar",
      values: { etapa: "—", cheia: "—", ieșire: t.stages[0].input },
      detail: <>Blocul de 64 de biți intră în prima etapă: {t.stages[0].input}.</>,
      visual: <BitGrid format="hex" rows={[{ label: decrypt ? "C" : "M", value: t.stages[0].input }]} />,
    },
    ...t.stages.map((s) => ({
      title: `Etapa ${s.stage}: ${s.op === "E" ? "criptare" : "decriptare"} DES cu K${sub(s.keyIndex)}`,
      values: { etapa: `${s.op} cu K${sub(s.keyIndex)}`, cheia: s.key, ieșire: s.output },
      detail: (
        <>
          {s.op === "E" ? "E" : "D"}
          <sub>K{s.keyIndex}</sub>({s.input}) = {s.output}
          {s.stage === 3 ? (decrypt ? ": textul clar." : ": criptotextul 3DES.") : "."}
        </>
      ),
      visual: (
        <BitGrid
          format="hex"
          rows={[
            { label: "intrare", value: s.input },
            { label: `K${sub(s.keyIndex)}`, value: s.key, tone: "note" as const },
            { label: name(s.op, s.keyIndex), value: s.output, result: true },
          ]}
        />
      ),
    })),
  ];
  return <Stepper title={title ?? `DES-${order}${keys.length}`} steps={steps} columns={["etapa", "cheia", "ieșire"]} />;
}

/** DES-X on one block: M ⊕ K1, DES with K, then ⊕ K2. */
export function DesxGrid({ block, keyHex, k1, k2, title }: { block: string; keyHex: string; k1: string; k2: string; title?: string }) {
  const t = desxTrace(block, keyHex, k1, k2);
  return (
    <BitGrid
      title={title ?? "DES-X pe un bloc"}
      format="hex"
      rows={[
        { label: "M", value: t.input },
        { label: "K₁", value: t.pre, op: "xor", tone: "note" },
        { label: "M ⊕ K₁", value: t.whitenedIn, result: true },
        { label: "DES", value: t.desOut, tone: "accent", highlight: "0-15" },
        { label: "K₂", value: t.post, op: "xor", tone: "note" },
        { label: "C", value: t.output, result: true },
      ]}
    />
  );
}

/* ---------- modes on the toy cipher ---------- */

type Mode = "ecb" | "cbc" | "cfb" | "ofb" | "ctr";

/**
 * One mode of operation on the toy 8-bit cipher E_K(x) = (x ⊕ K) <<< 3, step by
 * step. `message` is hex; with `mode="cfb"`, `s` is the segment size in bits
 * (4 or 8). `decrypt` is supported for CBC.
 */
export function ModeSteps({
  mode,
  message,
  k = 0x5a,
  iv = "C4",
  s = 8,
  decrypt = false,
  title,
}: {
  mode: Mode;
  message: string;
  k?: number;
  iv?: string;
  s?: number;
  decrypt?: boolean;
  title?: string;
}) {
  const t = toyCipher(k);
  const K = h2(k);
  const ivBits = hexToBits(iv);
  const steps: StepData[] = [];

  if (mode === "ecb") {
    const r = ecb(t, fromHex(message, 8));
    r.steps.forEach((st) => {
      const xor = hex(hexToBits(h2(parseInt(st.input, 2) ^ k)));
      steps.push({
        title: `Blocul ${st.i}`,
        values: { x: hex(st.input), c: hex(st.output) },
        detail: (
          <>
            x{sub(st.i)} ⊕ K = {hex(st.input)} ⊕ {K} = {xor}, rotit cu 3 poziții la stânga: c{sub(st.i)} = {hex(st.output)}. Blocul nu depinde de vecinii lui.
          </>
        ),
        visual: (
          <BitGrid
            rows={[
              { label: `x${sub(st.i)}`, value: st.input },
              { label: "K", value: hexToBits(K), op: "xor", tone: "note" },
              { label: "x ⊕ K", value: hexToBits(xor), result: true },
              { label: `c${sub(st.i)}`, value: st.output, op: "rol", tone: "accent", highlight: "0-7" },
            ]}
          />
        ),
      });
    });
    return <Stepper title={title ?? `ECB, K = ${K}`} steps={steps} columns={["x", "c"]} />;
  }

  if (mode === "cbc") {
    const blocks = fromHex(message, 8);
    const r = decrypt ? cbcDecrypt(t, ivBits, blocks) : cbcEncrypt(t, ivBits, blocks);
    steps.push({
      title: "c₀ = IV",
      values: { x: "—", "intrare E": "—", c: iv.toUpperCase() },
      detail: <>Lanțul pornește de la vectorul de inițializare c₀ = IV = {iv.toUpperCase()}.</>,
      visual: <BitGrid rows={[{ label: "c₀ = IV", value: ivBits, tone: "note", highlight: "0-7" }]} />,
    });
    r.steps.forEach((st) => {
      const p = `c${sub(st.i - 1)}`;
      steps.push(
        decrypt
          ? {
              title: `Blocul ${st.i}`,
              values: { c: hex(st.c), "ieșire D": hex(st.input), x: hex(st.x) },
              detail: (
                <>
                  D<sub>K</sub>(c{sub(st.i)}) = D<sub>K</sub>({hex(st.c)}) = {hex(st.input)}, apoi x{sub(st.i)} = {hex(st.input)} ⊕ {p} = {hex(st.input)} ⊕ {hex(st.prev)} = {hex(st.x)}.
                </>
              ),
              visual: (
                <BitGrid
                  rows={[
                    { label: `D(c${sub(st.i)})`, value: st.input },
                    { label: p, value: st.prev, op: "xor", tone: "note" },
                    { label: `x${sub(st.i)}`, value: st.x, result: true },
                  ]}
                />
              ),
            }
          : {
              title: `Blocul ${st.i}`,
              values: { x: hex(st.x), "intrare E": hex(st.input), c: hex(st.c) },
              detail: (
                <>
                  x{sub(st.i)} ⊕ {p} = {hex(st.x)} ⊕ {hex(st.prev)} = {hex(st.input)}, apoi c{sub(st.i)} = E<sub>K</sub>({hex(st.input)}) = {hex(st.c)}. Acest c{sub(st.i)} intră în blocul următor.
                </>
              ),
              visual: (
                <BitGrid
                  rows={[
                    { label: `x${sub(st.i)}`, value: st.x },
                    { label: p, value: st.prev, op: "xor", tone: "note" },
                    { label: "intrare E", value: st.input, result: true },
                    { label: `c${sub(st.i)}`, value: st.c, tone: "accent", highlight: "0-7" },
                  ]}
                />
              ),
            },
      );
    });
    return (
      <Stepper
        title={title ?? `CBC, ${decrypt ? "decriptare" : "criptare"}, K = ${K}, IV = ${iv.toUpperCase()}`}
        steps={steps}
        columns={decrypt ? ["c", "ieșire D", "x"] : ["x", "intrare E", "c"]}
      />
    );
  }

  // stream-like modes: CFB, OFB, CTR
  const size = mode === "cfb" ? s : 8;
  const segs = fromHex(message, size);
  const r: { steps: StreamStep[] } = mode === "cfb" ? cfb(t, ivBits, segs, s) : mode === "ofb" ? ofb(t, ivBits, segs) : ctr(t, ivBits, segs);
  const reg = mode === "ctr" ? "T" : "I";
  r.steps.forEach((st, j) => {
    const next = r.steps[j + 1];
    const why =
      mode === "cfb"
        ? next && <> Registrul se deplasează cu {s} biți la stânga și primește c{sub(st.i)}: I{sub(st.i + 1)} = {hex(next.I)}.</>
        : mode === "ofb"
          ? next && <> Ieșirea O{sub(st.i)} devine intrarea următoare: I{sub(st.i + 1)} = {hex(next.I)}.</>
          : next && <> Contorul crește cu 1: T{sub(st.i + 1)} = {hex(next.I)}.</>;
    steps.push({
      title: `${mode === "cfb" ? "Segmentul" : "Blocul"} ${st.i}`,
      values: { [reg]: hex(st.I), O: hex(st.O), z: hex(st.z), x: hex(st.x), c: hex(st.c) },
      detail: (
        <>
          O{sub(st.i)} = E<sub>K</sub>({reg}{sub(st.i)}) = E<sub>K</sub>({hex(st.I)}) = {hex(st.O)}
          {size < 8 ? (
            <>
              , z{sub(st.i)} = MSB<sub>{s}</sub>(O{sub(st.i)}) = {st.z}
            </>
          ) : null}
          , c{sub(st.i)} = x{sub(st.i)} ⊕ {size < 8 ? `z${sub(st.i)}` : `O${sub(st.i)}`} = {size < 8 ? st.x : hex(st.x)} ⊕ {size < 8 ? st.z : hex(st.z)} = {size < 8 ? st.c : hex(st.c)}.{why}
        </>
      ),
      visual: (
      <div className="grid gap-3">
        <BitGrid
          rows={[
            { label: `${reg}${sub(st.i)}`, value: st.I, tone: "note", highlight: mode === "cfb" && st.i > 1 ? `${8 - s}-7` : undefined },
            { label: `O${sub(st.i)}`, value: st.O, tone: "accent", highlight: size < 8 ? `0-${s - 1}` : undefined },
          ]}
        />
        <BitGrid
          rows={[
            { label: `x${sub(st.i)}`, value: st.x },
            { label: size < 8 ? `z${sub(st.i)}` : `O${sub(st.i)}`, value: st.z, op: "xor", tone: "accent" },
            { label: `c${sub(st.i)}`, value: st.c, result: true },
          ]}
        />
      </div>
      ),
    });
  });
  const label = mode === "cfb" ? `CFB cu s = ${s}` : mode.toUpperCase();
  return (
    <Stepper
      title={title ?? `${label}, K = ${K}, ${mode === "ctr" ? "T₁" : "IV"} = ${iv.toUpperCase()}`}
      steps={steps}
      columns={size < 8 ? [reg, "O", "z", "x", "c"] : [reg, "O", "x", "c"]}
    />
  );
}

/* ---------- transmission errors (AES-128, SP 800-38A data) ---------- */

const NIST_KEY = "2b7e151628aed2a6abf7158809cf4f3c";
const NIST_IV = "000102030405060708090a0b0c0d0e0f";
const NIST_CTR = "f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff";
const NIST_PT = "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710";

/**
 * A table: one bit of c₁ flipped in transit, then decrypted, for each mode on
 * the four AES-128 blocks of NIST SP 800-38A. Each cell counts the wrong bits
 * of a decrypted block (out of 128).
 */
export function ErrorTable({ modes = ["ecb", "cbc", "cfb", "ofb", "ctr"] as Mode[] }: { modes?: Mode[] }) {
  const a = aesCipher(NIST_KEY);
  const P = fromHex(NIST_PT, 128);
  const iv = hexToBits(NIST_IV);
  const T = hexToBits(NIST_CTR);
  const hit = (c: string[]) => [flipBit(c[0], 5), ...c.slice(1)];
  const rows: Record<Mode, { name: string; d: number[] }> = {
    ecb: { name: "ECB", d: blockDiffs(P, ecb(a, hit(ecb(a, P).out), { decrypt: true }).out) },
    cbc: { name: "CBC", d: blockDiffs(P, cbcDecrypt(a, iv, hit(cbcEncrypt(a, iv, P).out)).out) },
    cfb: { name: "CFB (s = 128)", d: blockDiffs(P, cfb(a, iv, hit(cfb(a, iv, P, 128).out), 128, { decrypt: true }).out) },
    ofb: { name: "OFB", d: blockDiffs(P, ofb(a, iv, hit(ofb(a, iv, P).out), { decrypt: true }).out) },
    ctr: { name: "CTR", d: blockDiffs(P, ctr(a, T, hit(ctr(a, T, P).out), { decrypt: true }).out) },
  };
  return (
    <div className="not-prose my-6 overflow-x-auto rounded-[var(--radius-md)] border border-separator bg-bg-elevated">
      <table className="w-full border-collapse text-[0.9375rem]">
        <caption className="text-caption px-4 pt-3 text-left text-fg-muted">
          Biți greșiți în fiecare bloc decriptat (din 128) după ce bitul 6 al lui c₁ s-a inversat. AES-128, datele din NIST SP 800-38A.
        </caption>
        <thead>
          <tr className="border-b border-separator text-left text-fg-muted">
            <th className="px-4 py-2 font-medium">Mod</th>
            {[1, 2, 3, 4].map((i) => (
              <th key={i} className="px-4 py-2 text-right font-medium">
                x{sub(i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modes.map((m) => (
            <tr key={m} className="border-b border-separator last:border-0">
              <th className="px-4 py-2 text-left font-medium text-fg">{rows[m].name}</th>
              {rows[m].d.map((d, i) => (
                <td key={i} className={`px-4 py-2 text-right font-mono tabular-nums ${d > 1 ? "text-danger" : d === 1 ? "text-warn" : "text-fg-muted"}`}>
                  {d}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- ECB vs CBC picture ---------- */

/** A grayscale 24-bit BMP (one byte per pixel → gray level) as a data URI. */
function bmp(pixels: readonly number[], w: number, h: number): string {
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const size = 54 + rowSize * h;
  const b = new Uint8Array(size);
  const dv = new DataView(b.buffer);
  b[0] = 0x42;
  b[1] = 0x4d;
  dv.setUint32(2, size, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, w, true);
  dv.setInt32(22, h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  for (let y = 0; y < h; y++) {
    const row = 54 + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      const v = pixels[y * w + x];
      b[row + 3 * x] = v;
      b[row + 3 * x + 1] = v;
      b[row + 3 * x + 2] = v;
    }
  }
  let s = "";
  for (const byte of b) s += String.fromCharCode(byte);
  return `data:image/bmp;base64,${btoa(s)}`;
}

/**
 * The padlock picture (an original 64 × 48 bitmap, one byte per pixel),
 * encrypted with DES in ECB and in CBC. Each ciphertext byte is drawn as a
 * gray level, so a repeated 8-byte block shows up as a repeated texture.
 */
export function EcbCbcPicture({ keyHex = "AABB09182736CCDD", iv = "0123456789ABCDEF" }: { keyHex?: string; iv?: string }) {
  const { width: w, height: h } = PICTURE;
  const des = desCipher(keyHex);
  const pic = padlockBitmap();
  const e = encryptBytes(des, pic, "ecb");
  const c = encryptBytes(des, pic, "cbc", hexToBits(iv));
  const total = pic.length / 8;
  const panels: { src: string; name: string; note: ReactNode; alt: string }[] = [
    {
      src: bmp(pic, w, h),
      name: "Originalul",
      note: <>{repeatedBlocks(pic, 64)} din {total} de blocuri repetă un bloc anterior</>,
      alt: "Un lacăt gri închis cu toartă gri deschis, pe fond aproape alb. Gaura cheii este albă.",
    },
    {
      src: bmp(e, w, h),
      name: "ECB",
      note: <>tot {repeatedBlocks(e, 64)} de blocuri repetate: forma rămâne</>,
      alt: "Același lacăt, desenat acum din dungi de zgomot: fondul are o textură, corpul alta, toarta alta. Conturul lacătului se vede clar.",
    },
    {
      src: bmp(c, w, h),
      name: "CBC",
      note: <>{repeatedBlocks(c, 64)} blocuri repetate: zgomot uniform</>,
      alt: "Zgomot gri uniform pe toată imaginea; nu se vede niciun contur.",
    },
  ];
  return (
    <figure className="not-prose my-7">
      <div className="grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-4 shadow-[var(--shadow-sm)] sm:grid-cols-3 sm:p-5">
        {panels.map((p) => (
          <div key={p.name} className="grid gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URI, static export */}
            <img src={p.src} alt={p.alt} width={w * 4} height={h * 4} className="aspect-[4/3] w-full rounded-[var(--radius-sm)] border border-separator [image-rendering:pixelated]" />
            <div className="text-[0.9375rem] font-semibold text-fg">{p.name}</div>
            <div className="text-caption text-fg-muted">{p.note}</div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption mt-2.5 px-1 text-fg-muted">
        Un desen de {w} × {h} pixeli, un octet pe pixel, criptat cu DES (cheia {keyHex}) în ECB și în CBC (IV = {iv}). Fiecare octet de criptotext e desenat ca nuanță de gri; un bloc DES are 8 pixeli alăturați.
      </figcaption>
    </figure>
  );
}

/* ---------- mode diagrams (original SVG) ---------- */

const C = { fg: "var(--fg)", muted: "var(--fg-muted)", accent: "var(--accent)", note: "var(--note)", success: "var(--success)", bg: "var(--bg)", line: "var(--separator)" };

function Box({ x, y, w, h, children, tone = "plain" }: { x: number; y: number; w: number; h: number; children: ReactNode; tone?: "plain" | "cipher" | "note" }) {
  const fill = tone === "cipher" ? "var(--accent-soft)" : tone === "note" ? "var(--note-soft)" : C.bg;
  const stroke = tone === "cipher" ? C.accent : tone === "note" ? C.note : C.muted;
  const color = tone === "cipher" ? C.accent : tone === "note" ? C.note : C.fg;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={fill} stroke={stroke} strokeWidth={1.4} />
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize={14} fill={color} fontWeight={tone === "cipher" ? 600 : 500}>
        {children}
      </text>
    </g>
  );
}

/** "E" with a subscript "K", inside an SVG <text>. */
const Sub = ({ b, s }: { b: string; s: string }) => (
  <>
    {b}
    <tspan dy={4} fontSize={11}>
      {s}
    </tspan>
  </>
);

function Xor({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={11} fill="var(--bg-elevated)" stroke={C.accent} strokeWidth={1.5} />
      <path d={`M${cx - 7} ${cy}H${cx + 7}M${cx} ${cy - 7}V${cy + 7}`} stroke={C.accent} strokeWidth={1.5} />
    </g>
  );
}

const Arrow = ({ d, id, dashed, tone }: { d: string; id: string; dashed?: boolean; tone?: string }) => (
  <path d={d} fill="none" stroke={tone ?? C.muted} strokeWidth={1.3} strokeDasharray={dashed ? "4 3" : undefined} markerEnd={`url(#${id})`} />
);

/**
 * Three blocks of a mode, encryption (or CBC decryption with `mode="cbc-dec"`).
 * Put it inside <Figure> with a caption and a description.
 */
export function ModeDiagram({ mode }: { mode: Mode | "cbc-dec" }) {
  const id = `mode-arrow-${mode}`;
  const cols = [180, 360, 540];
  const parts: ReactNode[] = [];
  const W = 640;
  let H = 250;

  if (mode === "ecb") {
    H = 220;
    cols.forEach((cx, j) => {
      const i = j + 1;
      parts.push(
        <g key={j}>
          <Box x={cx - 40} y={14} w={80} h={30}>{`x${sub(i)}`}</Box>
          <Arrow id={id} d={`M${cx} 44V86`} />
          <Box x={cx - 40} y={88} w={80} h={34} tone="cipher"><Sub b="E" s="K" /></Box>
          <Arrow id={id} d={`M${cx} 122V164`} />
          <Box x={cx - 40} y={166} w={80} h={30} tone="note">{`c${sub(i)}`}</Box>
        </g>,
      );
    });
  }

  if (mode === "cbc") {
    cols.forEach((cx, j) => {
      const i = j + 1;
      parts.push(
        <g key={j}>
          <Box x={cx - 40} y={14} w={80} h={30}>{`x${sub(i)}`}</Box>
          <Arrow id={id} d={`M${cx} 44V77`} />
          <Xor cx={cx} cy={90} />
          <Arrow id={id} d={`M${cx} 101V128`} />
          <Box x={cx - 40} y={130} w={80} h={34} tone="cipher"><Sub b="E" s="K" /></Box>
          <Arrow id={id} d={`M${cx} 164V194`} />
          <Box x={cx - 40} y={196} w={80} h={30} tone="note">{`c${sub(i)}`}</Box>
          {j < 2 ? <Arrow id={id} tone={C.note} d={`M${cx + 40} 211H${cx + 90}V90H${cols[j + 1] - 13}`} /> : null}
        </g>,
      );
    });
    parts.push(
      <g key="iv">
        <Box x={8} y={75} w={96} h={30} tone="note">IV = c₀</Box>
        <Arrow id={id} tone={C.note} d={`M104 90H${cols[0] - 13}`} />
      </g>,
    );
  }

  if (mode === "cbc-dec") {
    cols.forEach((cx, j) => {
      const i = j + 1;
      parts.push(
        <g key={j}>
          <Box x={cx - 40} y={14} w={80} h={30} tone="note">{`c${sub(i)}`}</Box>
          <Arrow id={id} d={`M${cx} 44V76`} />
          <Box x={cx - 40} y={78} w={80} h={34} tone="cipher"><Sub b="D" s="K" /></Box>
          <Arrow id={id} d={`M${cx} 112V147`} />
          <Xor cx={cx} cy={160} />
          <Arrow id={id} d={`M${cx} 171V194`} />
          <Box x={cx - 40} y={196} w={80} h={30}>{`x${sub(i)}`}</Box>
          {j < 2 ? <Arrow id={id} tone={C.note} d={`M${cx + 40} 29H${cx + 90}V160H${cols[j + 1] - 13}`} /> : null}
        </g>,
      );
    });
    parts.push(
      <g key="iv">
        <Box x={8} y={145} w={96} h={30} tone="note">IV = c₀</Box>
        <Arrow id={id} tone={C.note} d={`M104 160H${cols[0] - 13}`} />
      </g>,
    );
  }

  if (mode === "cfb" || mode === "ofb" || mode === "ctr") {
    H = 290;
    cols.forEach((cx, j) => {
      const i = j + 1;
      const reg = mode === "ctr" ? (j === 0 ? "T₁ = ctr" : `T${sub(i)} = ctr + ${j}`) : j === 0 ? "I₁ = IV" : `I${sub(i)}`;
      parts.push(
        <g key={j}>
          <Box x={cx - 50} y={14} w={100} h={30} tone={mode === "ctr" || j === 0 ? "note" : "plain"}>{reg}</Box>
          <Arrow id={id} d={`M${cx} 44V76`} />
          <Box x={cx - 40} y={78} w={80} h={34} tone="cipher"><Sub b="E" s="K" /></Box>
          <Arrow id={id} d={`M${cx} 112V177`} />
          <text x={cx + 8} y={150} fontSize={13} fill={C.muted}>
            {mode === "cfb" ? `MSBₛ(O${sub(i)})` : `O${sub(i)}`}
          </text>
          <Xor cx={cx} cy={190} />
          <text x={cx - 72} y={195} fontSize={14} fill={C.fg} textAnchor="end">{`x${sub(i)}`}</text>
          <Arrow id={id} d={`M${cx - 66} 190H${cx - 13}`} />
          <Arrow id={id} d={`M${cx} 201V234`} />
          <Box x={cx - 40} y={236} w={80} h={30} tone="note">{`c${sub(i)}`}</Box>
          {j < 2 && mode === "cfb" ? <Arrow id={id} tone={C.note} d={`M${cx + 40} 251H${cx + 90}V36H${cols[j + 1] - 52}`} /> : null}
          {j < 2 && mode === "ofb" ? <Arrow id={id} tone={C.accent} d={`M${cx} 128H${cx + 90}V29H${cols[j + 1] - 52}`} /> : null}
          {j < 2 && mode === "cfb" ? <Arrow id={id} dashed d={`M${cx + 50} 22H${cols[j + 1] - 52}`} /> : null}
          {j < 2 && mode === "ctr" ? <Arrow id={id} dashed d={`M${cx + 50} 29H${cols[j + 1] - 52}`} /> : null}
        </g>,
      );
    });
  }

  const legend: Record<string, string> = {
    ecb: "Fiecare bloc trece singur prin cifru.",
    cbc: "cᵢ = E(xᵢ ⊕ cᵢ₋₁): fiecare criptobloc intră în blocul următor.",
    "cbc-dec": "xᵢ = D(cᵢ) ⊕ cᵢ₋₁: blocul anterior de criptotext anulează XOR-ul.",
    cfb: "Registrul se deplasează cu s biți (punctat) și primește segmentul de criptotext cᵢ.",
    ofb: "Ieșirea cifrului Oᵢ devine intrarea următoare; criptotextul nu se întoarce.",
    ctr: "Contorul crește cu 1 (punctat); blocurile nu depind unele de altele.",
  };

  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} width={W} role="presentation" fontFamily="var(--font-sans)">
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill={C.muted} />
        </marker>
      </defs>
      {parts}
      <text x={W / 2} y={H + 14} fontSize={13} textAnchor="middle" fill={C.muted}>
        {legend[mode]}
      </text>
    </svg>
  );
}
