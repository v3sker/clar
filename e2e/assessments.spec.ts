import fs from "node:fs";
import { expect, test } from "@playwright/test";
import YAML from "yaml";

const COURSE = "/ro/web-development-php/";
const option = (page: import("@playwright/test").Page, q: string, text: RegExp) => page.locator(`[data-question="${q}"] label`, { hasText: text });

test("Check card: wrong, retry, right; the result survives reload", async ({ page }) => {
  await page.goto(`${COURSE}php-basics/how-a-web-page-works/`);
  const card = page.locator('[data-check="browser-receives"]');
  const check = card.getByRole("button", { name: "Verifică" });
  await expect(check).toBeDisabled();

  await option(page, "browser-receives", /^Tot fișierul PHP/).click();
  await check.click();
  await expect(card.locator('[data-feedback="incorrect"]')).toContainText("Greșit");
  await expect(card.locator('[data-feedback]')).toContainText("PHP se execută pe server");

  await card.getByRole("button", { name: "Încearcă din nou" }).click();
  await option(page, "browser-receives", /^Doar textul/).click();
  await check.click();
  await expect(card.locator('[data-feedback="correct"]')).toContainText("Corect");

  await page.reload();
  await expect(page.locator('[data-check="browser-receives"] [data-solved]')).toBeVisible();
});

test("Check card is keyboard accessible", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "keyboard flow");
  await page.goto(`${COURSE}php-basics/variables-and-types/`);
  const input = page.locator('[data-check="reassign-output"] input[type="text"]');
  await input.focus();
  await page.keyboard.type("3");
  await page.keyboard.press("Enter"); // submits the form
  await expect(page.locator('[data-check="reassign-output"] [data-feedback="incorrect"]')).toContainText("6");
});

type Q = { id: string; type: string; answer: number | number[] };

test("quiz: attempt, pass marks it complete, best score survives reload, retry works", async ({ page }) => {
  // The answers come from the quiz file, so editing a question does not break this test.
  const { questions } = YAML.parse(fs.readFileSync("content/courses/web-development-php/modules/01-php-basics/quiz.ro.yaml", "utf8")) as { questions: Q[] };
  const answered = questions.filter((q) => ["single", "multiple", "numeric"].includes(q.type));
  const percent = Math.round((answered.length / questions.length) * 100);
  expect(percent).toBeGreaterThanOrEqual(70);
  expect(percent).toBeLessThan(100);
  await page.goto(`${COURSE}php-basics/quiz/`);
  for (const q of answered) {
    const box = page.locator(`[data-question="${q.id}"]`);
    if (q.type === "numeric") await box.locator("input").fill(String(q.answer));
    else for (const i of [q.answer].flat()) await box.locator("ul > li label").nth(i).click();
  }
  // the order and code questions are left as they are, so they count as wrong
  await page.getByRole("button", { name: "Verifică răspunsurile" }).click();

  const result = page.locator("[data-quiz-result]");
  await expect(result).toHaveAttribute("data-quiz-result", "passed");
  await expect(result).toContainText(`${percent}%`);
  await expect(result).toContainText(`${answered.length} din ${questions.length}`);
  await expect(page.locator('[data-question="roles-order"]')).toHaveAttribute("data-state", "incorrect");
  await expect(page.locator('[data-question="roles-order"] [data-feedback]')).toContainText("Răspunsul corect");
  await expect(page.locator('[data-sidebar-item="php-basics/quiz"] [data-status]')).toHaveAttribute("data-status", "done");

  await page.reload();
  await expect(page.locator('[data-sidebar-item="php-basics/quiz"] [data-status]')).toHaveAttribute("data-status", "done");
  await expect(page.locator("[data-quiz-best]")).toHaveCount(0); // fresh attempt form
  await expect(page.getByText(`Cel mai bun rezultat: ${percent}% · 1 încercare`)).toBeVisible();

  // retry from a result
  await page.getByRole("button", { name: "Verifică răspunsurile" }).click();
  await expect(page.locator("[data-quiz-result]")).toHaveAttribute("data-quiz-result", "failed");
  await expect(page.locator("[data-quiz-best]")).toContainText(`Cel mai bun rezultat: ${percent}% · 2 încercări`);
  await page.getByRole("button", { name: "Încearcă din nou" }).click();
  await expect(page.getByRole("button", { name: "Verifică răspunsurile" })).toBeVisible();
});

test("order question can be arranged with the buttons", async ({ page }) => {
  await page.goto(`${COURSE}php-basics/quiz/`);
  const q = page.locator('[data-question="roles-order"]');
  const texts = async () => (await q.locator("ol > li").allInnerTexts()).map((t) => t.trim());
  const want = ["Browserul trimite", "Serverul web identifică", "Interpretorul execută", "Serverul trimite răspunsul", "Browserul interpretează"];
  for (let pass = 0; pass < 15; pass++) {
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
  await page.goto(`${COURSE}arrays-and-functions/lab-1/`);
  const root = page.locator("[data-checklist-root]");
  await expect(root).toHaveAttribute("data-checklist-progress", "0/9");
  await page.locator('[data-checklist="environment"] label').click();
  await page.locator('[data-checklist="functions"] label').click();
  await expect(root).toHaveAttribute("data-checklist-progress", "2/9");
  await expect(page.locator('[data-checklist="environment"] input')).toBeChecked();

  await page.reload();
  await expect(root).toHaveAttribute("data-checklist-progress", "2/9");
  await expect(page.locator('[data-checklist="functions"] input')).toBeChecked();
  await expect(page.locator('[data-checklist="report"] input')).not.toBeChecked();

  await page.locator('[data-checklist="environment"] label').click();
  await expect(root).toHaveAttribute("data-checklist-progress", "1/9");
});

test("practice exam: draw, submit, per-module breakdown, history survives reload", async ({ page }) => {
  await page.goto(`${COURSE}exam/`);
  await expect(page.getByText("20 întrebări din 4 module")).toBeVisible();
  await page.locator("[data-exam-start]").click();
  await expect(page.locator("[data-exam-running] [data-question]")).toHaveCount(20);

  page.once("dialog", (d) => d.accept()); // "questions unanswered, submit anyway?"
  await page.locator("[data-exam-submit]").click();

  const result = page.locator("[data-exam-result]");
  await expect(result).toBeVisible();
  await expect(page.locator("[data-exam-module]")).toHaveCount(4);
  await expect(page.locator('[data-exam-module="php-basics"]').getByRole("link", { name: /Bazele limbajului PHP|Modulul 1/ }).first()).toBeVisible();
  // missed questions link back to the lessons
  await expect(page.locator('[data-exam-module="state-and-sessions"]').getByRole("link").first()).toBeVisible();

  await page.reload();
  await expect(page.locator("[data-exam-history] li")).toHaveCount(1);
});

test("assessment pages do not scroll horizontally", async ({ page }) => {
  for (const url of [`${COURSE}php-basics/quiz/`, `${COURSE}arrays-and-functions/lab-1/`, `${COURSE}exam/`, `${COURSE}php-basics/how-a-web-page-works/`]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});
