import { expect, test } from "@playwright/test";

const LESSON = "/ro/sample-clock-arithmetic/clock-arithmetic/what-is-mod/";

async function pick(page: import("@playwright/test").Page, name: string) {
  await page.getByRole("button", { name: "Setări" }).click();
  await page.getByRole("menuitem", { name: /^Temă/ }).click();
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

test("settings menu works from the keyboard: two submenus, Escape steps back", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Setări" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const theme = page.getByRole("menuitem", { name: /^Temă/ });
  await expect(theme).toBeFocused();

  await page.keyboard.press("ArrowDown");
  const progress = page.getByRole("menuitem", { name: "Progres salvat" });
  await expect(progress).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(progress).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("menuitem", { name: "Exportă în fișier" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(progress).toBeFocused();
  await expect(progress).toHaveAttribute("aria-expanded", "false");

  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitemradio", { name: "Luminos" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const box = await page.getByRole("menuitemradio", { name: "Întunecat" }).boundingBox();
  if (page.viewportSize()!.width < 640) expect(box!.height).toBeGreaterThanOrEqual(44);

  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});
