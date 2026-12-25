import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const iso = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const file = (data: object[], stale = 60) => ({ fetchedAt: iso(-10), staleAfter: iso(stale), data });
const now = { island: "terceira", temp: 11.4, rain: 0.6, cloud: 90, wind: 24, gust: 40, windDirDeg: 200, code: 80, isDay: true, sunrise: iso(-300), sunset: iso(300) };
const warning = { area: "ACE", islands: ["terceira"], type: "Precipitação", level: "yellow", text: "Precipitação por vezes FORTE.", start: iso(-60), end: iso(60) };
const serve = async (page: Page, files: Record<string, object | null>) => {
  await page.route("**/dados/*.json", (r) => {
    const body = files[r.request().url().split("/").pop()!];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 500 });
  });
};
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); }
};

test("mostra o tempo e o aviso, sem erros e acessível", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.text().includes("500") && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await serve(page, { "now.json": file([now]), "warnings.json": file([warning]) });
  await page.goto("/prototipo/terceira");
  await expect(page.locator(".agora")).toHaveText("11° chuva fraca, vento a 24 km/h");
  await expect(page.locator(".aviso")).toContainText("Aviso amarelo: precipitação");
  await expect(page.locator("#fontes")).toContainText("Sem dados do mar");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("avisos ilegíveis nunca aparecem como 'sem avisos'", async ({ page }) => {
  await serve(page, { "now.json": file([now]) });
  await page.goto("/prototipo/terceira");
  await expect(page.locator("#avisos")).toContainText("Não conseguimos ler os avisos");
  await expect(page.locator("#avisos")).not.toContainText("Sem avisos");
});

for (const [name, width, height] of [["largo", 1440, 900], ["telemovel", 390, 844]] as const)
  test(`cenários em ${name}`, async ({ page }) => {
    await serve(page, { "now.json": file([now]), "warnings.json": file([]) });
    await page.setViewportSize({ width, height });
    await page.goto("/prototipo/terceira");
    await expect(page.locator("#avisos")).toHaveText("Sem avisos para a Terceira");
    for (const v of ["limpo", "temporal", "tarde", "noite"]) {
      await page.locator(`input[value=${v}]`).check();
      await expect(page.locator("#avisos")).toContainText("Não são dados reais");
      await shot(page, `${name}-${v}`);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
