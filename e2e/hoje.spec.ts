import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const IDS = ["santa-maria", "sao-miguel", "terceira", "graciosa", "sao-jorge", "pico", "faial", "flores", "corvo"], ICAO = ["LPAZ", "LPPD", "LPLA", "LPGR", "LPSJ", "LPPI", "LPHR", "LPFL", "LPCR"];
/** Domingo, 27 de dezembro de 2026, 10:00 nos Açores. */
const NOW = Date.parse("2026-12-27T11:00:00Z"), iso = (min: number) => new Date(NOW + min * 60_000).toISOString();
const file = (data: object[], old = false) => ({ fetchedAt: iso(old ? -600 : -10), staleAfter: iso(old ? -500 : 60), data });
const sun = { sunrise: iso(-120), sunset: iso(450) };
const files = (more: Record<string, object | null> = {}): Record<string, object | null> => ({
  "now.json": file(IDS.map((island) => ({ island, temp: 17.2, rain: 0, cloud: 60, wind: 24, gust: 40, windDirDeg: 230, code: 2, isDay: true, ...sun }))),
  "hours.json": file(IDS.map((island) => ({ island, sun: [sun, { sunrise: iso(1320), sunset: iso(1890) }], hours: Array.from({ length: 36 }, (_, i) => ({ time: iso(i * 60), temp: 17, rain: i >= 6 && i < 9 ? 1 : 0, cloud: 20, wind: 20, gust: 30, windDirDeg: 230, code: 2, uv: 1 })) }))),
  "sea.json": file(IDS.flatMap((island) => ["norte", "sul"].map((coast) => ({ island, coast, hourly: [{ time: iso(0), waveHeight: 2.3, waveDir: 320, wavePeriod: 9, seaTemp: 17.4, level: null }] })))),
  "warnings.json": file([{ area: "ACE", islands: ["terceira", "graciosa", "sao-jorge", "pico", "faial"], type: "Vento", level: "yellow", text: "Rajadas fortes.", start: iso(-60), end: iso(600) }]),
  "forecast.json": file(IDS.map((island) => ({ island, date: "2026-12-27", tMin: 12, tMax: 18, rainProb: 80, windDir: "N", windClass: 2, weatherType: 9 }))),
  "trails.json": file([{ code: "PRC09SMI", state: "fechado", note: null }]),
  "clouds.json": file(IDS.map((island, i) => ({ island, station: ICAO[i], time: iso(-30), visibilityM: 9999, layers: [{ cover: "BKN", baseM: 600 }] }))), ...more });
async function open(page: Page, path: string, data = files()) {
  await page.clock.setFixedTime(new Date(NOW));
  await page.route("**/dados/*.json", (r) => { const f = data[r.request().url().split("/").pop()!]; return f ? r.fulfill({ json: f }) : r.fulfill({ status: 500 }); });
  await page.goto(path);
  await expect(page.locator("#hoje")).toHaveAttribute("aria-busy", "false");
}

test("no Pico o índice abre sem deslocar a ilha e chega diretamente à Lua", async ({page}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/hoje/pico");
  const index = page.locator(".outra summary"), nav = page.locator(".outra nav");
  for (const width of [320, 390, 430, 1100]) {
    await page.setViewportSize({ width, height: 800 });
    const before = await index.boundingBox(), report = await page.locator(".grande").boundingBox();
    await index.click();
    await expect(nav).toBeVisible();
    expect(await index.boundingBox()).toEqual(before);
    expect(await page.locator(".grande").boundingBox()).toEqual(report);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await expect(index).toBeFocused();
  }
  await index.click();
  await page.locator(".hoje-capa").click();
  await expect(nav).toBeHidden();
  await index.click();
  await nav.locator('[href="#ceu"]').click();
  await expect(nav).toBeHidden();
  await expect(page.locator("#ceu .lua")).toBeInViewport();
  await expect(page.locator("#ceu .noite")).toContainText("% iluminada");
  await expect(page.locator("#ceu .noite")).toContainText("17:30");
});

test("Hoje distingue a publicação antecipada da entrada em vigor à meia-noite dos Açores", async ({page}) => {
  await page.setViewportSize({width:320,height:640});
  await page.clock.install({ time: new Date("2027-01-01T00:58:00Z") });
  await page.route("**/dados/*.json", r => r.abort());
  const rows = ["Gasolina 95", "Gasóleo"].flatMap((product, n) => [1.800, 1.745].map((value, i) => ({
    product, unit: "litro", priceEur: value + n/10, validFrom: i ? "2027-01-01" : "2026-12-01", actUrl: "https://jo.azores.gov.pt/x",
  })));
  await page.route("**/hoje/pico", async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, body: (await res.text()).replace(/data-precos="[^"]*"/, `data-precos="${JSON.stringify(rows).replaceAll('"', "&#34;")}"`) });
  });
  await page.goto("/hoje/pico#util");
  const price = page.locator(".abastecer");
  await expect(price).toContainText("dezembro de 2026");
  await expect(price).toContainText("1,800 €");
  await expect(price.locator("small").first()).toContainText("desce 5,5 cêntimos");
  await expect(price.locator("small").first()).toContainText("1,745 €");
  await page.clock.fastForward(130_000);
  await expect(price).toContainText("janeiro de 2027");
  await expect(price).not.toContainText("1,800 €");
  await expect(price).toContainText("1,745 €");
  await expect(price.locator("small")).toHaveCount(0);
});

test("hoje na Terceira: o tempo, o aviso e os miradouros, sem sair do ecrã e acessível", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page, "/hoje/terceira");
  await expect(page.locator("#dia")).toHaveText("Domingo, 27 de dezembro");
  await expect(page.locator(".grande")).toContainText("17°");
  await expect(page.locator(".frase")).toHaveText("Prevê-se chuva entre as 16:00 e as 17:00.");
  await expect(page.locator(".aviso")).toContainText("Aviso amarelo: vento");
  await expect(page.locator("#miradouros li", { hasText: "Serra de Santa Bárbara" })).toContainText("Deve estar tapado");
  await expect(page.locator("#miradouros li", { hasText: "Raminho" })).toContainText("Deve estar destapado");
  await expect(page.locator("#miradouros")).toContainText("Às 09:30, as nuvens tapavam o céu a partir dos 600 m");
  await expect(page.locator("#merendas .resposta")).toHaveText("Ao almoço hoje preveem-se 17° e tempo seco.");
  await expect(page.locator("#ceu")).toContainText("Quadrântidas");
  await expect(page.locator("#cartao")).toBeHidden();
  await page.locator(".postal").click();
  await expect(page.locator(".cartao img")).toHaveAttribute("src", /^blob:/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("sem medição recente não se diz que está destapado, e sem listas não se diz que está tudo aberto", async ({ page }) => {
  const old = file(IDS.map((island, i) => ({ island, station: ICAO[i], time: iso(-180), visibilityM: 9999, layers: [] })));
  await open(page, "/hoje/pico", files({ "clouds.json": old, "trails.json": null, "warnings.json": null, "now.json": null, "hours.json": null }));
  await expect(page.locator("#miradouros")).toContainText("por isso não sabemos");
  await expect(page.locator("#miradouros")).not.toContainText("Deve estar");
  await expect(page.locator("#trilhos")).toContainText("Não conseguimos ler a lista");
  await expect(page.locator(".aviso.ilegivel")).toBeVisible();
  await expect(page.locator(".tempo-hoje")).toContainText("Não temos dados recentes do tempo");
  await expect(page.locator("#merendas .resposta")).toHaveText("Não temos previsão para a hora do almoço.");
  await expect(page.locator("#ceu .resposta")).toHaveText("Não temos previsão das nuvens para esta noite.");
  await page.locator(".postal").click();
  await expect(page.locator(".cartao img")).toHaveAttribute("alt", /Avisos do tempo: vê em ipma\.pt/);
});

test("um parque fechado no inverno aparece como encerrado", async ({ page }) => {
  await open(page, "/hoje/flores");
  await expect(page.locator("#merendas li", { hasText: "Luís Paulo Camacho" })).toContainText("Encerrado hoje");
  await expect(page.locator("#merendas li", { hasText: "Boca da Baleia" })).toContainText("Sempre aberto");
  await open(page, "/hoje/sao-miguel");
  await expect(page.locator("#trilhos li")).toContainText("Fechado");
  await page.locator("#miradouros summary").click();
  await expect(page.locator("#miradouros li")).toHaveCount(16);
});

test("o cartão partilha a imagem e o texto com a hora e o aviso", async ({ page }) => {
  await page.addInitScript(() => { navigator.canShare = () => true; navigator.share = async (d) => { (window as unknown as { sent: unknown }).sent = { text: d!.text, type: d!.files![0]!.type, size: d!.files![0]!.size }; }; });
  await open(page, "/hoje/faial");
  await page.locator(".postal").click();
  await page.getByRole("button", { name: "Mandar a alguém" }).click();
  const sent = await page.evaluate(() => (window as unknown as { sent: { text: string; type: string; size: number } }).sent);
  expect(sent.text).toContain("Faial, domingo, 27 de dezembro. 17°, Muito nublado.");
  expect(sent.text).toContain("Leitura IPMA · 27/12/2026 · 09:50");
  expect(sent.text).toContain("Postal criado em 27/12/2026 · 10:00");
  expect(sent.text).toContain("Aviso amarelo: vento.");
  expect(sent.text).toMatch(/\/hoje\/faial$/);
  expect(sent.type).toBe("image/jpeg");
  expect(sent.size).toBeGreaterThan(40_000);
});

test("o resumo abre os detalhes, o perfil e o postal fotográfico com os créditos", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = files({ "warnings.json": file([]) });
  Object.assign((data["now.json"] as { data: object[] }).data[2]!, { feelsLike: 15, humidity: 80, visibilityM: 6300 });
  await open(page, "/hoje/terceira", data);
  await expect(page.locator(".previsao-ilha")).toHaveAttribute("href", "/terceira#previsao");
  await expect(page.locator(".descoberta figcaption")).toContainText("Fotografia de arquivo · Diego Delso");
  await expect(page.locator(".descoberta img")).toBeInViewport();
  const measure = page.locator('[data-medida="sensacao"]');
  await expect(measure).toBeHidden();
  await page.locator(".tecnica summary").click();
  await expect(measure).toHaveText(/15°/);
  await page.locator(".postal").click();
  await page.getByRole("button", { name: "Fotografia" }).click();
  await expect(page.locator(".cartao img")).toHaveAttribute("alt", /Diego Delso.*108273421.*CC BY-SA 4.0/);
  await expect(page.locator(".cartao a[download]")).toHaveAttribute("download", "terceira-2026-12-27-foto.jpg");
  await page.locator(".titulo-postal a").click();
  await expect(page.locator(".postal")).toBeFocused();
  await expect(page.locator("#cartao")).toBeHidden();
});

test("uma cópia guardada dos avisos não confirma o estado mesmo com rede", async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW));
  const data = files();
  await page.route("**/dados/*.json", r => {
    const key = r.request().url().split("/").pop()!;
    return key === "warnings.json" ? r.fulfill({ json: file([]), headers: { "x-guardado": "1" } }) : r.fulfill({ json: data[key] });
  });
  await page.goto("/hoje/terceira");
  await expect(page.locator(".avisos")).toContainText("Última leitura às 09:50");
  await page.locator(".postal").click();
  await expect(page.locator(".cartao img")).toHaveAttribute("alt", /Avisos por confirmar/);
});

test("com a página aberta, a ligação à descoberta e o postal acompanham a validade dos avisos", async ({ page, context }) => {
  await page.clock.install({ time: NOW });
  let warnings = { ...file([]), staleAfter: iso(2) };
  const data = files();
  await page.route("**/dados/*.json", r => {
    const key = r.request().url().split("/").pop()!;
    return r.fulfill({ json: key === "warnings.json" ? warnings : data[key] });
  });
  await page.goto("/hoje/santa-maria#cartao");
  const visit = page.locator(".ver-local");
  const postcard = page.locator(".cartao img");
  await expect(visit).toBeVisible();
  await expect(postcard).toHaveAttribute("alt", /Sem avisos/);
  await page.clock.fastForward(125_000);
  await expect(visit).toHaveCount(0);
  await expect(page.locator(".avisos")).toContainText("Última leitura às 09:50");
  await expect(postcard).toHaveAttribute("alt", /Avisos por confirmar/);
  await context.setOffline(true);
  warnings = file([]);
  await context.setOffline(false);
  await expect(visit).toBeVisible();
  await expect(postcard).toHaveAttribute("alt", /Sem avisos/);
  await context.setOffline(true);
  await expect(visit).toHaveCount(0);
  await expect(page.locator(".avisos a")).toHaveText("ipma.pt");
});

test("em inglês, a página de hoje e a da natureza não deixam português esquecido", async ({ page }) => {
  await open(page, "/en/hoje/terceira");
  await expect(page.locator("#miradouros h2")).toHaveText("Viewpoints: is it clear?");
  const left = () => page.evaluate(() => { const c = document.body.cloneNode(true) as HTMLElement; c.querySelectorAll('[lang="pt"], script, style, noscript, option').forEach((e) => e.remove()); return (c.textContent!.replace(/São \p{L}+/gu, "").match(/(?<!\p{L})(não|está|são|uma|às|até|há|com|para|hoje|amanhã|deve|nuvens|água|ilha|trilhos?|mar|vento|sem|aberto|parque)(?!\p{L})/giu) ?? []); });
  expect(await left()).toEqual([]);
  await page.goto("/en/natureza");
  await expect(page.locator("h1")).toHaveText("Nature by month");
  expect(await left()).toEqual([]);
});

test("do painel da ilha chega-se à página de hoje, e de uma ilha passa-se a outra", async ({ page }) => {
  await open(page, "/hoje/corvo");
  await page.locator("#ilha").selectOption({ label: "Pico" });
  await expect(page).toHaveURL(/\/hoje\/pico\/?$/);
  await page.goto("/pico");
  await page.locator(".util a").first().click();
  await expect(page).toHaveURL(/\/hoje\/pico\/?$/);
});


test("a nota de Santa Maria só conduz a Costa Sul com alertas atuais e sem restrições", async ({page}) => {
  await open(page, "/hoje/santa-maria");
  const link = page.locator('#natureza a[href*="pr05sma"]');
  await expect(link).toBeVisible();
  for (const status of [file([], true), file([{code:"PR05SMA",state:"parcial",note:"Troço encerrado"}])]) {
    await page.route("**/trails.json", r => r.fulfill({json:status}));
    await page.reload();
    await expect(page.locator("#natureza")).toContainText("Ribeira de São Francisco");
    await expect(link).toHaveCount(0);
  }
});

test("a descoberta abre a ficha certa e mantém os créditos ao alcance no telemóvel", async ({page}) => {
  await page.setViewportSize({width:320,height:710});
  const clear = file([{ island:"terceira", station:"LPLA", time:iso(-20), visibilityM:9999, layers:[] }]);
  await open(page, "/hoje/terceira#natureza", files({"warnings.json":file([]), "clouds.json":clear}));
  const card = page.locator("#natureza .descoberta");
  await expect(card).toHaveCount(1);
  await expect(card.locator("h3")).toContainText("pastagens");
  await card.locator("summary").click();
  await expect(card.getByText("Geoparque Açores")).toBeVisible();
  await expect(card.getByText(/Diego Delso/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await card.locator(".ver-local").click();
  await expect(page).toHaveURL(/explorar#ilha=terceira&local=terceira%2Fmiradouro%2Fserra-do-cume/);
  await expect(page.locator("#ficha")).toContainText("Serra do Cume");
});

test("sem dados, com aviso ou ao anoitecer, a história continua sem convite", async ({page}) => {
  await open(page, "/hoje/terceira#natureza", files({"clouds.json":file([{ island:"terceira", station:"LPLA", time:iso(-20), visibilityM:9999, layers:[] }])}));
  const card = page.locator(".descoberta");
  await expect(card).toBeVisible();
  await expect(card.locator(".ver-local")).toHaveCount(0);
  for (const warning of [null, file([],true)]) {
    await page.route("**/warnings.json", r => warning ? r.fulfill({json:warning}) : r.fulfill({status:500}));
    await page.reload();
    await expect(card).toContainText("Serra do Cume");
    await expect(card.locator(".ver-local")).toHaveCount(0);
  }
  await page.route("**/warnings.json",r => r.fulfill({json:file([])}));
  await page.route("**/hours.json",r => r.fulfill({json:file([{island:"terceira",sun:[{...sun,sunset:iso(-1)}],hours:[]}])}));
  await page.reload();
  await expect(card).toContainText("Serra do Cume");
  await expect(card.locator(".ver-local")).toHaveCount(0);
});

test("as duas descobertas de cada ilha funcionam sem rede, mesmo antes do histórico dos preços", async ({page}) => {
  test.setTimeout(45_000);
  await page.setViewportSize({width:360,height:780});
  await page.route("**/dados/*.json", r => r.abort());
  const titles = new Set<string>();
  for (const id of IDS) {
    // Com estas combinações, o calendário cobre as cinco épocas e as treze histórias permanentes.
    const months = id === "santa-maria" ? [1,6] : id === "pico" ? [1,8] : [1,10];
    for (const month of months) {
      await page.clock.setFixedTime(new Date(Date.UTC(2026,month-1,15,12)));
      if (month === months[0]) await page.goto("/hoje/" + id + "#natureza");
      else await page.reload();
      const card = page.locator("#natureza article");
      await expect(card).toHaveCount(1);
      await expect(card.locator(".ver-local")).toHaveCount(0);
      await expect(card.locator("img")).toHaveAttribute("src", /^\/locais\/\d+-mini\.webp$/);
      titles.add(await card.locator("h3").innerText());
      if (id === "corvo" && month === 10) {
        await expect(card).toContainText("Caldeirão");
        await expect(page.locator("#natureza")).not.toContainText("Aves vindas da América");
      }
    }
  }
  expect(titles.size).toBe(18);
});
