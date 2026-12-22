import { expect, test, type Page } from "@playwright/test";

/** Real PHP in the page: sandboxes, exercises and code questions (docs/AUTHORING.md, "PHP sandboxes"). */
const COURSE = "/ro/web-development-php/";
const START = { timeout: 20_000 }; // the first run downloads and compiles PHP

async function type(page: Page, box: ReturnType<Page["locator"]>, code: string) {
  const edit = box.getByRole("button", { name: "Editează" }); // gone once the editor is open
  if (await edit.isVisible()) await edit.click();
  const editor = box.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
}

test("a session survives between requests and is visible under HTTP and Stare", async ({ page }) => {
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  await page.goto(`${COURSE}state-and-sessions/sessions/`);
  const box = page.locator("[data-php-sandbox]").first();
  await box.locator("[data-php-run]").click();
  const frame = box.frameLocator("iframe");
  await expect(frame.locator("strong")).toHaveText("1", START);
  await frame.locator("button").click();
  await expect(frame.locator("strong")).toHaveText("2");
  await box.getByRole("tab", { name: "HTTP" }).click();
  await expect(box.locator("[data-php-http]")).toContainText("PHPSESSID=");
  await box.getByRole("tab", { name: "Stare" }).click();
  await expect(box.locator("[data-php-state]")).toContainText("visits");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(failures).toEqual([]);
});

test("the login app: wrong password, right password, 403, logout", async ({ page }) => {
  await page.goto(`${COURSE}state-and-sessions/protected-pages/`);
  const box = page.locator("[data-php-sandbox]").first();
  await box.locator("[data-php-run]").click();
  const frame = box.frameLocator("iframe");
  await expect(frame.locator("h1")).toHaveText("Conectare", START);
  await frame.locator('[name="login"]').fill("anna");
  await frame.locator('[name="password"]').fill("gresit");
  await frame.getByRole("button").click();
  await expect(frame.locator("body")).toContainText("Nume de utilizator sau parolă incorectă");
  await frame.locator('[name="password"]').fill("caiet-albastru");
  await frame.getByRole("button").click();
  await expect(frame.locator("h1")).toHaveText("Salut, anna!");
  const address = box.getByRole("textbox", { name: "Adresa paginii" });
  await address.fill("/admin.php");
  await address.press("Enter");
  await expect(frame.locator("h1")).toHaveText("Drepturi insuficiente");
  await frame.getByRole("link", { name: "Înapoi" }).click();
  await frame.getByRole("button", { name: "Deconectează-mă" }).click();
  await expect(frame.locator("h1")).toHaveText("Conectare");
});

test("an exercise fails with the starter code and passes once solved", async ({ page }) => {
  await page.goto(`${COURSE}state-and-sessions/session-lifecycle/`);
  const box = page.locator("[data-php-exercise]").first();
  await box.locator("[data-php-check]").click();
  await expect(box.locator('[data-php-results="failed"]')).toBeVisible(START);
  await type(page, box, "<?php\nfunction aExpirat(?int $last, int $now, int $limit): bool { return $last !== null && $now - $last > $limit; }");
  await box.locator("[data-php-check]").click();
  await expect(box.locator('[data-php-results="passed"]')).toBeVisible();
});

test("an infinite loop is stopped and PHP works again", async ({ page }) => {
  await page.goto("/dev/components/");
  const box = page.locator("[data-php-sandbox]").first();
  await box.locator("[data-php-run]").click();
  await expect(box.locator("[data-php-output]")).toContainText("Total: 360 lei", START);
  await type(page, box, "<?php while (true) {}");
  await box.locator("[data-php-run]").click();
  await expect(box.getByText(/fără să se termine/)).toBeVisible(START);
  await type(page, box, "<?php echo 6 * 7;");
  await box.locator("[data-php-run]").click();
  await expect(box.locator("[data-php-output]")).toContainText("42", START);
});

test("a code question is graded by its tests", async ({ page }) => {
  await page.goto(`${COURSE}php-basics/loops/`);
  const card = page.locator('[data-check="code-sum"]');
  const submit = card.getByRole("button", { name: "Verifică", exact: true });
  await expect(submit).toBeDisabled();
  await type(page, card, "<?php $produs = 1; for ($i = 1; $i <= 5; $i++) { $produs *= $i; } echo $produs;");
  await card.locator("[data-php-check]").click();
  await expect(submit).toBeEnabled(START);
  await submit.click();
  await expect(card.locator('[data-feedback="correct"]')).toBeVisible();
});
