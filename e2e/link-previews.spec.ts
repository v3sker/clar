import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Link previews (DESIGN.md §6): every exported page carries Open Graph and
 * Twitter card tags, and the image it names exists in out/ as a 1200×630 PNG.
 * Reads the static export directly; runs once (desktop project).
 */
const OUT = path.join(process.cwd(), "out");
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://clar.example";

function htmlPages(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "_next" ? [] : htmlPages(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
}

function metaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/g)) {
    const key = /\b(?:property|name)="([^"]+)"/.exec(tag)?.[1];
    const value = /\bcontent="([^"]*)"/.exec(tag)?.[1];
    if (key && value !== undefined && !tags.has(key)) tags.set(key, value);
  }
  return tags;
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string) {
  const b = fs.readFileSync(file);
  expect(b.subarray(1, 4).toString("ascii"), `${file} is a PNG`).toBe("PNG");
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "reads files, viewport-independent"));

test("every page has og and twitter tags pointing at a 1200×630 PNG in out/", () => {
  const pages = htmlPages(OUT);
  expect(pages.length).toBeGreaterThan(20);
  const images = new Set<string>();
  for (const file of pages) {
    const rel = path.relative(OUT, file);
    const m = metaTags(fs.readFileSync(file, "utf8"));
    for (const key of ["og:title", "og:description", "og:type", "og:site_name", "og:image", "og:image:alt", "twitter:title", "twitter:image"]) {
      expect(m.get(key), `${rel}: ${key}`).toBeTruthy();
    }
    expect(m.get("og:locale"), rel).toBe("ro_RO");
    expect(m.get("og:image:width"), rel).toBe("1200");
    expect(m.get("og:image:height"), rel).toBe("630");
    expect(m.get("twitter:card"), rel).toBe("summary_large_image");
    const image = m.get("og:image")!;
    expect(image.startsWith(`${SITE}/og/`), `${rel}: absolute og:image under ${SITE}/og/ (got ${image})`).toBe(true);
    images.add(new URL(image).pathname);
  }
  for (const p of images) {
    const file = path.join(OUT, p);
    expect(fs.existsSync(file), `${p} exists in out/`).toBe(true);
    expect(pngSize(file), p).toEqual({ width: 1200, height: 630 });
  }
  expect(images).toContain("/og/clar.png");
});

test("titles and images come from the content", () => {
  const read = (p: string) => metaTags(fs.readFileSync(path.join(OUT, p, "index.html"), "utf8"));
  const home = read("");
  expect(home.get("og:title")).toBe("Clar");
  expect(home.get("og:image")).toBe(`${SITE}/og/clar.png`);

  const course = read("ro/sample-clock-arithmetic");
  expect(course.get("og:title")).toBe("Curs demonstrativ: aritmetica ceasului");
  expect(course.get("og:image")).toBe(`${SITE}/og/ro/sample-clock-arithmetic.png`);

  const lesson = read("ro/sample-clock-arithmetic/clock-arithmetic/what-is-mod");
  expect(lesson.get("og:type")).toBe("article");
  expect(lesson.get("og:url")).toBe(`${SITE}/ro/sample-clock-arithmetic/clock-arithmetic/what-is-mod/`);
  expect(lesson.get("og:image")).toBe(course.get("og:image"));
  expect(lesson.get("og:title")).not.toBe(course.get("og:title"));
});

test("the static server sends preview images as image/png", async ({ request }) => {
  const res = await request.get("/og/clar.png");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});
