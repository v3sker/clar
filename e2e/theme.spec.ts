import { expect, test } from "@playwright/test";

const LESSON = "/ro/sample-clock-arithmetic/clock-arithmetic/what-is-mod/";

async function pick(page: import("@playwright/test").Page, name: string) {
  await page.getByRole("button", { name: "Setări" }).click();
  await page.getByRole("menuitemradio", { name }).click();
  await expect(page.getByRole("menuitemradio", { name })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
}

const bodyBg = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

test("Întunecat survives reload, even with a light OS", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await pick(page, "Întunecat");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await bodyBg(page)).toBe("rgb(11, 11, 13)");

  // Shiki and the colour scheme follow the manual choice on a lesson page.
  await page.goto(LESSON);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
});

test("Luminos wins over a dark OS; Sistem follows it again", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect(await bodyBg(page)).toBe("rgb(11, 11, 13)");
  await pick(page, "Luminos");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await bodyBg(page)).toBe("rgb(251, 251, 253)");

  await pick(page, "Sistem");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
  expect(await bodyBg(page)).toBe("rgb(11, 11, 13)");
  expect(await page.evaluate(() => localStorage.getItem("clar:theme"))).toBeNull();
});
