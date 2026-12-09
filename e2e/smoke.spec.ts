import { expect, test } from "@playwright/test";

const COURSE = "/ro/sample-clock-arithmetic/";
const LESSON = `${COURSE}clock-arithmetic/what-is-mod/`;

test("catalog → course → lesson, mark complete, next, progress survives reload", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("link", { name: /aritmetica ceasului/ }).first().click();
  await expect(page).toHaveURL(COURSE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("aritmetica ceasului");
  await expect(page.locator("[data-attribution]").first()).toContainText("Curs scris de");

  // Progress renders after hydration: 0 done.
  await expect(page.locator("[data-progress]").first()).toHaveAttribute("data-progress", "0/7");

  await page.getByRole("link", { name: /Începe cursul/ }).click();
  await expect(page).toHaveURL(LESSON);
  await expect(page.getByRole("heading", { level: 2, name: "Introducere" })).toBeVisible();
  await expect(page.locator(".katex").first()).toBeVisible();

  if (info.project.name === "desktop") {
    await expect(page.getByRole("navigation", { name: "Pe această pagină" })).toBeVisible();
  }

  const mark = page.getByTestId("mark-complete");
  await expect(mark).toBeEnabled();
  await expect(mark).toHaveAttribute("aria-pressed", "false");
  await mark.click();
  await expect(mark).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(page.getByTestId("mark-complete")).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: /Lecția următoare|Următoarea/ }).click();
  await expect(page).toHaveURL(`${COURSE}clock-arithmetic/modular-addition/`);

  await page.goto(COURSE);
  await expect(page.locator("[data-progress]").first()).toHaveAttribute("data-progress", "1/7");
  await expect(page.locator('[data-item="clock-arithmetic/what-is-mod"] [data-status]')).toHaveAttribute("data-status", "done");
  await expect(page.getByRole("link", { name: /Continuă/ })).toHaveAttribute("href", `${COURSE}clock-arithmetic/modular-addition/`);
});

test("no horizontal scroll on lesson and course pages", async ({ page }) => {
  for (const url of ["/", COURSE, LESSON, `${COURSE}clock-arithmetic/modular-addition/`]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});
