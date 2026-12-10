import { expect, test } from "@playwright/test";

const COURSE = "/ro/sample-clock-arithmetic/";
const option = (page: import("@playwright/test").Page, q: string, text: RegExp) => page.locator(`[data-question="${q}"] label`, { hasText: text });

test("Check card: wrong, retry, right; the result survives reload", async ({ page }) => {
  await page.goto(`${COURSE}clock-arithmetic/what-is-mod/`);
  const card = page.locator('[data-check="fifteen-mod-twelve"]');
  const check = card.getByRole("button", { name: "Verifică" });
  await expect(check).toBeDisabled();

  await option(page, "fifteen-mod-twelve", /^15$/).click();
  await check.click();
  await expect(card.locator('[data-feedback="incorrect"]')).toContainText("Greșit");
  await expect(card.locator('[data-feedback]')).toContainText("15 = 1 · 12 + 3");

  await card.getByRole("button", { name: "Încearcă din nou" }).click();
  await option(page, "fifteen-mod-twelve", /^3$/).click();
  await check.click();
  await expect(card.locator('[data-feedback="correct"]')).toContainText("Corect");

  await page.reload();
  await expect(page.locator('[data-check="fifteen-mod-twelve"] [data-solved]')).toBeVisible();
});

test("Check card is keyboard accessible", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "keyboard flow");
  await page.goto(`${COURSE}clock-arithmetic/modular-addition/`);
  const input = page.locator('[data-check="negative"] input[type="text"]');
  await input.focus();
  await page.keyboard.type("−2");
  await page.keyboard.press("Enter"); // submits the form
  await expect(page.locator('[data-check="negative"] [data-feedback="incorrect"]')).toContainText("10");
});

test("quiz: attempt, pass marks it complete, best score survives reload, retry works", async ({ page }) => {
  await page.goto(`${COURSE}clock-arithmetic/quiz/`);
  await option(page, "fifteen-mod-twelve", /^3$/).click();
  for (const t of [/^7$/, /^12$/, /^−3$/]) await option(page, "congruent-to-two", t).click();
  await option(page, "days-of-week", /^sâmbătă$/).click();
  await page.locator('[data-question="negative"] input').fill("10");
  // the order question is left in its shuffled (wrong) state: 4 of 5 = 80%
  await page.getByRole("button", { name: "Verifică răspunsurile" }).click();

  const result = page.locator("[data-quiz-result]");
  await expect(result).toHaveAttribute("data-quiz-result", "passed");
  await expect(result).toContainText("80%");
  await expect(result).toContainText("4 din 5");
  await expect(page.locator('[data-question="remainder-steps"]')).toHaveAttribute("data-state", "incorrect");
  await expect(page.locator('[data-question="remainder-steps"] [data-feedback]')).toContainText("Răspunsul corect");
  await expect(page.locator('[data-sidebar-item="clock-arithmetic/quiz"] [data-status]')).toHaveAttribute("data-status", "done");

  await page.reload();
  await expect(page.locator('[data-sidebar-item="clock-arithmetic/quiz"] [data-status]')).toHaveAttribute("data-status", "done");
  await expect(page.locator("[data-quiz-best]")).toHaveCount(0); // fresh attempt form
  await expect(page.getByText("Cel mai bun rezultat: 80% · 1 încercare")).toBeVisible();

  // retry from a result
  await page.getByRole("button", { name: "Verifică răspunsurile" }).click();
  await expect(page.locator("[data-quiz-result]")).toHaveAttribute("data-quiz-result", "failed");
  await expect(page.locator("[data-quiz-best]")).toContainText("Cel mai bun rezultat: 80% · 2 încercări");
  await page.getByRole("button", { name: "Încearcă din nou" }).click();
  await expect(page.getByRole("button", { name: "Verifică răspunsurile" })).toBeVisible();
});

test("order question can be arranged with the buttons", async ({ page }) => {
  await page.goto(`${COURSE}clock-arithmetic/quiz/`);
  const q = page.locator('[data-question="remainder-steps"]');
  const texts = async () => (await q.locator("ol > li").allInnerTexts()).map((t) => t.trim());
  const want = ["Găsești cel mai mare multiplu", "Scazi 15 din 17", "Restul este 2"];
  for (let pass = 0; pass < 6; pass++) {
    const now = await texts();
    const i = want.findIndex((w, k) => !now[k].includes(w));
    if (i < 0) break;
    const from = now.findIndex((t) => t.includes(want[i]));
    await q.locator("ol > li").nth(from).getByRole("button", { name: /Mută mai sus/ }).click();
  }
  const now = await texts();
  expect(want.every((w, k) => now[k].includes(w))).toBe(true);
});

test("lab checklist: tick, progress, survives reload", async ({ page }) => {
  await page.goto(`${COURSE}multiplication/lab-1/`);
  const root = page.locator("[data-checklist-root]");
  await expect(root).toHaveAttribute("data-checklist-progress", "0/3");
  await page.locator('[data-checklist="mod-function"] label').click();
  await page.locator('[data-checklist="inverse-function"] label').click();
  await expect(root).toHaveAttribute("data-checklist-progress", "2/3");
  await expect(page.locator('[data-checklist="mod-function"] input')).toBeChecked();

  await page.reload();
  await expect(root).toHaveAttribute("data-checklist-progress", "2/3");
  await expect(page.locator('[data-checklist="inverse-function"] input')).toBeChecked();
  await expect(page.locator('[data-checklist="negative-tests"] input')).not.toBeChecked();

  await page.locator('[data-checklist="mod-function"] label').click();
  await expect(root).toHaveAttribute("data-checklist-progress", "1/3");
});

test("practice exam: draw, submit, per-module breakdown, history survives reload", async ({ page }) => {
  await page.goto(`${COURSE}exam/`);
  await expect(page.getByText("4 întrebări din 2 module")).toBeVisible();
  await page.locator("[data-exam-start]").click();
  await expect(page.locator("[data-exam-running] [data-question]")).toHaveCount(4);
  await expect(page.locator("[data-exam-timer]")).toHaveText(/^(10:00|9:5\d)$/);

  page.once("dialog", (d) => d.accept()); // "4 questions unanswered, submit anyway?"
  await page.locator("[data-exam-submit]").click();

  const result = page.locator("[data-exam-result]");
  await expect(result).toBeVisible();
  await expect(page.locator("[data-exam-module]")).toHaveCount(2);
  await expect(page.locator('[data-exam-module="clock-arithmetic"]').getByRole("link", { name: /Aritmetica ceasului|Modulul 1/ }).first()).toBeVisible();
  // missed questions link back to the lessons
  await expect(page.locator('[data-exam-module="multiplication"]').getByRole("link", { name: /Recitește|Modulul|Înmulțire|Test|Calcul|Inverse|inverse/i }).first()).toBeVisible();

  await page.reload();
  await expect(page.locator("[data-exam-history] li")).toHaveCount(1);
});

test("assessment pages do not scroll horizontally", async ({ page }) => {
  for (const url of [`${COURSE}clock-arithmetic/quiz/`, `${COURSE}multiplication/lab-1/`, `${COURSE}exam/`, `${COURSE}clock-arithmetic/what-is-mod/`]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});
