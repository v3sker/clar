/**
 * Module 6 (hash-functions), lesson md4-and-md5: tables, the step diagram and
 * the 64-step stepper. Values come from ../lib/hash/md4 and md5 (tested).
 */
import { BitGrid } from "@/components/mdx/BitGrid";
import { Ct } from "@/components/mdx/Math";
import { Stepper, type StepData } from "@/components/mdx/Stepper";
import { MD4_K, MD4_NAMES, MD4_ORDER, MD4_SHIFTS, md4Hex } from "../lib/hash/md4";
import { MD5_K, MD5_NAMES, MD5_SHIFTS, md5Index, md5Hex, md5Run } from "../lib/hash/md5";
import { add32, hex32, lengthField, MD_PAD, mdPad, toHex, utf8 } from "../lib/hash/words";

const FOX = "The quick brown fox jumps over the lazy dog";
const FOG = "The quick brown fox jumps over the lazy cog";

/** Messages of slides 58, 74 and 75, with their digests. */
export function HashVectors({ algo }: { algo: "md4" | "md5" }) {
  const f = algo === "md4" ? md4Hex : md5Hex;
  const rows: [string, string][] = [
    ["mesaj vid", ""],
    ["abc", "abc"],
    [`${FOX.slice(-8)}`, FOX],
    [`${FOG.slice(-8)}`, FOG],
  ];
  return (
    <div className="my-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Mesaj</th>
            <th>{algo === "md4" ? "MD4" : "MD5"} (hex, 128 de biți)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, m]) => (
            <tr key={label}>
              <td>{m === FOX || m === FOG ? <>… {label}</> : label}</td>
              <td>
                <Ct group={8}>{f(utf8(m))}</Ct>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const seq = (a: readonly number[]) => a.join(", ");

/** The per-round table: function, constant, word order, rotations. */
export function RoundTable({ algo }: { algo: "md4" | "md5" }) {
  const md4 = algo === "md4";
  const rounds = md4 ? 3 : 4;
  return (
    <div className="my-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Runda</th>
            <th>Funcția Q</th>
            <th>Constanta K</th>
            <th>Cuvântul X[·] la pașii rundei</th>
            <th>Rotiri (repetate)</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rounds }, (_, r) => (
            <tr key={r}>
              <td>{r + 1}</td>
              <td>{md4 ? MD4_NAMES[r] : MD5_NAMES[r]}</td>
              <td>{md4 ? <Ct>{hex32(MD4_K[r])}</Ct> : <>K[j], câte una pe pas</>}</td>
              <td>{md4 ? seq(MD4_ORDER[r]) : seq(Array.from({ length: 16 }, (_, i) => md5Index(16 * r + i)))}</td>
              <td>{seq(md4 ? MD4_SHIFTS[r] : MD5_SHIFTS[r])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The first 8 constants K[j], generated from the sine. */
export function SineConstants({ count = 8 }: { count?: number }) {
  return (
    <div className="my-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>j</th>
            <th>|sin(j + 1)|</th>
            <th>K[j] = ⌊2³² · |sin(j + 1)|⌋</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: count }, (_, j) => (
            <tr key={j}>
              <td>{j}</td>
              <td>{Math.abs(Math.sin(j + 1)).toFixed(6).replace(".", ",")}</td>
              <td>
                <Ct>{hex32(MD5_K[j])}</Ct>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The length field of a message of `bytes` bytes, little-endian and big-endian. */
export function LengthField({ bytes }: { bytes: number }) {
  const good = lengthField(BigInt(8 * bytes), MD_PAD);
  const bad = lengthField(BigInt(8 * bytes), { ...MD_PAD, endian: "be" });
  return (
    <BitGrid
      format="hex"
      title={`Câmpul de lungime pentru ${bytes} de octeți (ℓ = ${8 * bytes} = 0x${(8 * bytes).toString(16)})`}
      rows={[
        { label: "MD5 (little-endian)", value: toHex(good), tone: "success" },
        { label: "Greșit (big-endian)", value: toHex(bad), tone: "danger" },
      ]}
    />
  );
}

/** The padded blocks of a short message, as the 16 words X[0] … X[15] of block 1. */
export function PaddedWords({ message }: { message: string }) {
  const p = mdPad(utf8(message), MD_PAD);
  return <Ct block label={`Blocul 1 al lui „${message}”, în octeți`} group={8}>{toHex(p.slice(0, 64))}</Ct>;
}

/** Original diagram of one MD5 step (not a copy of slide 73). */
export function Md5StepDiagram() {
  const box = { fill: "var(--accent-soft)", stroke: "var(--accent)", strokeWidth: 1.3 };
  return (
    <svg viewBox="0 0 600 400" width="600" role="presentation" fontFamily="var(--font-sans)">
      <defs>
        <marker id="md5-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="var(--fg-muted)" />
        </marker>
      </defs>
      <g fontSize="13" textAnchor="middle" fontWeight="600" fill="var(--accent)">
        {[
          ["A", 60],
          ["B", 190],
          ["C", 320],
          ["D", 450],
        ].map(([n, x]) => (
          <g key={n}>
            <rect x={Number(x)} y="28" width="80" height="30" rx="7" {...box} />
            <text x={Number(x) + 40} y="48">{n}</text>
          </g>
        ))}
      </g>
      <g stroke="var(--fg-muted)" strokeWidth="1.3" fill="none" markerEnd="url(#md5-arrow)">
        <path d="M230 58V80" />
        <path d="M360 58V80" />
        <path d="M490 58V80" />
        <path d="M100 58V140" />
        <path d="M320 134H116" />
        <path d="M320 180H116" />
        <path d="M320 226H116" />
        <path d="M100 148V162" />
        <path d="M100 194V208" />
        <path d="M100 240V256" />
        <path d="M100 286V334" />
      </g>
      <rect x="190" y="82" width="300" height="30" rx="7" fill="var(--note-soft)" stroke="var(--note)" strokeWidth="1.3" />
      <text x="340" y="102" fontSize="13" textAnchor="middle" fill="var(--note)" fontWeight="600">Q(B, C, D) · F, G, H sau I după rundă</text>
      <path d="M340 112V134" stroke="var(--fg-muted)" strokeWidth="1.3" fill="none" />
      <g fontSize="15" textAnchor="middle" fill="var(--accent)">
        {[148, 194, 240, 348].map((y) => (
          <g key={y}>
            <circle cx="100" cy={y} r="13" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1.4" />
            <text x="100" y={y + 5}>+</text>
          </g>
        ))}
      </g>
      <rect x="55" y="264" width="90" height="26" rx="7" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="1.3" />
      <text x="100" y="282" fontSize="12.5" textAnchor="middle" fill="var(--warn)" fontWeight="600">ROTL · sⱼ</text>
      <g fontSize="12.5" fontWeight="600" fill="var(--success)">
        <text x="330" y="185">X[g(j)] · cuvântul de mesaj</text>
        <text x="330" y="231">K[j] · constanta pasului</text>
      </g>
      <path d="M570 28V12H230V28M570 12V348H116" stroke="var(--danger)" strokeWidth="1.3" strokeDasharray="4 3" fill="none" markerEnd="url(#md5-arrow)" />
      <text x="480" y="340" fontSize="12" textAnchor="middle" fill="var(--danger)" fontWeight="600">+ B (numai la MD5)</text>
      <text x="300" y="384" fontSize="13" textAnchor="middle" fill="var(--fg)">(A, B, C, D) ← (D, B + T, B, C)</text>
      <circle cx="100" cy="348" r="13" fill="var(--bg-elevated)" stroke="var(--danger)" strokeWidth="1.4" />
      <text x="100" y="353" fontSize="15" textAnchor="middle" fill="var(--danger)">+</text>
      <text x="140" y="330" fontSize="12" fill="var(--fg-muted)">T</text>
    </svg>
  );
}

const reg = (r: readonly number[]) => r.map(hex32);

/** The 64 steps of block 1 of `message`, then the state update. */
export function Md5Steps({ message }: { message: string }) {
  const run = md5Run(utf8(message));
  const iv = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  const names = ["A", "B", "C", "D"];
  const steps: StepData[] = [
    {
      title: "Start",
      values: { j: "—", Q: "—", "X[g]": "—", K: "—", s: "—", "A+Q+X+K": "—", ROTL: "—", A: hex32(iv[0]), B: hex32(iv[1]), C: hex32(iv[2]), D: hex32(iv[3]) },
      detail: (
        <>
          Mesajul „{message}” are {run.padded.length / 64 === 1 ? "un singur bloc" : `${run.padded.length / 64} blocuri`} după completare. Registrele pornesc din IV. Urmează 64 de pași: patru runde de câte 16.
        </>
      ),
    },
    ...run.first.map((st): StepData => {
      const [a, b, c, d] = reg(st.after);
      return {
        title: `Pasul ${st.j}`,
        values: { j: st.j, Q: hex32(st.q), "X[g]": hex32(st.x), K: hex32(st.k), s: st.s, "A+Q+X+K": hex32(st.sum), ROTL: hex32(st.rotated), A: a, B: b, C: c, D: d },
        detail: (
          <>
            Runda {st.round}, funcția {st.fn}. Cuvântul este X[{st.g}], rotirea este {st.s}. T = ROTL(<Ct>{hex32(st.sum)}</Ct>, {st.s}) = <Ct>{hex32(st.rotated)}</Ct>; noul B este B + T = <Ct>{b}</Ct>.
          </>
        ),
        visual: <BitGrid format="hex" rows={[{ label: "A+Q+X+K", value: hex32(st.sum) }, { label: `ROTL ${st.s}`, value: hex32(st.rotated), tone: "warn" }]} />,
      };
    }),
  ];
  const last = run.first[63].after;
  const upd = iv.map((v, i) => add32(v, last[i]));
  const single = run.padded.length === 64;
  steps.push({
    title: "Actualizarea stării",
    values: { j: "—", Q: "—", "X[g]": "—", K: "—", s: "—", "A+Q+X+K": "—", ROTL: "—", A: hex32(upd[0]), B: hex32(upd[1]), C: hex32(upd[2]), D: hex32(upd[3]) },
    detail: single ? (
      <>
        Se adună IV la registrele de după pasul 63: {names.map((n, i) => `${n} = ${hex32(upd[i])}`).join(", ")}. Fiecare cuvânt se scrie little-endian, deci digestul este <Ct>{toHex(run.digest)}</Ct>.
      </>
    ) : (
      <>Mesajul are mai multe blocuri: starea de mai sus intră în blocul următor.</>
    ),
  });
  return <Stepper title={`MD5(„${message}”): blocul 1`} steps={steps} columns={["j", "Q", "X[g]", "K", "s", "A+Q+X+K", "ROTL", "A", "B", "C", "D"]} interval={500} />;
}
