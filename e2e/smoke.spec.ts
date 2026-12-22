import { expect, test } from "@playwright/test";

const COURSE = "/ro/web-development-php/";
const LESSON = `${COURSE}php-basics/how-a-web-page-works/`;

test("catalog → course → lesson, next marks it complete, progress survives reload", async ({ page }, info) => {
  await page.goto("/ro/");
  await page.getByRole("link", { name: /Dezvoltare Web Avansată/ }).first().click();
  await expect(page).toHaveURL(COURSE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dezvoltare Web Avansată");
  await expect(page.locator("[data-attribution]").first()).toContainText("publicat pe Moodle USM");

  // Progress renders after hydration: 0 done.
  await expect(page.locator("[data-progress]").first()).toHaveAttribute("data-progress", "0/39");

  await page.getByRole("link", { name: /^Începe/ }).click();
  await expect(page).toHaveURL(LESSON);
  await expect(page.getByRole("heading", { level: 2, name: "Introducere" })).toBeVisible();

  if (info.project.name === "desktop") {
    await expect(page.getByRole("navigation", { name: "Pe această pagină" })).toBeVisible();
  }

  // No "mark complete" button: going to the next page marks this one done.
  const status = page.locator('[data-sidebar-item="php-basics/how-a-web-page-works"] [data-status]');
  await expect(status).toHaveAttribute("data-status", "todo");
  await expect(page.getByTestId("lesson-prev")).toHaveCount(0); // first item of the course
  await page.getByTestId("lesson-next").click();
  await expect(page).toHaveURL(`${COURSE}php-basics/first-script/`);
  await expect(status).toHaveAttribute("data-status", "done");

  await page.reload();
  await expect(page.locator('[data-sidebar-item="php-basics/how-a-web-page-works"] [data-status]')).toHaveAttribute("data-status", "done");
  await expect(page.locator('[data-sidebar-item="php-basics/first-script"]')).toHaveAttribute("aria-current", "page");

  await page.goto(COURSE);
  await expect(page.locator("[data-progress]").first()).toHaveAttribute("data-progress", "1/39");
  await expect(page.locator('[data-item="php-basics/how-a-web-page-works"] [data-status]')).toHaveAttribute("data-status", "done");
  await expect(page.getByRole("link", { name: /Continuă/ })).toHaveAttribute("href", `${COURSE}php-basics/first-script/`);
});

test("math is rendered at build time", async ({ page }) => {
  await page.goto("/ro/cryptography/stream-ciphers/one-time-pad/");
  await expect(page.locator(".katex").first()).toBeVisible();
});

test("no horizontal scroll on lesson and course pages", async ({ page }) => {
  for (const url of ["/", "/ro/", COURSE, LESSON, `${COURSE}php-basics/first-script/`]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});

const SHOWCASE = "/dev/components/";

test("component showcase renders and its interactive parts work", async ({ page }) => {
  await page.goto(SHOWCASE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Componentele MDX");

  // Numbering restarts per page and counts up.
  await expect(page.locator(".example-badge").first()).toBeVisible();

  const stepper = page.locator("[data-stepper]", { hasText: "Euclid" });
  await expect(stepper.locator("tbody tr")).toHaveCount(3); // full table is always there
  await expect(stepper.locator('tr[aria-current="step"]')).toContainText("252");
  await stepper.getByRole("button", { name: "Pasul următor" }).click();
  await expect(stepper.locator('tr[aria-current="step"]')).toContainText("105 = 2·42 + 21");
  await stepper.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(stepper.locator('tr[aria-current="step"]')).toContainText("42 = 2·21 + 0");
  await expect(stepper.getByRole("button", { name: "Pasul următor" })).toBeDisabled();

  const scene = page.locator("[data-scene]").first();
  await scene.getByRole("button", { name: "Scena următoare" }).click();
  await expect(scene.locator("p[aria-live]")).toContainText("Eva");
});

test("scene shows static frames with reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`http://localhost:4320${SHOWCASE}`);
  const scene = page.locator("[data-scene]").first();
  await expect(scene.locator(".scene-static li")).toHaveCount(4);
  await expect(scene.locator(".scene-static")).toBeVisible();
  await expect(scene.locator(".scene-live")).toBeHidden();
  await context.close();
});

test("showcase has no horizontal scroll and is not in the catalog", async ({ page }) => {
  await page.goto(SHOWCASE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.goto("/ro/");
  await expect(page.locator('a[href*="/dev/"]')).toHaveCount(0);
});

test("lesson sidebar: top block static, only the module list scrolls, no scrollbar", async ({ page }, info) => {
  await page.setViewportSize({ width: info.project.name === "desktop" ? 1280 : 390, height: 420 });
  await page.goto(LESSON);
  if (info.project.name !== "desktop") await page.getByRole("button", { name: "Arată cuprinsul cursului" }).click();
  const nav = page.locator("#course-sidebar nav");
  const list = nav.locator("[data-sidebar-scroll]");
  // Open every module so the list overflows the short viewport.
  const closed = list.locator("details:not([open]) summary");
  for (let left = await closed.count(); left > 0; left--) {
    await closed.first().click();
    await expect(closed).toHaveCount(left - 1);
  }
  const m = await list.evaluate((el: HTMLElement) => {
    const cs = getComputedStyle(el);
    return { overflow: cs.overflowY, sw: cs.scrollbarWidth, can: el.scrollHeight > el.clientHeight, bar: el.offsetWidth - el.clientWidth };
  });
  expect(m.overflow).toBe("auto");
  expect(m.sw).toBe("none");
  expect(m.can).toBe(true);
  expect(m.bar).toBe(0);
  const back = nav.getByRole("link", { name: "Înapoi la curs" });
  // Opening the last module may have scrolled the list to its end, where the wheel moves the page instead.
  await list.evaluate((el) => (el.scrollTop = 0));
  await list.hover();
  const before = await back.boundingBox();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await back.boundingBox())?.y).toBe(before?.y);
});

test("home is the landing page; Cursuri and Vezi cursurile open the catalog", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cursuri clare, de la studenți pentru studenți");
  await expect(page.locator(`main a[href="${COURSE}"]`)).toHaveCount(0); // no course grid here
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: /^Vezi cursurile/ }).click();
  await expect(page).toHaveURL("/ro/");
  await page.goto("/about/");
  await page.getByRole("banner").getByRole("link", { name: "Cursuri" }).click();
  await expect(page).toHaveURL("/ro/");
});

test("catalog page lists a cover per course; Despre links the repo", async ({ page }) => {
  await page.goto("/ro/");
  await expect(page).toHaveTitle(/^Cursuri/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cursuri");
  const cards = page.locator("main > ul > li");
  await expect(cards.first().locator("svg").first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(2);
  for (const card of await cards.all()) await expect(card.locator("div[aria-hidden] > svg")).toHaveCount(1);
  const crypto = page.locator('a[href="/ro/cryptography/"]');
  await expect(crypto.getByRole("list", { name: "Despre curs" }).getByRole("listitem")).toHaveText(["USM", "Moodle", "Anul 2"]);
  const upcoming = page.locator("[data-upcoming]");
  expect(await upcoming.count()).toBeGreaterThanOrEqual(1);
  await expect(upcoming.first()).toContainText("În pregătire");
  // The card itself is not a link; its only link is the invitation to help on GitHub.
  for (const card of await upcoming.all()) {
    await expect(card.locator("a")).toHaveCount(1);
    await expect(card.locator("a")).toHaveAttribute("href", "https://github.com/v3sker/clar");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/");
  await page.getByRole("link", { name: "Cum lucrăm" }).click();
  await expect(page).toHaveURL("/about/");
  await expect(page.getByRole("link", { name: /Depozitul pe GitHub/ })).toHaveAttribute("href", "https://github.com/v3sker/clar");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
