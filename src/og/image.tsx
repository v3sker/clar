/**
 * Link-preview images (Open Graph, 1200×630), rendered at build time with
 * `next/og`. DESIGN.md §6 "Link previews": light background so they read in
 * chat apps, Inter (bundled in ./fonts, OFL), the lens as the signature.
 */
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { coverPattern } from "@/components/ui/cover-pattern";
import { lightTokens, resolveSvgTokens, type OgTokens } from "./tokens";

import { OG_SIZE } from "./size";

function fonts() {
  const dir = path.join(process.cwd(), "src/og/fonts");
  return [
    { name: "Inter", data: fs.readFileSync(path.join(dir, "Inter-Regular.woff")), weight: 400 as const, style: "normal" as const },
    { name: "Inter", data: fs.readFileSync(path.join(dir, "Inter-SemiBold.woff")), weight: 600 as const, style: "normal" as const },
  ];
}

const svgSrc = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** The Clar mark (same drawing as the header logo). */
function markSvg(t: OgTokens) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${t.accent}"/><circle cx="12" cy="12" r="6.25" fill="none" stroke="${t["accent-fg"]}" stroke-width="2.25"/><path d="M9.2 9.6a3.6 3.6 0 0 1 2.7-1.4" fill="none" stroke="${t["accent-fg"]}" stroke-width="1.75" stroke-linecap="round"/></svg>`;
}

/**
 * Site image drawing: rows of a dense page, faint; under the lens the same rows
 * are crisp and one of them is the accent (what becomes clear).
 */
function lensPageSvg(t: OgTokens) {
  const W = 480;
  const H = 480;
  const cx = 250;
  const cy = 240;
  const r = 150;
  // Deterministic row widths, a printed page's ragged right edge.
  const widths = [0.92, 0.86, 0.95, 0.7, 0.9, 0.97, 0.82, 0.6, 0.93, 0.88, 0.96, 0.74, 0.9, 0.84, 0.66];
  const rowH = 12;
  const gap = 32;
  const top = (H - (widths.length - 1) * gap - rowH) / 2;
  let faint = "";
  let crisp = "";
  widths.forEach((w, i) => {
    const y = top + i * gap;
    const width = (W - 40) * w;
    faint += `<rect x="20" y="${y}" width="${width}" height="${rowH}" rx="6" fill="${t["fg-muted"]}" opacity="0.16"/>`;
    const fill = i === 7 ? t.accent : t.fg;
    const opacity = i === 7 ? 1 : 0.62;
    crisp += `<rect x="20" y="${y}" width="${width}" height="${rowH}" rx="6" fill="${fill}" opacity="${opacity}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><clipPath id="lens"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>${faint}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${t["bg-elevated"]}"/><g clip-path="url(#lens)">${crisp}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.accent}" stroke-width="7"/></svg>`;
}

/** A course's cover with tokens resolved, or its generated cell pattern (same as `CourseCover`). */
function coverSvg(t: OgTokens, slug: string, cover: string | undefined) {
  if (cover) {
    const svg = resolveSvgTokens(cover, t, t["fg-muted"]);
    return svg.includes("xmlns=") ? svg : svg.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const cells = coverPattern(slug)
    .map(
      (c) =>
        `<rect x="${c.x * 24 + 5}" y="${c.y * 24 + 5}" width="14" height="14" rx="3" fill="${c.on ? t.accent : t["fg-muted"]}" opacity="${c.on ? 0.85 : 0.1}"/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240">${cells}</svg>`;
}

function Brand({ t, size }: { t: OgTokens; size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.42 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered by satori, not the browser */}
      <img src={svgSrc(markSvg(t))} width={size} height={size} alt="" />
      <span style={{ fontSize: size * 0.82, fontWeight: 600, letterSpacing: "-0.02em", color: t.fg }}>Clar</span>
    </div>
  );
}

/** Title size steps down for long titles so they stay within three lines. */
function titleSize(text: string, base: number) {
  if (text.length > 70) return base * 0.72;
  if (text.length > 44) return base * 0.84;
  return base;
}

/** The site-wide image: mark and name, the tagline, the lens over a page. */
export function siteImage(tagline: string) {
  const t = lightTokens();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: t.bg, fontFamily: "Inter", color: t.fg }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "80px 0 88px 88px", width: 680 }}>
          <Brand t={t} size={64} />
          <div style={{ display: "flex", fontSize: 66, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.03em" }}>{tagline}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, paddingRight: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered by satori */}
          <img src={svgSrc(lensPageSvg(t))} width={440} height={440} alt="" />
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts() },
  );
}

/** A course image: its cover on a sunken panel, the title, who it is by. */
export function courseImage(course: { slug: string; title: string; byline: string; cover?: string }) {
  const t = lightTokens();
  return new ImageResponse(
    (
      <div
        style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: t.bg, fontFamily: "Inter", color: t.fg, padding: "64px 80px 72px" }}
      >
        <Brand t={t} size={48} />
        <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 56 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 22 }}>
            <div style={{ display: "flex", fontSize: titleSize(course.title, 60), fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.03em" }}>
              {course.title}
            </div>
            <div style={{ display: "flex", fontSize: 28, lineHeight: 1.35, color: t["fg-muted"] }}>{course.byline}</div>
          </div>
          <div
            style={{
              display: "flex",
              width: 480,
              height: 240,
              borderRadius: 20,
              overflow: "hidden",
              background: t["bg-sunken"],
              border: `2px solid ${t.separator}`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered by satori */}
            <img src={svgSrc(coverSvg(t, course.slug, course.cover))} width={480} height={240} alt="" />
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts() },
  );
}
