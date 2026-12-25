import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const IDS = ["ipma-warnings", "ipma-seismic", "openmeteo-now", "ipma-forecast", "openmeteo-sea"];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const serve = (page: Page, jobs: object) =>
  page.route("**/dados/status.json", (r) => r.fulfill({ json: { updatedAt: minutesAgo(0), jobs } }));
const ok = (min: number) => ({ lastSuccessAt: minutesAgo(min), lastError: null, consecutiveFailures: 0 });
const all = (min: number) => Object.fromEntries(IDS.map((id) => [id, ok(min)]));
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};

test("tudo em dia, com a hora dos Açores para quem está no Canadá", async ({ page }) => {
  const at = minutesAgo(12);
  await serve(page, all(12));
  await page.goto("/estado");
  await expect(page.locator("#resumo")).toHaveText("Está tudo em dia.");
  await expect(page.locator('[data-estado="atual"]')).toHaveCount(5);
  const hour = new Intl.DateTimeFormat("pt-PT", { timeZone: "Atlantic/Azores", hour: "2-digit", minute: "2-digit" }).format(new Date(at));
  await expect(page.locator(".detalhe").first()).toHaveText(`Recolhido às ${hour}.`);
  await shot(page, "atual");
});

test("fonte antiga e fonte sem dados ficam diferentes das que estão em dia", async ({ page }) => {
  const jobs: Record<string, object> = { ...all(12), "ipma-warnings": { ...ok(300), consecutiveFailures: 9 } };
  delete jobs["openmeteo-sea"];
  await serve(page, jobs);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/estado");
  await expect(page.locator("#resumo")).toContainText("3 de 5");
  await expect(page.locator('[data-job="ipma-warnings"]')).toContainText("Antigo, há 5 h");
  await expect(page.locator('[data-job="openmeteo-sea"]')).toContainText("Vê em Open-Meteo");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await shot(page, "misto");
});

for (const [name, response] of [["erro 500", { status: 500 }], ["HTML", { body: "<!DOCTYPE html>" }]] as const)
  test(`com ${name} no lugar dos dados, o site abre e diz o que falta`, async ({ page }) => {
    await page.route("**/dados/**", (r) => r.fulfill(response));
    await page.goto("/estado");
    await expect(page.locator("#resumo")).toContainText("Não conseguimos ler");
    await expect(page.locator('[data-estado="sem-dados"]')).toHaveCount(5);
    await page.goto("/");
    await expect(page.locator("li")).toHaveCount(9);
  });
