import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const IDS = ["santa-maria", "sao-miguel", "terceira", "graciosa", "sao-jorge", "pico", "faial", "flores", "corvo"];
const H = 3_600_000, from = Math.floor(Date.now() / H) * H, iso = (h: number) => new Date(Date.now() + h * H).toISOString(), hour = (h: number) => new Date(from + h * H).toISOString();
const file = (data: object[]) => ({ fetchedAt: iso(-0.2), staleAfter: iso(2), data });
const sun = { sunrise: iso(-5), sunset: iso(5) };
/** Um dia calmo: ao meio da previsão começa a chover. */
const files = (rain = 0): Record<string, object> => ({
  "now.json": file(IDS.map((island) => ({ island, temp: 18, rain, cloud: 20, wind: 10, gust: 18, windDirDeg: 0, code: 2, isDay: true, ...sun }))),
  "hours.json": file(IDS.map((island) => ({ island, sun: [sun, { sunrise: iso(19), sunset: iso(29) }], hours: Array.from({ length: 48 }, (_, i) => ({ time: hour(i), temp: 18, rain: i >= 2 ? 0 : rain, cloud: 20, wind: 10, gust: 18, windDirDeg: 0, code: 2, uv: 1 })) }))),
  "sea.json": file(IDS.flatMap((island) => ["norte", "sul"].map((coast) => ({ island, coast, hourly: Array.from({ length: 26 }, (_, i) => ({ time: hour(i), waveHeight: 0.8, waveDir: 0, wavePeriod: 8, seaTemp: 17, level: null })) })))),
  "warnings.json": file([]), "trails.json": file([]), "forecast.json": file([]), "quakes.json": file([]), "felt.json": file([]),
});
const serve = (to: Page | BrowserContext, all: Record<string, object>) => to.route("**/dados/*.json", (r) => { const f = all[r.request().url().split("/").pop()!]; return f ? r.fulfill({ json: f }) : r.fulfill({ status: 500 }); });

test("depois de uma visita, o mapa, uma ilha e os telefones abrem sem rede", async ({ browser, baseURL }) => {
  test.slow();
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "allow" }), page = await context.newPage();
  await serve(context, files());
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // agora os dados passam pelo que fica guardado
  await expect(page.locator("#resumo")).toHaveText("Sem avisos nas nove ilhas.");
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("dados")).keys()).length)).toBeGreaterThan(6);
  await context.unroute("**/dados/*.json");
  await context.setOffline(true);

  await page.goto("/faial/porto-pim"); // nunca foi aberta: monta-se a partir do mapa
  await expect(page.locator("h2").first()).toHaveText("Porto Pim");
  await expect(page.locator("#resumo")).toContainText(/^Sem rede\. Dados das \d\d:\d\d/);
  await page.goto("/util/corvo");
  await expect(page.getByRole("link", { name: /112/ }).first()).toBeVisible();
  await page.goto("/util"); await expect(page.locator("h1")).toHaveText("Telefones e combustíveis");
  await page.goto("/explorar");
  await page.locator("#pesquisa").fill("Porto Pim");
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
  await expect(page.locator("#nome-local")).toHaveText("Porto Pim");
  await expect(page.locator("#pino")).toBeVisible();
  await expect(page.locator("#ampliar")).toBeHidden();
  await context.close();
});

test("as fotos vistas em Explorar continuam disponíveis sem rede", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "allow" });
  try {
    const page = await context.newPage();
    await page.goto("/explorar");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect(page.locator("#ampliar")).toBeVisible();
    await expect.poll(() => page.evaluate(async () => !!await caches.match("/locais/163456936.webp"))).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await page.locator("#ampliar").click();
    await expect(page.locator("#titulo-foto")).toContainText("Porto Pim");
    await expect(page.locator("#imagem-inteira img")).toHaveJSProperty("naturalWidth", 1280);
    await page.keyboard.press("Escape");
    await page.locator("#alternar").click();
    await expect(page.locator("#legenda")).toContainText("° N");
  } finally { await context.close(); }
});

test("sem nada guardado de hoje, não mostra o tempo velho como se fosse o de agora", async ({ page }) => {
  const all = files(), old = (f: object) => ({ ...f, fetchedAt: iso(-14), staleAfter: iso(-12) });
  await serve(page, { "now.json": old(all["now.json"]!), "warnings.json": old(all["warnings.json"]!) });
  await page.goto("/");
  await expect(page.locator("#resumo")).toHaveText("Não conseguimos ler os avisos do IPMA.");
  await expect(page.locator(".ilha[data-id=pico] .agora")).toContainText("sem dados");
});

test("compara 24 horas de ondas e distingue um buraco de mar calmo", async ({ page }) => {
  const data = files();
  const sea = data["sea.json"] as { data: { hourly: { waveHeight: number | null }[] }[] };
  sea.data[0]!.hourly[0]!.waveHeight = null;
  sea.data[1]!.hourly[0]!.waveHeight = 0;
  await serve(page, data);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/santa-maria");
  await page.locator(".mar-horas summary").click();
  const table = page.locator(".mar-horas table");
  await expect(table.locator("th[scope=row]")).toHaveCount(24);
  await expect(table.locator("td").nth(0)).toHaveText("sem dados");
  await expect(table.locator("td").nth(1)).toHaveText("0,0 m");
  expect(await table.evaluate((e) => e.getBoundingClientRect().right <= innerWidth)).toBe(true);
});

test("onde se está bem: compara as ilhas e leva ao sítio", async ({ page }) => {
  await serve(page, files());
  await page.goto("/");
  await expect(page.locator("#resumo")).not.toBeEmpty();
  await page.getByRole("button", { name: /Onde se está bem/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("listitem")).toHaveCount(9);
  await expect(sheet).toContainText("Está bom agora");
  await sheet.getByRole("link", { name: /Terceira/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/terceira$/);
  const block = page.locator(".onde");
  await expect(block).toContainText("Não chove.");
  await expect(block).toContainText("Não diz se é seguro nadar.");
  await block.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/terceira\/.+/);
});

test("onde se está bem: com chuva diz quando melhora; com aviso laranja não sugere nada", async ({ page }) => {
  const all = files(1.5);
  await serve(page, all);
  await page.goto("/pico");
  await expect(page.locator(".onde")).toContainText(/Está a chover\. Deve melhorar (hoje|amanhã) às \d\d:\d\d, pelo menos até às/);
  await expect(page.locator(".onde a")).toHaveCount(0);

  await page.unroute("**/dados/*.json");
  await serve(page, { ...files(), "warnings.json": file([{ area: "ACE", islands: ["terceira", "graciosa", "sao-jorge", "pico", "faial"], type: "Agitação Marítima", level: "orange", text: "", start: iso(-1), end: iso(30) }]) });
  await page.goto("/faial");
  await expect(page.locator(".onde")).toContainText("Há um aviso laranja. É melhor ficares abrigado e longe da costa.");
  await expect(page.locator(".onde a")).toHaveCount(0);
});

test("as touradas estão só na Terceira, com a época e os sinais", async ({ page }) => {
  await serve(page, files());
  await page.goto("/terceira");
  await page.getByRole("button", { name: "Festas" }).click();
  await expect(page.locator(".touros")).toContainText("Dois foguetes");
  await page.goto("/faial");
  await page.getByRole("button", { name: "Festas" }).click();
  await expect(page.locator(".touros")).toHaveCount(0);
});

test("um aviso no telemóvel é escrito com os nossos dados e só com o que se segue", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "allow", permissions: ["notifications"] }), page = await context.newPage();
  const warn = (area: string, islands: string[], level: string) => ({ area, islands, type: "Vento", level, text: "", start: iso(-1), end: iso(30) });
  await serve(context, { ...files(), "warnings.json": file([warn("AOC", ["flores", "corvo"], "orange"), warn("ACE", ["terceira", "graciosa", "sao-jorge", "pico", "faial"], "yellow")]) });
  await page.goto("/");
  const cdp = await context.newCDPSession(page), found: string[] = [];
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => found.push(...e.registrations.map((r) => r.registrationId)));
  await cdp.send("ServiceWorker.enable");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; await (await caches.open("preferencias")).put("/seguir", Response.json({ temas: ["aviso/corvo", "aviso/pico"], en: false })); });
  await expect.poll(() => found.length).toBeGreaterThan(0);
  await cdp.send("ServiceWorker.deliverPushMessage", { origin: baseURL!, registrationId: found[0]!, data: "" });
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => n.title))).toEqual(["Aviso laranja: Corvo"]);
  await context.close();
});

test("os avisos no telemóvel não aparecem enquanto o serviço não existir", async ({ page }) => {
  await serve(page, files());
  await page.goto("/terceira");
  await expect(page.locator(".onde")).toBeVisible();
  await expect(page.locator(".avisar")).toHaveCount(0);
});
