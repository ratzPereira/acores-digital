import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const IDS = ["santa-maria", "sao-miguel", "terceira", "graciosa", "sao-jorge", "pico", "faial", "flores", "corvo"];
const iso = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const file = (data: object[]) => ({ fetchedAt: iso(-10), staleAfter: iso(60), data });
const from = Math.floor(Date.now() / 3_600_000) * 3_600_000, hourAt = (i: number) => new Date(from + i * 3_600_000).toISOString();
const sun = { sunrise: iso(-300), sunset: iso(300) };
const FILES: Record<string, object> = {
  "now.json": file(IDS.map((island) => ({ island, temp: 17.2, rain: 0, cloud: 60, wind: 24, gust: 40, windDirDeg: 230, code: 2, isDay: true, ...sun }))),
  "hours.json": file(IDS.map((island) => ({ island, sun: [sun, { sunrise: iso(1140), sunset: iso(1740) }], hours: Array.from({ length: 36 }, (_, i) => ({ time: hourAt(i), temp: 17, rain: i > 5 && i < 12 ? 1 : 0, cloud: i * 2.5, wind: 20 + i, gust: 40 + i, windDirDeg: 200, code: 2, uv: 3 })) }))),
  "sea.json": file(IDS.flatMap((island) => ["norte", "sul"].map((coast) => ({ island, coast, hourly: [{ time: hourAt(0), waveHeight: 2.3, waveDir: 320, wavePeriod: 9, seaTemp: 17.4, level: null }] })))),
  "warnings.json": file([{ area: "ACE", islands: ["terceira", "graciosa"], type: "Vento", level: "yellow", text: "Rajadas fortes até às 20 horas.", start: iso(-60), end: iso(600) }]),
  "forecast.json": file(IDS.map((island) => ({ island, date: iso(0).slice(0, 10), tMin: 12, tMax: 16, rainProb: 80, windDir: "N", windClass: 2, weatherType: 9 }))),
  "quakes.json": file([{ time: iso(-120), lat: 38.6, lon: -27.6, depthKm: 5, magnitude: 3.4, region: "W Terceira", nearest: "terceira", distanceKm: 33, felt: null }]),
  "felt.json": file([{ id: 3611, time: iso(-2880), islands: ["terceira"], magnitude: 3.4, epicentre: "a cerca de 4 km a ENE de Doze Ribeiras, ilha Terceira", intensity: "V", text: "O sismo foi sentido com intensidade máxima V (Escala de Mercalli Modificada) em Doze Ribeiras." }]),
  "trails.json": file([{ code: "PRC09SMI", state: "fechado", note: null }]),
};
const serve = (page: Page) => page.route("**/dados/*.json", (r) => { const f = FILES[r.request().url().split("/").pop()!]; return f ? r.fulfill({ json: f }) : r.fulfill({ status: 500 }); });

/** Palavras que nunca fazem parte de um nome próprio dos Açores que apareça no site. */
const PORTUGUESE = /(?<![\p{L}.])(não|nao|estão|está|são|uma|um|às|até|há|já|com|para|pela|pelo|sem|mais|ver|vê|segundo|agora|hoje|amanhã|ondas|chuva|vento|água|ilha|ilhas|trilho|trilhos|praias|hora|horas|dados|previsão|aviso|avisos|telefone|telefones|fechar|fechado|voltar|abrir|sítio|norte|oeste|leste|sudoeste|noroeste|sismo|sismos|feriado|gasóleo|gasolina|barco|autocarro|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|segunda-feira|sábado|domingo|recolhido|nublado|céu)(?!\p{L})/giu;
/** Nomes que ficam em português nas duas línguas. */
const NAMES = /São \p{L}+|Na Ilha|Maré de Agosto|Festival de Julho|Cais de Agosto|Trilho dos? [\p{L} ]+/gu;
/** Todo o texto visível e lido em voz alta, menos o que está marcado como português. */
async function leftovers(page: Page) {
  const text = await page.evaluate(() => {
    const out: string[] = [document.title];
    const walk = (n: Node) => {
      if (n.nodeType === 3) { if (n.textContent!.trim()) out.push(n.textContent!.trim()); return; }
      if (!(n instanceof Element) || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(n.tagName) || n.getAttribute("lang") === "pt") return;
      for (const a of ["aria-label", "aria-valuetext", "title", "alt", "placeholder"]) if (n.getAttribute(a)) out.push(n.getAttribute(a)!);
      // os nomes de praias, trilhos e portos são nomes próprios
      if (n.matches(".praia-ponto, .porto")) return;
      n.childNodes.forEach(walk);
    };
    walk(document.body);
    return out;
  });
  return text.filter((s) => s.replace(NAMES, "").match(PORTUGUESE));
}

test("em inglês, o mapa e uma ilha não deixam português esquecido", async ({ page }) => {
  await serve(page);
  await page.goto("/en");
  await expect(page.locator("#resumo")).toHaveText("Yellow warning on 2 islands.");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await leftovers(page)).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.locator("#onde-abrir").click();
  await expect(page.locator("#onde-lista li").first()).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
  await page.locator("#onde .fechar").click();
  await page.locator(".ilha[data-id=terceira] > a").first().click();
  await expect(page).toHaveURL(/\/en\/terceira$/);
  for (const tab of ["Weather", "Beaches", "Trails", "Travel", "Events"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    expect(await leftovers(page), tab).toEqual([]);
  }
  await page.locator(".painel .conteudo a[href^='/en/util']").first().click();
  await expect(page).toHaveURL(/\/en\/util\/terceira\/?$/);
});

for (const path of ["/en/terceira/biscoitos", "/en/faial/porto-pim", "/en/sao-miguel/trilhos/pr04smi", "/en/sao-miguel/trilhos/prc09smi", "/en/faial/viajar/horta-madalena", "/en/corvo", "/en/pico"])
  test(`${path} está todo em inglês`, async ({ page }) => {
    await serve(page);
    await page.goto(path);
    await expect(page.locator(".painel h2")).toBeVisible();
    await expect(page.locator("#resumo")).not.toBeEmpty();
    expect(await leftovers(page)).toEqual([]);
  });

for (const path of ["/en/util", "/en/util/terceira", "/en/util/graciosa", "/en/sismos", "/en/estado", "/en/fontes", "/en/sobre", "/en/instalar", "/en/privacidade"])
  test(`${path} está todo em inglês e lê-se no telemóvel`, async ({ page }) => {
    await serve(page);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    if (path === "/en/sismos") await expect(page.locator("#sentidos li").first()).toBeVisible();
    expect(await leftovers(page)).toEqual([]);
    // as ligações ficam na versão inglesa, menos a que muda de língua
    expect(await page.locator("a[href^='/']:not([hreflang])").evaluateAll((a) => a.map((x) => x.getAttribute("href")!).filter((h) => !/^\/en(\/|$)/.test(h)))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

test("a ligação da língua fica na mesma página, para lá e para cá", async ({ page }) => {
  await serve(page);
  await page.goto("/");
  await page.locator(".ilha[data-id=flores] > a").first().click();
  await expect(page).toHaveURL(/\/flores$/);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/flores\/?$/);
  await expect(page.locator(".painel h2")).toHaveText("Flores");
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/flores\/?$|127\.0\.0\.1:\d+\/flores\/?$/);
  await page.goto("/en/util/pico");
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\d\/util\/pico\/?$/);
});

test("no telemóvel, a língua cabe na primeira linha do mapa e está no fim do painel da ilha", async ({ page }) => {
  await serve(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/pico");
  await page.locator(".painel .so-telemovel").click();
  await expect(page).toHaveURL(/\/en\/pico\/?$/);
  await page.locator(".painel .so-telemovel").click();
  await expect(page).toHaveURL(/\d\/pico\/?$/);
  await page.goto("/");
  const line = async (id: string) => (await page.locator(id).boundingBox())!.y;
  expect(Math.abs((await line("#util")) - (await line("#lingua")))).toBeLessThan(4);
});
