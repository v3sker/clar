/**
 * Module 6e (hash-functions), lessons sponge-and-sha-3 and mac. Every value
 * comes from ../lib/hash/keccak and ../lib/hash/mac (tested); these
 * components only lay it out.
 */
import type { ReactNode } from "react";
import { BitGrid } from "@/components/mdx/BitGrid";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { aesCipher } from "../lib/block/modes";
import { bitsToHex as upperHex, hexToBits } from "../lib/block/bits";
import { idx, roundTrace, sha3Pad, spongeTrace, xorInto, zeroState, type State } from "../lib/hash/keccak";
import { cbcMacForgery, cmacSubkeys, cmacSubkeysRotated, cmacTrace, hmacTrace, naiveMac, sha256Extend, SHA256_FN } from "../lib/hash/mac";
import { toHex, utf8 } from "../lib/hash/words";

const hx = (bits: string) => upperHex(bits).toLowerCase();
const C = { fg: "var(--fg)", muted: "var(--fg-muted)", accent: "var(--accent)", note: "var(--note)", bg: "var(--bg)" };


/** Long hex values in the chips get a space every 8 digits, so they can wrap on a phone. */
const fit = (steps: StepData[]): StepData[] =>
  steps.map((st) => ({
    ...st,
    values: st.values && Object.fromEntries(Object.entries(st.values).map(([k, v]) => [k, typeof v === "string" && /^[0-9a-f]{17,}$/.test(v) ? v.replace(/(.{8})(?=.)/g, "$1 ") : v])),
  }));

/* ---------- shared SVG parts ---------- */

type Tone = "plain" | "cipher" | "note";
function Box({ x, y, w, h, children, tone = "plain", size = 14 }: { x: number; y: number; w: number; h: number; children: ReactNode; tone?: Tone; size?: number }) {
  const fill = tone === "cipher" ? "var(--accent-soft)" : tone === "note" ? "var(--note-soft)" : C.bg;
  const stroke = tone === "cipher" ? C.accent : tone === "note" ? C.note : C.muted;
  const color = tone === "cipher" ? C.accent : tone === "note" ? C.note : C.fg;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={fill} stroke={stroke} strokeWidth={1.4} />
      <text x={x + w / 2} y={y + h / 2 + size / 3} textAnchor="middle" fontSize={size} fill={color} fontWeight={tone === "cipher" ? 600 : 500}>
        {children}
      </text>
    </g>
  );
}
const Xor = ({ cx, cy }: { cx: number; cy: number }) => (
  <g>
    <circle cx={cx} cy={cy} r={11} fill="var(--bg-elevated)" stroke={C.accent} strokeWidth={1.5} />
    <path d={`M${cx - 7} ${cy}H${cx + 7}M${cx} ${cy - 7}V${cy + 7}`} stroke={C.accent} strokeWidth={1.5} />
  </g>
);
const Arrow = ({ d, id, tone, dashed }: { d: string; id: string; tone?: string; dashed?: boolean }) => (
  <path d={d} fill="none" stroke={tone ?? C.muted} strokeWidth={1.3} strokeDasharray={dashed ? "4 3" : undefined} markerEnd={`url(#${id})`} />
);
const Defs = ({ id }: { id: string }) => (
  <defs>
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 10 5 0 10z" fill={C.muted} />
    </marker>
  </defs>
);
const Svg = ({ w, h, children }: { w: number; h: number; children: ReactNode }) => (
  <svg viewBox={`0 0 ${w} ${h}`} width={w} role="presentation" fontFamily="var(--font-sans)" className="h-auto max-w-full">
    {children}
  </svg>
);
const Txt = ({ x, y, children, anchor = "middle", size = 13, fill = C.muted }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; size?: number; fill?: string }) => (
  <text x={x} y={y} fontSize={size} textAnchor={anchor} fill={fill}>
    {children}
  </text>
);

/* ---------- lane view of the 5 × 5 state ---------- */

const abbr = (v: bigint) => (v === 0n ? "0" : v.toString(16).padStart(16, "0").replace(/^(.{4}).{8}(.{4})$/, "$1…$2"));

/** The Keccak state as a 5 × 5 table of lanes (x across, y down); lanes that differ from `prev` are lit. */
export function LaneGrid({ state, prev, label }: { state: State; prev?: State; label?: string }) {
  const changed = (i: number) => (prev ? prev[i] !== state[i] : false);
  const n = prev ? state.filter((_, i) => changed(i)).length : 0;
  return (
    <figure data-lanegrid className="not-prose my-0 w-full min-w-0 overflow-hidden rounded-[var(--radius-md)] border border-separator bg-bg-elevated p-3" role="group" aria-label={label ?? "Starea Keccak, 5 × 5 lanuri"}>
      <div className="grid grid-cols-[1.2rem_repeat(5,minmax(0,1fr))] gap-1 font-mono text-[0.6875rem] sm:text-xs" aria-hidden>
        <div />
        {[0, 1, 2, 3, 4].map((x) => (
          <div key={x} className="text-center font-sans text-caption text-fg-muted">
            x={x}
          </div>
        ))}
        {[0, 1, 2, 3, 4].map((y) => (
          <div key={y} className="contents">
            <div className="flex items-center font-sans text-caption text-fg-muted">y{y}</div>
            {[0, 1, 2, 3, 4].map((x) => {
              const i = idx(x, y);
              return (
                <div key={x} title={state[i].toString(16).padStart(16, "0")} className={`rounded-[var(--radius-sm)] px-0.5 py-1 text-center tabular-nums ${changed(i) ? "bg-accent-soft text-accent" : state[i] === 0n ? "text-fg-muted" : "bg-note-soft text-note"}`}>
                  {abbr(state[i])}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="sr-only">
        {[0, 1, 2, 3, 4].flatMap((y) => [0, 1, 2, 3, 4].map((x) => <li key={`${x}${y}`}>{`lanul (${x}, ${y}): ${state[idx(x, y)].toString(16).padStart(16, "0")}`}</li>))}
      </ul>
      {prev ? <figcaption className="text-caption mt-2 text-fg-muted">{n === 0 ? "Niciun lan nu s-a schimbat." : `${n} din 25 de lanuri s-au schimbat (colorate).`} Lanurile goale (0) sunt gri; 64 de biți per lan, aici scurtați la 4 + 4 cifre hex.</figcaption> : null}
    </figure>
  );
}

/* ---------- sponge ---------- */

/** Absorb two blocks, squeeze one: the sponge with its rate r and capacity c. */
export function SpongeDiagram() {
  const id = "sponge-arrow";
  const W = 460;
  const H = 214;
  return (
    <Svg w={W} h={H}>
      <Defs id={id} />
      {/* state 0 */}
      <Box x={14} y={70} w={54} h={40} tone="note" size={13}>r: 0</Box>
      <Box x={14} y={110} w={54} h={40} size={13}>c: 0</Box>
      {/* absorb 1 */}
      <Box x={92} y={6} w={36} h={28} tone="note" size={13}>P₀</Box>
      <Arrow id={id} tone={C.note} d="M110 34V78" />
      <Xor cx={110} cy={90} />
      <Arrow id={id} d="M68 90H97" />
      <Arrow id={id} d="M68 130H158" />
      <Arrow id={id} d="M121 90H158" />
      <Box x={158} y={70} w={44} h={80} tone="cipher" size={13}>f</Box>
      {/* absorb 2 */}
      <Box x={226} y={6} w={36} h={28} tone="note" size={13}>P₁</Box>
      <Arrow id={id} tone={C.note} d="M244 34V78" />
      <Xor cx={244} cy={90} />
      <Arrow id={id} d="M202 90H231" />
      <Arrow id={id} d="M202 130H292" />
      <Arrow id={id} d="M255 90H292" />
      <Box x={292} y={70} w={44} h={80} tone="cipher" size={13}>f</Box>
      {/* squeeze */}
      <Arrow id={id} d="M336 90H368" />
      <Box x={368} y={70} w={54} h={40} tone="note" size={13}>Z₀</Box>
      <Arrow id={id} dashed d="M336 130H368" />
      <Txt x={395} y={140} size={12}>c nu iese</Txt>
      <path d="M92 168H336" stroke={C.muted} strokeWidth={1} />
      <path d="M92 164v8M336 164v8" stroke={C.muted} strokeWidth={1} />
      <Txt x={214} y={188}>absorbție (Pᵢ ⊕ partea r)</Txt>
      <Txt x={395} y={188}>stoarcere</Txt>
          </Svg>
  );
}

const grp = (b: Uint8Array) => toHex(b);

/** SHA-3 on a short ASCII message, step by step, with the state as lanes. */
export function SpongeSteps({ message = "Clar", bits = 256, title }: { message?: string; bits?: 224 | 256 | 384 | 512; title?: string }) {
  const m = utf8(message);
  const t = spongeTrace(m, bits);
  const r = t.params.r / 8;
  const steps: StepData[] = [];
  const padBlock = t.padded.subarray(0, r);
  steps.push({
    title: "Completarea pad10*1",
    values: { mesaj: `${m.length} octeți`, "r": `${r} octeți`, blocuri: t.absorb.length },
    detail: (
      <>
        Mesajul „{message}” are {m.length} octeți, iar un bloc are r = {r}. Se adaugă biții de domeniu 01 și completarea 10*1: în octeți, 06 după mesaj și 80 la sfârșitul blocului, cu zerouri între ele. Rezultă {t.absorb.length === 1 ? "un singur bloc" : `${t.absorb.length} blocuri`}.
      </>
    ),
    visual: (
      <BitGrid
        format="hex"
        rows={[
          { label: "primii 8", value: grp(padBlock.subarray(0, 8)), highlight: `0-${Math.min(m.length, 8) - 1}` },
          { label: `ultimii 8 (octeții ${r - 8}–${r - 1})`, value: grp(padBlock.subarray(r - 8)), highlight: "7" },
        ]}
      />
    ),
  });
  let prev: State = zeroState();
  t.absorb.forEach((a, k) => {
    const x = xorInto(prev, a.block);
    steps.push({
      title: `Absorbție ${k + 1}: Pᵢ ⊕ starea`,
      values: { "lanuri schimbate": x.filter((v, i) => v !== prev[i]).length },
      detail: <>Blocul P{k === 0 ? "₀" : "ᵢ"} intră prin XOR în primii r = {r * 8} de biți ai stării. Ultimii c = {t.params.c} de biți nu sunt atinși de mesaj.</>,
      visual: <LaneGrid state={x} prev={prev} />,
    });
    steps.push({
      title: `Absorbție ${k + 1}: Keccak-f[1600]`,
      values: { "lanuri schimbate": a.permuted.filter((v, i) => v !== x[i]).length },
      detail: <>24 de runde amestecă toate cele 1600 de biți: fiecare bit al stării depinde acum de toți biții blocului absorbit.</>,
      visual: <LaneGrid state={a.permuted} prev={x} />,
    });
    prev = a.permuted;
  });
  steps.push({
    title: "Stoarcere",
    values: { d: `${t.params.d} biți`, rezumat: toHex(t.digest) },
    detail: (
      <>
        Se citesc primii d = {t.params.d} de biți din partea r (d ≤ r, deci o singură citire). Capacitatea c = {t.params.c} nu se citește niciodată.
      </>
    ),
    visual: <BitGrid format="hex" group={4} wrap={16} rows={[{ label: t.params.name, value: toHex(t.digest), tone: "accent", highlight: `0-${t.digest.length - 1}` }]} />,
  });
  return <Stepper title={title ?? `${t.params.name}(„${message}”)`} steps={fit(steps)} columns={["lanuri schimbate", "d", "rezumat"]} />;
}

const STEP_TEXT: Record<string, { title: string; text: ReactNode }> = {
  θ: { title: "θ (theta): paritatea coloanelor", text: <>Fiecare lan primește XOR cu paritatea a două coloane vecine, una rotită cu 1. Un bit schimbat influențează 11 biți.</> },
  ρ: { title: "ρ (rho): rotiri diferite", text: <>Fiecare lan se rotește cu un număr propriu de poziții (0, 1, 3, 6, 10, …). Biții unui lan ajung la poziții diferite, fiecare în altă coloană.</> },
  π: { title: "π (pi): lanurile își schimbă locul", text: <>Cele 25 de lanuri se amestecă în pătrat, după regula (x, y) → (y, 2x + 3y). Așa se răspândește difuzia între rânduri și coloane.</> },
  χ: { title: "χ (chi): singurul pas neliniar", text: <>Pe fiecare rând: a[x] ⊕ (NOT a[x+1] AND a[x+2]). Doar acest pas nu este liniar; fără el, tot Keccak-f ar fi o transformare liniară.</> },
  ι: { title: "ι (iota): constanta rundei", text: <>Un XOR cu constanta rundei RC[i] doar în lanul (0, 0). Rupe simetria dintre runde, ca rundele să nu fie identice.</> },
};

/** One Keccak round, step by step, starting from the state after absorbing `message`. */
export function KeccakRoundSteps({ message = "Clar", round = 0, title }: { message?: string; round?: number; title?: string }) {
  const A = xorInto(zeroState(), sha3Pad(utf8(message), 136));
  const t = roundTrace(A, round);
  const steps: StepData[] = [
    {
      title: "Starea de intrare",
      values: { "lanuri nenule": A.filter((v) => v !== 0n).length },
      detail: <>Starea după absorbția mesajului „{message}” (cu completarea SHA3-256). Mesajul ocupă doar câteva octeți din lanul (0, 0), iar restul stării este zero, în afară de octetul final 80.</>,
      visual: <LaneGrid state={A} />,
    },
    ...t.steps.map((s, k) => {
      const before = k === 0 ? A : t.steps[k - 1].state;
      return {
        title: STEP_TEXT[s.name].title,
        values: { "lanuri schimbate": s.state.filter((v, i) => v !== before[i]).length, "lanuri nenule": s.state.filter((v) => v !== 0n).length },
        detail: STEP_TEXT[s.name].text,
        visual: <LaneGrid state={s.state} prev={before} />,
      } satisfies StepData;
    }),
  ];
  return <Stepper title={title ?? `Runda ${round} din Keccak-f[1600]`} steps={fit(steps)} />;
}

/* ---------- HMAC ---------- */

/** Data flow of HMAC: two hash calls, two masks of the same key. */
export function HmacDiagram() {
  const id = "hmac-arrow";
  const W = 380;
  const H = 400;
  return (
    <Svg w={W} h={H}>
      <Defs id={id} />
      <Box x={130} y={8} w={120} h={30} tone="note">cheia K</Box>
      <Arrow id={id} d="M190 38V60" />
      <Box x={110} y={62} w={160} h={34}>K₀ (B octeți)</Box>
      <Txt x={190} y={112} size={12}>completat cu 00 sau hash-uit, dacă K are mai mult de B octeți</Txt>
      {/* left branch */}
      <Arrow id={id} d="M150 96V124H80V150" />
      <Xor cx={80} cy={162} />
      <Txt x={80} y={140} size={12} anchor="end">ipad = 36</Txt>
      <Arrow id={id} d="M80 173V204" />
      <Box x={20} y={206} w={120} h={30} tone="note">‖ mesajul m</Box>
      <Arrow id={id} d="M80 236V262" />
      <Box x={36} y={264} w={88} h={32} tone="cipher">H</Box>
      <Txt x={80} y={314} size={12}>valoarea interioară</Txt>
      {/* right branch */}
      <Arrow id={id} d="M230 96V124H300V150" />
      <Xor cx={300} cy={162} />
      <Txt x={300} y={140} size={12} anchor="start">opad = 5c</Txt>
      <Arrow id={id} d="M300 173V204" />
      <Box x={240} y={206} w={120} h={30} tone="note">‖ val. interioară</Box>
      <Arrow id={id} d="M300 236V262" />
      <Box x={256} y={264} w={88} h={32} tone="cipher">H</Box>
      <Arrow id={id} tone={C.note} d="M124 280H190V250H240" />
      <Arrow id={id} d="M300 296V336" />
      <Box x={240} y={338} w={120} h={32} tone="note">eticheta MAC</Box>
      <Txt x={W / 2} y={H - 8} size={12}>HMAC(K, m) = H((K₀ ⊕ opad) ‖ H((K₀ ⊕ ipad) ‖ m))</Txt>
    </Svg>
  );
}

const hexBytes = (b: Uint8Array) => toHex(b);

/** HMAC on a message: the five values of the algorithm, from the tested trace. */
export function HmacSteps({ keyText = "cheie", keyHex, message = "Hi There", title }: { keyText?: string; keyHex?: string; message?: string; title?: string }) {
  const key = keyHex ? new Uint8Array(keyHex.match(/../g)!.map((h) => parseInt(h, 16))) : utf8(keyText);
  const t = hmacTrace(SHA256_FN, key, utf8(message));
  const B = SHA256_FN.B;
  const nonzero = key.length;
  const wrapRow = { format: "hex" as const, group: 4, wrap: 16 };
  const steps: StepData[] = [
    {
      title: "K₀: cheia adusă la B octeți",
      values: { B: `${B} octeți`, "cheia": `${key.length} octeți` },
      detail: <>B = {B} pentru SHA-256. Cheia are {key.length} octeți{key.length > B ? ", mai mult decât B: se aplică hash și apoi se completează" : ", mai puțin decât B: se completează la dreapta cu zerouri"}.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "K₀", value: hexBytes(t.K0), highlight: `0-${Math.min(nonzero, B) - 1}` }]} />,
    },
    {
      title: "K₀ ⊕ ipad",
      values: { ipad: "36 repetat" },
      detail: <>Fiecare octet al lui K₀ trece prin XOR cu 36.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "K₀", value: hexBytes(t.K0) }, { label: "ipad", value: "36".repeat(B), op: "xor", tone: "note" }, { label: "K₀⊕ipad", value: hexBytes(t.K0xIpad), result: true }]} />,
    },
    {
      title: "Hash interior",
      values: { interior: hexBytes(t.inner) },
      detail: <>H((K₀ ⊕ ipad) ‖ m) pentru m = „{message}”. Primul bloc al intrării este cheia mascată, apoi vine mesajul.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "interior", value: hexBytes(t.inner), tone: "accent", highlight: "0-31" }]} />,
    },
    {
      title: "K₀ ⊕ opad",
      values: { opad: "5c repetat" },
      detail: <>Aceeași cheie K₀, mascată acum cu 5c.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "K₀", value: hexBytes(t.K0) }, { label: "opad", value: "5c".repeat(B), op: "xor", tone: "note" }, { label: "K₀⊕opad", value: hexBytes(t.K0xOpad), result: true }]} />,
    },
    {
      title: "Hash exterior: eticheta",
      values: { eticheta: hexBytes(t.outer) },
      detail: <>H((K₀ ⊕ opad) ‖ valoarea interioară). Rezultatul este eticheta HMAC-SHA-256 de {t.outer.length} octeți.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "HMAC", value: hexBytes(t.outer), tone: "accent", result: true }]} />,
    },
  ];
  return <Stepper title={title ?? `HMAC-SHA-256, mesajul „${message}”`} steps={fit(steps)} columns={["interior", "eticheta"]} />;
}

/** The length extension attack on h(K ‖ M), computed; and what HMAC does to it. */
export function ExtensionSteps({ keyText = "cheie-secreta-16", message = "suma=100&catre=Bob", ext = "&suma=9999&catre=Eva", title }: { keyText?: string; message?: string; ext?: string; title?: string }) {
  const K = utf8(keyText);
  const M = utf8(message);
  const old = naiveMac(SHA256_FN, K, M);
  const f = sha256Extend(old, K.length + M.length, utf8(ext));
  const forgedMsg = new Uint8Array([...M, ...f.suffix]);
  const real = naiveMac(SHA256_FN, K, forgedMsg);
  const wrapRow = { format: "hex" as const, group: 4, wrap: 16 };
  const steps: StepData[] = [
    {
      title: "Ce știe Eva",
      values: { mesaj: message, "|K|": `${K.length} octeți`, eticheta: toHex(old) },
      detail: <>Eva vede mesajul M, eticheta h(K ‖ M) și lungimea cheii. Cheia K nu o vede.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "h(K‖M)", value: toHex(old), tone: "note" }]} />,
    },
    {
      title: "Completarea pe care SHA-256 a adăugat-o deja",
      values: { "octeți de completare": f.glue.length },
      detail: <>Eva știe |K ‖ M| = {K.length + M.length} octeți, deci poate calcula exact completarea (bitul 1, zerourile și lungimea). Ea este „lipiciul” dintre M și continuarea ei.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "completare", value: toHex(f.glue), tone: "warn" }]} />,
    },
    {
      title: "Pornește din starea finală",
      values: { "H₀…H₇": f.start.join(" ") },
      detail: <>Eticheta este chiar starea internă a lui SHA-256 după ultimul bloc: opt cuvinte de 32 de biți. Eva le folosește ca valoare de pornire și hash-uiește doar continuarea „{ext}”.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "stare", value: toHex(old), tone: "note" }]} />,
    },
    {
      title: "Eticheta falsă",
      values: { "mesaj nou": `M ‖ completare ‖ ${ext}`, eticheta: toHex(f.tag) },
      detail: <>Eva trimite M ‖ completare ‖ „{ext}” cu eticheta calculată. Serverul calculează h(K ‖ mesajul nou) și obține {toHex(real) === toHex(f.tag) ? "exact aceeași valoare" : "altă valoare"}: eticheta se verifică, deși Eva n-a cunoscut K.</>,
      visual: <BitGrid {...wrapRow} rows={[{ label: "falsă", value: toHex(f.tag), tone: "accent" }, { label: "h(K‖M′)", value: toHex(real), tone: "success", result: true }]} />,
    },
  ];
  return <Stepper title={title ?? "Atac prin extinderea lungimii asupra h(K ‖ M)"} steps={fit(steps)} columns={["eticheta"]} />;
}

/* ---------- CBC-MAC and CMAC ---------- */

const AES_KEY = "2b7e151628aed2a6abf7158809cf4f3c";
const aes = () => aesCipher(AES_KEY);

/** CBC-MAC forgery: from the tag T of one block m, the message m ‖ (m ⊕ T) has the same tag. */
export function CbcMacForgerySteps({ m = "6bc1bee22e409f96e93d7e117393172a", title }: { m?: string; title?: string }) {
  const f = cbcMacForgery(aes(), hexToBits(m));
  const steps: StepData[] = [
    {
      title: "Eticheta unui bloc",
      values: { m, T: hx(f.T) },
      detail: <>Eva a văzut un mesaj de un bloc, m, și eticheta lui T = E_K(m). Cheia K rămâne secretă.</>,
      visual: <BitGrid format="hex" group={4} rows={[{ label: "m", value: m }, { label: "T = E_K(m)", value: hx(f.T), tone: "note" }]} />,
    },
    {
      title: "Al doilea bloc: m ⊕ T",
      values: { "m ⊕ T": hx(f.second) },
      detail: <>Eva construiește mesajul de două blocuri m ‖ (m ⊕ T). Nu are nevoie de cheie, doar de un XOR.</>,
      visual: <BitGrid format="hex" group={4} rows={[{ label: "m", value: m }, { label: "T", value: hx(f.T), op: "xor", tone: "note" }, { label: "m ⊕ T", value: hx(f.second), result: true }]} />,
    },
    {
      title: "Verificatorul calculează CBC-MAC",
      values: { "bloc 1 → E_K": hx(f.steps[0].out), "bloc 2 intră în E_K ca": hx(f.steps[1].input), eticheta: hx(f.forgedTag) },
      detail: <>După primul bloc, starea este T. Al doilea bloc intră în cifru ca (m ⊕ T) ⊕ T = m, adică exact ca la început, deci ieșirea este din nou T. Eticheta lui m ‖ (m ⊕ T) este aceeași T.</>,
      visual: <BitGrid format="hex" group={4} rows={[{ label: "intrare 2", value: hx(f.steps[1].input) }, { label: "E_K", value: hx(f.forgedTag), result: true, tone: "accent" }]} />,
    },
  ];
  return <Stepper title={title ?? "Falsificarea CBC-MAC pentru mesaje de lungime variabilă"} steps={fit(steps)} columns={["T", "eticheta"]} />;
}

/** Two cases of the last block in CMAC, side by side (stack on a phone). */
export function CmacCases() {
  const one = (variant: "full" | "padded") => {
    const id = `cmac-${variant}`;
    return (
      <Svg w={300} h={236}>
        <Defs id={id} />
        <Box x={12} y={8} w={120} h={30} tone={variant === "full" ? "plain" : "plain"}>{variant === "full" ? "Mₙ (n biți)" : "Mₙ (< n biți)"}</Box>
        {variant === "padded" ? (
          <>
            <Arrow id={id} d="M72 38V54" />
            <Box x={12} y={56} w={120} h={30} tone="note">Mₙ ‖ 1 0…0</Box>
          </>
        ) : null}
        <Arrow id={id} d={variant === "full" ? "M72 38V108" : "M72 86V108"} />
        <Xor cx={72} cy={120} />
        <Box x={176} y={105} w={60} h={30} tone="note">{variant === "full" ? "K₁" : "K₂"}</Box>
        <Arrow id={id} tone={C.note} d="M176 120H85" />
        <Arrow id={id} d="M72 131V150" />
        <Xor cx={72} cy={162} />
        <Txt x={148} y={166} size={12} anchor="start">⊕ Cₙ₋₁ (blocul anterior)</Txt>
        <Arrow id={id} d="M72 173V190" />
        <Box x={32} y={192} w={80} h={32} tone="cipher">E<tspan dy={4} fontSize={11}>K</tspan></Box>
        <Arrow id={id} d="M112 208H160" />
        <Box x={160} y={192} w={96} h={32} tone="note">T (eticheta)</Box>
      </Svg>
    );
  };
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div>
        <div className="text-caption mb-1 text-center font-semibold text-fg">Ultimul bloc este întreg: XOR cu K₁</div>
        {one("full")}
      </div>
      <div>
        <div className="text-caption mb-1 text-center font-semibold text-fg">Ultimul bloc e scurt sau mesajul e gol: completare și K₂</div>
        {one("padded")}
      </div>
    </div>
  );
}

/** CMAC subkeys from L = E_K(0), with the shift and (for the erratum) with a rotation. */
export function CmacSubkeySteps({ title }: { title?: string }) {
  const c = aes();
  const s = cmacSubkeys(c);
  const r = cmacSubkeysRotated(c);
  const g = { format: "hex" as const, group: 4, wrap: 16 };
  const steps: StepData[] = [
    {
      title: "L = E_K(0¹²⁸)",
      values: { L: hx(s.L), "bit de sus": s.L[0] },
      detail: <>Criptezi blocul de zerouri. Bitul cel mai semnificativ al lui L este {s.L[0]}, deci K₁ se obține doar printr-o deplasare la stânga.</>,
      visual: <BitGrid {...g} rows={[{ label: "L", value: hx(s.L) }]} />,
    },
    {
      title: "K₁ = L ≪ 1",
      values: { K1: hx(s.K1) },
      detail: <>Deplasezi L la stânga cu un bit (bitul de sus iese, apare un 0 la dreapta). Fiindcă bitul scos a fost {s.L[0]}, nu se face XOR cu R₁₂₈ = 0¹²⁰10000111.</>,
      visual: <BitGrid {...g} rows={[{ label: "K₁", value: hx(s.K1), tone: "accent" }]} />,
    },
    {
      title: "K₂ = K₁ ≪ 1 ⊕ R₁₂₈",
      values: { K2: hx(s.K2), "bit de sus K₁": s.K1[0] },
      detail: <>Bitul de sus al lui K₁ este {s.K1[0]}, deci după deplasare se face XOR cu R₁₂₈, adică cu 87 în ultimul octet.</>,
      visual: <BitGrid {...g} rows={[{ label: "K₁≪1", value: hx(s.K1.slice(1) + "0") }, { label: "R₁₂₈", value: "00".repeat(15) + "87", op: "xor", tone: "note" }, { label: "K₂", value: hx(s.K2), result: true, tone: "accent" }]} />,
    },
    {
      title: "Greșeala din slide-ul 49: rotire în loc de deplasare",
      values: { "K₂ cu rol": hx(r.K2), "K₂ corect": hx(s.K2) },
      detail: <>Cu rol(K₁, 1) bitul de sus nu dispare, ci reapare în dreapta. Aici bitul era 1, deci ultimul octet iese 3a în loc de 3b. O etichetă calculată cu acest K₂ nu mai coincide cu cea standard.</>,
      visual: <BitGrid {...g} rows={[{ label: "corect", value: hx(s.K2) }, { label: "cu rol", value: hx(r.K2), tone: "danger" }]} diff={[0, 1]} />,
    },
  ];
  return <Stepper title={title ?? "Subcheile CMAC pentru cheia AES din RFC 4493"} steps={fit(steps)} columns={["L", "K1", "K2"]} />;
}

/** CMAC of a prefix of the RFC 4493 message (0, 16, 40 or 64 bytes). */
export function CmacSteps({ bytes = 40, title }: { bytes?: 0 | 16 | 40 | 64; title?: string }) {
  const M = "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710".slice(0, 2 * bytes);
  const t = cmacTrace(aes(), hexToBits(M));
  const g = { format: "hex" as const, group: 4, wrap: 16 };
  const n = t.blocks.length;
  const steps: StepData[] = [
    {
      title: "Blocurile și cazul ultimului bloc",
      values: { octeți: bytes, blocuri: n, caz: t.lastCase === "full" ? "întreg → K₁" : "scurt → K₂" },
      detail:
        t.lastCase === "full" ? (
          <>Mesajul are {bytes} de octeți = {n} {n === 1 ? "bloc întreg" : "blocuri întregi"}. Ultimul bloc se combină prin XOR cu K₁.</>
        ) : (
          <>Mesajul are {bytes} de octeți, deci ultimul bloc{bytes === 0 ? " (gol)" : ` are doar ${bytes % 16} octeți`}. Se completează cu un 1 și zerouri până la 128 de biți și se combină prin XOR cu K₂.</>
        ),
      visual: <BitGrid {...g} rows={[{ label: "ultimul", value: hx(t.lastPadded), tone: "note", highlight: t.lastCase === "padded" ? `${bytes % 16}-15` : undefined }]} />,
    },
    {
      title: "Ultimul bloc ⊕ subcheia",
      values: { subcheia: hx(t.lastCase === "full" ? t.subkeys.K1 : t.subkeys.K2), "bloc mascat": hx(t.lastMasked) },
      detail: <>Subcheia {t.lastCase === "full" ? "K₁" : "K₂"} se adună doar la ultimul bloc; restul mesajului intră ca în CBC-MAC.</>,
      visual: <BitGrid {...g} rows={[{ label: "ultimul", value: hx(t.lastPadded) }, { label: t.lastCase === "full" ? "K₁" : "K₂", value: hx(t.lastCase === "full" ? t.subkeys.K1 : t.subkeys.K2), op: "xor", tone: "note" }, { label: "mascat", value: hx(t.lastMasked), result: true }]} />,
    },
    ...t.steps.map((s) => ({
      title: `CBC-MAC, blocul ${s.i}`,
      values: { intrare: hx(s.input), ieșire: hx(s.out) },
      detail: <>E_K(bloc ⊕ ieșirea anterioară){s.i === t.steps.length ? ": aceasta este eticheta CMAC." : "."}</>,
      visual: <BitGrid {...g} rows={[{ label: s.i === t.steps.length ? "intrare" : "intrare", value: hx(s.input) }, { label: "E_K", value: hx(s.out), result: true, tone: s.i === t.steps.length ? "accent" : undefined }]} />,
    })),
  ];
  return <Stepper title={title ?? `AES-CMAC pe ${bytes} de octeți`} steps={fit(steps)} columns={["subcheia", "intrare", "ieșire"]} />;
}
