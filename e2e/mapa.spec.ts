import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const IDS = ["santa-maria", "sao-miguel", "terceira", "graciosa", "sao-jorge", "pico", "faial", "flores", "corvo"];
const CENTRAL = ["terceira", "graciosa", "sao-jorge", "pico", "faial"];
const iso = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const file = (data: object[], stale = 60) => ({ fetchedAt: iso(-10), staleAfter: iso(stale), data });
const now = (cloud = 60) => file(IDS.map((island) => ({ island, temp: 17.2, rain: 0, cloud, wind: 24, gust: 40, windDirDeg: 230, code: 2, isDay: true, sunrise: iso(-300), sunset: iso(300) })));
const hour = new Date(); hour.setMinutes(0, 0, 0);
const sea = file(IDS.flatMap((island) => ["norte", "sul"].map((coast) => ({ island, coast, hourly: [{ time: hour.toISOString(), waveHeight: 2.3, waveDir: 320, wavePeriod: 9, seaTemp: 17.4, level: null }] }))));
const warnings = file([{ area: "ACE", islands: CENTRAL, type: "Vento", level: "yellow", text: "Rajadas fortes.", start: iso(-60), end: iso(600) }]);
const forecast = file(IDS.map((island) => ({ island, date: iso(0).slice(0, 10), tMin: 12, tMax: 16, rainProb: 80, windDir: "N", windClass: 2, weatherType: 9 })));
const quakes = file([{ time: iso(-120), lat: 38.6, lon: -27.6, depthKm: 5, magnitude: 3.4, region: "W Terceira", nearest: "terceira", distanceKm: 33, felt: null }]);
const from = Math.floor(Date.now() / 3_600_000) * 3_600_000;
const hours = file(IDS.map((island) => ({ island, sun: [{ sunrise: iso(-300), sunset: iso(300) }, { sunrise: iso(1140), sunset: iso(1740) }],
  hours: Array.from({ length: 36 }, (_, i) => ({ time: new Date(from + i * 3_600_000).toISOString(), temp: 17 - 4 * Math.sin(i / 4), rain: i > 5 && i < 12 ? (i - 5) / 3 : 0, cloud: i * 2.5, wind: 20 + i, gust: 40 + i, windDirDeg: 200 + i * 5, code: 2, uv: 1 })) })));
const ALL = { "now.json": now(), "hours.json": hours, "sea.json": sea, "warnings.json": warnings, "forecast.json": forecast, "quakes.json": quakes };
const serve = (page: Page, files: Record<string, object>) => page.route("**/dados/*.json", (r) => {
  const body = files[r.request().url().split("/").pop()!];
  return body ? r.fulfill({ json: body }) : r.fulfill({ status: 500 });
});
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
const SCREENS = [["largo", 1440, 900], ["telemovel", 390, 844]] as const;

for (const [name, width, height] of SCREENS)
  test(`${name}: as nove ilhas, abrir a Terceira e voltar`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator("#resumo")).toHaveText("Aviso amarelo em 5 ilhas.");
    for (const id of IDS) {
      const box = (await page.locator(`.ilha[data-id=${id}] .nome`).boundingBox())!;
      expect(box.x, id).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, id).toBeLessThanOrEqual(width);
      expect(box.y + box.height, id).toBeLessThanOrEqual(height);
    }
    const controls = (await page.locator(".controlos").boundingBox())!;
    for (const id of IDS) for (const part of [`.ilha[data-id=${id}] img`, `.ilha[data-id=${id}] .nome`]) {
      const b = (await page.locator(part).boundingBox())!;
      const apart = b.x > controls.x + controls.width || b.x + b.width < controls.x || b.y > controls.y + controls.height || b.y + b.height < controls.y;
      expect(apart, part).toBe(true);
    }
    await expect(page.getByRole("link", { name: /^Terceira\s*17°\s*, muito nublado, aviso amarelo de vento$/ })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `mapa-${name}`);

    await page.locator(".ilha[data-id=terceira] a").click();
    await expect(page).toHaveURL(/\/terceira$/);
    await expect(page.locator("h2")).toHaveText("Terceira");
    await expect(page.locator(".conteudo")).toContainText("2,3 m");
    await expect(page.locator(".sismo")).toHaveCount(1);
    await page.waitForTimeout(900);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `ilha-${name}`);

    await page.goBack();
    await expect(page.locator(".painel")).toBeHidden();
    expect(errors).toEqual([]);
  });

test("a roda do rato mergulha numa ilha e volta a sair", async ({ page }) => {
  await serve(page, ALL);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("#resumo")).not.toBeEmpty();
  const b = (await page.locator(".ilha[data-id=flores]").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  for (let i = 0; i < 40 && !page.url().endsWith("/flores"); i++) await page.mouse.wheel(0, -120);
  await expect(page).toHaveURL(/\/flores$/);
  await page.waitForTimeout(700);
  await page.mouse.move(1000, 400);
  await page.mouse.wheel(0, 120);
  await expect(page).toHaveURL(/:4329\/$/);
});

test("a régua das horas muda o painel e o mapa, e volta a agora", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/pico");
  const ruler = page.locator(".conteudo").getByRole("slider", { name: "Hora a mostrar" });
  await expect(page.locator(".temp")).toHaveText("17°");
  await ruler.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect(page.locator(".temp")).toHaveText("13°");
  await expect(page.locator(".quando")).toHaveText(/^(Hoje|Amanhã) às \d\d:00$/);
  await expect(page.locator(".lado.norte")).toContainText("sem dados"); // o mar do teste só tem a hora atual
  await expect(page.locator("body")).not.toContainText("pode ter mudado"); // olhar para a frente não envelhece os dados
  await page.keyboard.press("Escape");
  await expect(page.locator(".ilha[data-id=corvo] .agora")).toContainText("13°"); // a hora mantém-se no mapa
  await page.locator("#hora").fill("0");
  await expect(page.locator(".ilha[data-id=corvo] .agora")).toContainText("17°");
});

test("sem a previsão por horas, não há régua e o resto continua", async ({ page }) => {
  await serve(page, { ...ALL, "hours.json": undefined as never });
  await page.goto("/pico");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler a previsão das próximas horas");
  await expect(page.locator(".temp")).toHaveText("17°");
  await page.goto("/");
  await expect(page.locator(".tempo")).toBeHidden();
});

test("teclado: Enter abre, Escape volta à mesma ilha", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/");
  await page.locator(".ilha[data-id=corvo] a").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("h2")).toHaveText("Corvo");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ilha[data-id=corvo] a")).toBeFocused();
});

test("a minha ilha fica guardada como atalho e nunca redireciona", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/pico");
  await page.getByRole("button", { name: "Guardar como a minha ilha" }).click();
  await page.goto("/");
  await expect(page).toHaveURL(/:4329\/$/);
  await expect(page.locator("#minha")).toHaveText("A minha ilha: Pico");
});

test("com tudo em baixo, mostra as nove ilhas e diz o que falta, sem fingir que não há avisos", async ({ page }) => {
  await serve(page, {});
  await page.goto("/");
  await expect(page.locator("#resumo")).toHaveText("Não conseguimos ler os avisos do IPMA.");
  await expect(page.locator(".ilha")).toHaveCount(9);
  await page.goto("/corvo");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler o tempo");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler os avisos");
  await expect(page.locator("body")).not.toContainText("Sem avisos");
});

test("um 'sem avisos' antigo vem assinalado", async ({ page }) => {
  await serve(page, { ...ALL, "warnings.json": file([], -5) });
  await page.goto("/");
  await expect(page.locator("#resumo")).toContainText("Dados antigos");
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("as ilhas são links normais", async ({ page }) => {
    await page.goto("/");
    await page.locator(".ilha[data-id=faial] a").click();
    await expect(page).toHaveURL(/\/faial\/?$/);
    await expect(page.locator("h2")).toHaveText("Faial");
  });
});
