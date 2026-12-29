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
const felt = file([{ id: 3611, time: iso(-2880), islands: ["terceira"], magnitude: 3.4, epicentre: "a cerca de 4 km a ENE de Doze Ribeiras, ilha Terceira", intensity: "V", text: "O sismo foi sentido com intensidade máxima V (Escala de Mercalli Modificada) em Doze Ribeiras e Serreta (concelho de Angra do Heroísmo)." }]);
const from = Math.floor(Date.now() / 3_600_000) * 3_600_000;
const hours = file(IDS.map((island) => ({ island, sun: [{ sunrise: iso(-300), sunset: iso(300) }, { sunrise: iso(1140), sunset: iso(1740) }],
  hours: Array.from({ length: 36 }, (_, i) => ({ time: new Date(from + i * 3_600_000).toISOString(), temp: 17 - 4 * Math.sin(i / 4), rain: i > 5 && i < 12 ? (i - 5) / 3 : 0, cloud: i * 2.5, wind: 20 + i, gust: 40 + i, windDirDeg: 200 + i * 5, code: 2, uv: 1 })) })));
const trails = file([{ code: "PRC09SMI", state: "fechado", note: null }, { code: "GR01FLO", state: "parcial", note: "Etapa 2 Encerrada" }]);
const ALL = { "trails.json": trails, "now.json": now(), "hours.json": hours, "sea.json": sea, "warnings.json": warnings, "forecast.json": forecast, "quakes.json": quakes, "felt.json": felt };
const serve = (page: Page, files: Record<string, object>) => page.route("**/dados/*.json", (r) => {
  const body = files[r.request().url().split("/").pop()!];
  return body ? r.fulfill({ json: body }) : r.fulfill({ status: 500 });
});
test("se falta a ilha na estimativa, usa a previsão certa e mostra a origem e o período das ondas", async ({ page }) => {
  const partial = now();
  partial.data = partial.data.slice(0, 1);
  const planned = structuredClone(hours);
  for (const row of planned.data) Object.assign(row.hours[0]!, { temp: 14, feelsLike: 12, humidity: 80, visibilityM: 800, uv: null });
  await serve(page, { ...ALL, "now.json": partial, "hours.json": planned });
  await page.goto("/terceira");
  await expect(page.locator(".temp")).toHaveText("14°");
  await expect(page.locator(".origem-tempo")).toContainText("Previsão para Angra");
  await expect(page.locator(".factos.ar")).toContainText("12°");
  await expect(page.locator(".factos.ar")).toContainText("80%");
  await expect(page.locator(".factos.ar")).toContainText("800 m");
  await expect(page.locator(".lado.norte")).toContainText("período de 9,0 s");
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
    for (const id of IDS) for (const part of [`.foto[data-foto=${id}] picture img`, `.ilha[data-id=${id}] .nome`]) {
      const b = (await page.locator(part).boundingBox())!;
      const apart = b.x > controls.x + controls.width || b.x + b.width < controls.x || b.y > controls.y + controls.height || b.y + b.height < controls.y;
      expect(apart, part).toBe(true);
    }
    await expect(page.getByRole("link", { name: /^Terceira\s*17°\s*, muito nublado, aviso amarelo de vento$/ })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `mapa-${name}`);

    await page.locator(".ilha[data-id=terceira] > a").first().click();
    await expect(page).toHaveURL(/\/terceira$/);
    await expect(page.locator(".painel h2")).toHaveText("Terceira");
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
  await expect(page).toHaveURL(/:\d+\/$/);
});

test("a previsão por toque acompanha o gráfico e regressa à hora atual", async ({ page }) => {
  await serve(page, ALL);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/santa-maria");
  const panel = page.locator(".conteudo");
  const buttons = panel.locator(".atalhos-hora button");
  await expect(buttons).toHaveCount(5);
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator(".grafico input")).toHaveValue("1");
  await expect(panel.locator(".leitura-hora")).toContainText("21 km/h");
  await panel.locator(".voltar").click();
  await expect(panel.locator(".grafico input")).toHaveValue("0");
  await expect(panel.locator(".leitura-hora")).toBeHidden();
  expect(await panel.evaluate(n => n.scrollWidth <= n.clientWidth)).toBe(true);
});

test("fotografias da ilha, créditos e perfis continuam separados da navegação", async ({ page }) => {
  await serve(page, ALL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/terceira");
  await page.getByRole("button", { name: "Praias", exact: true }).click();
  const first = page.locator(".locais-ilha .miniatura:visible").first();
  await first.click();
  const dialog = page.locator(".foto-ilha");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".autoria a")).toHaveCount(2);
  await expect.poll(() => dialog.locator("img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(first).toBeFocused();
  await expect(page).toHaveURL(/\/terceira\/?$/);
  await page.getByRole("button", { name: "Trilhos", exact: true }).click();
  const trail = page.locator(".locais-ilha li", { hasText: "Relheiras de São Brás" });
  await expect(trail.locator(".sem-foto")).toHaveCount(1);
  await expect(trail.locator(".mini svg")).toHaveCount(1);
});

test("os meses dos sismos seguem a hora dos Açores, incluindo a viragem do ano", async ({ page }) => {
  const events = ["2027-01-01T01:10:00Z", "2027-01-01T00:50:00Z"].map((time, i) => ({
    ...felt.data[0], id: i + 1, time, islands: [i === 0 ? "pico" : "terceira"],
  }));
  await serve(page, { "felt.json": file(events) });
  await page.goto("/sismos");
  const months = page.locator("#meses-sismos details");
  await expect(months).toHaveCount(2);
  await expect(months.first().locator("summary")).toContainText("Janeiro de 2027");
  await expect(months.last().locator("summary")).toContainText("Dezembro de 2026");
  await expect(months.last().locator("li")).toBeHidden();
  await page.locator("#abrir-meses").click();
  await expect(months.last().locator("li")).toBeVisible();
  await page.locator("#ilha").selectOption("terceira");
  await expect(months).toHaveCount(1);
  await expect(months.first().locator("li")).toBeVisible();
  await expect(page.locator("#abrir-meses")).toBeHidden();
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

for (const [name, width, height] of SCREENS)
  test(`${name}: da ilha à praia e de volta`, async ({ page }) => {
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    await page.goto("/terceira");
    await page.getByRole("button", { name: "Praias", exact: true }).click();
    // no teste a ondulação vem de noroeste: a costa sul fica abrigada e os Biscoitos não
    const names = await page.locator(".praias strong").allTextContents();
    expect(names.indexOf("Silveira")).toBeLessThan(names.indexOf("Biscoitos"));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `praias-${name}`);
    await page.locator(".praias a[data-praia=biscoitos]").click();
    await expect(page).toHaveURL(/\/terceira\/biscoitos$/);
    await expect(page.locator(".painel h2")).toHaveText("Biscoitos");
    await expect(page.locator(".veredito")).toHaveText("Ondas grandes, mais altas do que uma pessoa.");
    await expect(page.locator(".conteudo")).toContainText("Não temos informação sobre caravelas");
    await expect(page.locator(".sinal-nome")).toHaveText([/^As ondas vêm daqui/, /^O vento vem daqui/]);
    await page.waitForTimeout(1500);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `praia-${name}`);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/terceira$/);
  });

test("sem dados do mar, a praia di-lo em vez de parecer calma", async ({ page }) => {
  await serve(page, { ...ALL, "sea.json": undefined as never });
  await page.goto("/faial/porto-pim");
  await expect(page.locator(".veredito")).toHaveText("Sem dados do mar para esta hora.");
  await expect(page.locator(".conteudo")).not.toContainText(/quase sem ondas/i);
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
  await page.locator(".ilha[data-id=corvo] > a").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".painel h2")).toHaveText("Corvo");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ilha[data-id=corvo] > a").first()).toBeFocused();
});

test("a minha ilha fica guardada como atalho e nunca redireciona", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/pico");
  await page.getByRole("button", { name: "Guardar como a minha ilha" }).click();
  await page.goto("/");
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator("#minha")).toHaveText("A minha ilha: Pico");
});

test("com tudo em baixo, mostra as nove ilhas e diz o que falta, sem fingir que não há avisos", async ({ page }) => {
  await serve(page, {});
  await page.goto("/");
  await expect(page.locator("#resumo")).toHaveText("Não conseguimos ler os avisos do IPMA.");
  await expect(page.locator(".ilha[data-id]")).toHaveCount(9);
  await page.goto("/corvo");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler o tempo");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler os avisos");
  await expect(page.locator("body")).not.toContainText("Sem avisos");
});

test("um 'sem avisos' antigo vem assinalado", async ({ page }) => {
  await serve(page, { ...ALL, "warnings.json": file([], -5) });
  await page.goto("/");
  await expect(page.locator("#resumo")).toContainText("Dados antigos");
  await page.locator("#onde-abrir").click();
  await expect(page.locator("#onde-lista")).toContainText("Avisos por confirmar");
  await expect(page.locator("#onde-lista")).not.toContainText("Está bom");
  await expect(page.locator("#onde-lista a")).toHaveAttribute("href", "https://www.ipma.pt/");
  await page.goto("/terceira");
  await expect(page.locator(".onde")).toContainText("Sugestões suspensas");
  await expect(page.locator(".onde .escolhas")).toHaveCount(0);
});

test("o aviso começa e acaba entre duas leituras do mapa", async ({ page }) => {
  await serve(page, { ...ALL, "warnings.json": file([{ ...warnings.data[0], start: iso(1), end: iso(3) }]) });
  await page.clock.install();
  await page.goto("/terceira");
  await expect(page.locator(".calmo").first()).toContainText("Sem avisos");
  await page.clock.fastForward(120_000);
  await expect(page.locator(".aviso").first()).toContainText("Rajadas fortes");
  await page.clock.fastForward(120_000);
  await expect(page.locator(".calmo").first()).toContainText("Sem avisos");
});

test("a comparação suspende sugestões quando a leitura expira e recupera quando volta a rede", async ({page}) => {
  const data = { ...ALL, "warnings.json": file([]) };
  await serve(page, data);
  await page.clock.install();
  await page.goto("/");
  await page.locator("#onde-abrir").click();
  await expect(page.locator("#onde-lista li")).toHaveCount(9);
  await page.clock.fastForward(61 * 60_000);
  await expect(page.locator("#onde-lista li")).toHaveCount(0);
  await expect(page.locator("#onde-lista")).toContainText("Avisos por confirmar");
  data["warnings.json"] = file([], 120);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator("#onde-lista li")).toHaveCount(9);
});

test("a paisagem mantém a hora ao trocar de gráfico e de página", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await serve(page, ALL);
  await page.goto("/pico#previsao");
  await expect(page.locator("#alargar")).toHaveAttribute("aria-expanded", "true");
  const range = page.locator(".grafico input");
  await range.fill("4");
  await page.locator(".metricas button").nth(1).click();
  await expect(page.locator(".barras")).toBeVisible();
  await expect(range).toHaveValue("4");
  await page.goto("/hoje/pico");
  await page.goto("/pico#previsao");
  await expect(range).toHaveValue("4");
  await page.locator(".voltar").click();
  await expect(range).toHaveValue("0");
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("as ilhas são links normais", async ({ page }) => {
    await page.goto("/");
    await page.locator(".ilha[data-id=faial] > a").first().click();
    await expect(page).toHaveURL(/\/faial\/?$/);
    await expect(page.locator(".painel h2")).toHaveText("Faial");
  });
});

test("no telemóvel, a praia fica no sítio certo da fotografia mesmo com zoom máximo", async ({ page }) => {
  await serve(page, ALL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/faial/porto-pim");
  await expect(page.locator(".veredito")).not.toBeEmpty();
  await page.waitForTimeout(400);
  const photo = page.locator('.mosaico img[data-q="praia-porto-pim"].pronta');
  await expect(photo).toHaveCount(1);
  const off = await photo.evaluate((img: HTMLElement) => {
    const r = img.getBoundingClientRect(), p = document.querySelector(".praia-ponto.aqui")!.getBoundingClientRect();
    return { x: Math.abs(p.x - r.x - r.width / 2), y: Math.abs(p.y - r.y - r.height / 2), snap: r.width / img.offsetWidth };
  });
  expect(off.x).toBeLessThan(6);
  expect(off.y).toBeLessThan(6);
  expect(off.snap).toBeLessThan(3); // quanto vale no ecrã um píxel de arredondamento
});

/** Liga a participação só neste teste: na build de produção sem endereço ela não aparece. */
const join = async (page: Page, answer: (body: { tipo: string; valor: string | null } | null) => { status?: number; json?: object }) => {
  await page.route(/\/faial\/porto-pim\/?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/data-relatos(="")?(?=[\s>])/, 'data-relatos="/relatos"') }); });
  await page.route("**/relatos", (r) => r.fulfill(answer(r.request().postDataJSON())));
};
const said = (caravelas: object[]) => ({ agora: iso(0), praias: { "faial/porto-pim": { caravelas } } });

for (const [name, width, height] of SCREENS)
  test(`${name}: ler e dizer o que se vê na praia`, async ({ page }) => {
    await serve(page, ALL);
    await join(page, (b) => ({ json: said([{ valor: "algumas", pessoas: b?.valor === "algumas" ? 3 : 2, ultimo: iso(-20) }]) }));
    await page.setViewportSize({ width, height });
    await page.goto("/faial/porto-pim");
    await expect(page.locator(".relatos")).toContainText(/Algumas caravelas\s*segundo 2 pessoas, a última às/);
    await page.getByRole("button", { name: "Estás na praia? Diz o que vês" }).click();
    const some = page.getByRole("group", { name: "Vês caravelas?" }).getByRole("button", { name: "Algumas" });
    await some.click();
    await expect(some).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".relatos")).toContainText("segundo 3 pessoas");
    await expect(page.locator(".resposta")).toContainText("Obrigado");
    await expect.poll(() => page.locator(".sinais").evaluate((n) => getComputedStyle(n).opacity)).toBe("1"); // as etiquetas entram aos poucos
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await some.scrollIntoViewIfNeeded();
    await shot(page, `participar-${name}`);
    await page.locator(".caminho a").click();
    await expect(page.locator(".praias a[data-praia=porto-pim] .dito")).toContainText("Algumas caravelas, segundo 3 pessoas");
  });

test("sem relatos, ou sem os conseguir ler, nunca diz que não há caravelas", async ({ page }) => {
  await serve(page, ALL);
  let up = true;
  await join(page, (b) => (b ? { status: 503, json: {} } : up ? { json: { agora: iso(0), praias: {} } } : { status: 503, json: {} }));
  await page.goto("/faial/porto-pim");
  await expect(page.locator(".relatos")).toHaveText("Ninguém disse nada nas últimas horas.");
  await page.getByRole("button", { name: "Estás na praia? Diz o que vês" }).click();
  const none = page.getByRole("button", { name: "Não vejo nenhuma" });
  await none.click();
  await expect(page.locator(".resposta")).toContainText("Não conseguimos guardar");
  await expect(none).toHaveAttribute("aria-pressed", "false");
  up = false;
  await page.reload();
  await expect(page.locator(".relatos")).toHaveText("Não conseguimos ler o que as pessoas disseram.");
});

for (const [name, width, height] of SCREENS)
  test(`${name}: trilhos acesos no mapa, um aberto e um fechado`, async ({ page }) => {
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    await page.goto("/sao-miguel");
    await page.getByRole("button", { name: "Trilhos", exact: true }).click();
    await expect(page.locator(".tracados .traco")).toHaveCount(32);
    await expect(page.locator(".tracados .fechado")).toHaveCount(1);
    await expect(page.locator(".resumo-trilhos")).toHaveText("Um trilho está fechado nesta ilha.");
    await expect(page.locator(".mini svg")).toHaveCount(32);
    await page.waitForTimeout(700);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `trilhos-${name}`);
    await page.locator(".praias a", { hasText: "Lagoa das Furnas" }).click();
    await expect(page).toHaveURL(/\/sao-miguel\/trilhos\/prc06smi$/);
    await expect(page.locator(".painel h2")).toHaveText("Lagoa das Furnas");
    await expect(page.locator(".conteudo")).toContainText("Não está na lista oficial de trilhos fechados.");
    await expect(page.locator(".leitura")).toHaveText(/^Ao fim de 0,0\skm estás a \d+\sm de altitude\.$/);
    await page.getByRole("slider", { name: "Posição no trilho" }).fill("100");
    await expect(page.locator(".leitura")).toHaveText(/^Ao fim de 4,7\skm/);
    await expect(page.locator(".andante")).toBeVisible();
    await page.waitForTimeout(2500);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `trilho-${name}`);
    // o traçado escolhido cabe na parte livre do ecrã
    const line = (await page.locator(".escolhido").boundingBox())!;
    expect(line.x).toBeGreaterThan(width > height ? width * 0.41 : 0);
    expect(line.x + line.width).toBeLessThan(width);
    expect(line.y).toBeGreaterThan(0);
    expect(line.y + line.height).toBeLessThan(width > height ? height : height * 0.47);
    await page.keyboard.press("Escape");
    await page.locator(".praias a", { hasText: "Sanguinho" }).click();
    await expect(page.locator(".trilho-fechado")).toContainText("Trilho fechado");
    await expect(page.locator(".conteudo")).not.toContainText("Não está na lista");
    await expect(page.locator(".conteudo")).not.toContainText("Dá tempo?");
    await shot(page, `trilho-fechado-${name}`);
  });

test("sem a lista de fechados, um trilho nunca parece aberto", async ({ page }) => {
  await serve(page, { ...ALL, "trails.json": undefined as never });
  await page.goto("/pico/trilhos/pr19pic");
  await expect(page.locator(".aviso.ilegivel").first()).toContainText("Não conseguimos ler se este trilho está fechado");
  await expect(page.locator(".painel h2")).toHaveText("Caminho das Lagoas");
  await expect(page.locator(".conteudo")).toContainText("O traçado do Pico ainda não está nos dados abertos");
  await page.keyboard.press("Escape");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler que trilhos estão fechados");
  await expect(page.locator(".conteudo")).not.toContainText("Nenhum trilho");
});

test("a página de privacidade diz o que se guarda", async ({ page }) => {
  await page.goto("/privacidade");
  await expect(page.locator("h1")).toHaveText("O que sabemos sobre ti");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const [name, width, height] of SCREENS)
  test(`${name}: viajar do Faial para o Pico`, async ({ page }) => {
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    await page.goto("/faial");
    await page.getByRole("button", { name: "Viajar", exact: true }).click();
    await expect(page.locator(".rotas .rota").first()).toBeAttached();
    await expect(page.locator(".ilha[data-id=pico]")).toHaveClass(/vizinha/);
    await expect(page.locator(".paragens")).toBeAttached();
    await expect(page.getByRole("link", { name: "Partidas de hoje, na SATA" })).toHaveAttribute("href", /departure=HOR/);
    // a câmara acabou de recuar quando o Faial deixa de se mexer
    let last = "";
    await expect.poll(async () => { const was = last; last = JSON.stringify(await page.locator(".foto[data-foto=faial]").boundingBox()); return was === last; }, { intervals: [400] }).toBe(true);
    // todas as ilhas ligadas cabem na parte livre do ecrã
    for (const id of ["faial", "pico", "sao-jorge"]) {
      const b = (await page.locator(`.foto[data-foto=${id}]`).boundingBox())!;
      expect(b.x, id).toBeGreaterThan(width > height ? width * 0.4 : -1);
      expect(b.x + b.width, id).toBeLessThan(width + 1);
      expect(b.y + b.height, id).toBeLessThan(width > height ? height : height * 0.48);
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `viajar-${name}`);
    await page.locator("a[data-praia='viajar/horta-madalena']").click();
    await expect(page).toHaveURL(/\/faial\/viajar\/horta-madalena$/);
    await expect(page.locator(".painel h2")).toHaveText("Horta → Madalena");
    await expect(page.locator(".veredito")).toHaveText("Mar agitado ao largo.");
    await expect(page.locator(".conteudo")).toContainText("O barco sai?Não sabemos.");
    await expect(page.locator(".conteudo")).not.toContainText("Fora de época");
    await expect(page.locator(".porto")).toHaveText(["Horta", "Madalena"]);
    await expect(page.locator(".barco")).toHaveCount(1);
    await page.waitForTimeout(1500);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `travessia-${name}`);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Viajar", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Tempo", exact: true }).click();
    await expect(page.locator(".rotas, .paragens, .aeroporto, .vizinha")).toHaveCount(0);
  });

test("a mesma travessia lê-se ao contrário na outra ilha, e sem mar não inventa", async ({ page }) => {
  await serve(page, { ...ALL, "sea.json": undefined as never });
  await page.goto("/pico/viajar/horta-madalena");
  await expect(page.locator(".painel h2")).toHaveText("Madalena → Horta");
  await expect(page.locator(".veredito")).toHaveText("Não conseguimos ler o estado do mar.");
});

test("Santa Maria não tem barco, e o Corvo não tem autocarro", async ({ page }) => {
  await serve(page, ALL);
  for (const [id, text] of [["santa-maria", "Não encontrámos barcos regulares"], ["corvo", "O Corvo não tem carreiras de autocarro."]] as const) {
    await page.goto(`/${id}`);
    await page.getByRole("button", { name: "Viajar", exact: true }).click();
    await expect(page.locator(".conteudo")).toContainText(text);
  }
});

test("nada consegue deslocar a página para fora do sítio", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/faial");
  expect(await page.locator(".app").evaluate((n) => { n.scrollLeft = 200; n.scrollTop = 200; return [n.scrollLeft, n.scrollTop]; })).toEqual([0, 0]);
});

for (const [name, width, height] of SCREENS)
  test(`${name}: as festas da Terceira`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-06-20T12:00:00Z"));
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    await page.goto("/terceira");
    await page.getByRole("button", { name: "Festas", exact: true }).click();
    await expect(page.locator(".conta")).toHaveText("Faltam 4 dias");
    await expect(page.locator(".proxima h3")).toHaveText("São João");
    const fair = page.locator(".festas li", { hasText: "Sanjoaninas" }).first();
    await expect(fair).toContainText("data por marcar");
    await expect(fair).toContainText("Costuma ser à volta de 24 de junho.");
    await expect(page.locator(".vila")).toHaveText(["Angra do Heroísmo24 jun", "Praia da Vitória11 ago"]);
    // os cinco separadores cabem numa linha
    const tabs = page.locator(".modos"), box = (await tabs.boundingBox())!;
    expect(await tabs.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true);
    expect(box.height).toBeLessThan(60);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await shot(page, `festas-${name}`);
    await page.getByRole("button", { name: "Tempo", exact: true }).click();
    await expect(page.locator(".arraial, .vila")).toHaveCount(0);
  });

test("no dia do feriado, a ilha di-lo logo no início", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-06-24T12:00:00Z"));
  await serve(page, ALL);
  await page.goto("/faial");
  await expect(page.locator(".hoje")).toHaveText("Hoje: São João, feriado na Horta.");
  await page.goto("/sao-jorge");
  await expect(page.locator(".modos")).toBeVisible();
  await expect(page.locator(".hoje")).toHaveCount(0);
});

test("o calendário descarrega-se num formato válido", async ({ request }) => {
  const text = await (await request.get("/calendario/terceira.ics")).text();
  expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
  expect(text.match(/BEGIN:VEVENT/g)!.length).toBe(text.match(/END:VEVENT/g)!.length);
  expect(text).toContain("SUMMARY:Batalha da Praia (feriado na Praia da Vitória)");
  expect(text).not.toContain("Sanjoaninas");
  expect(Math.max(...text.split("\r\n").map((l) => Buffer.byteLength(l)))).toBeLessThanOrEqual(75);
});

test("ao mergulhar numa praia chega a fotografia aérea, e só a do que se vê", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { const m = /\/ilhas\/[a-z-]+\/(.+)\.avif$/.exec(r.url()); if (m) asked.push(m[1]!); });
  await serve(page, ALL);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("#resumo")).toHaveText("Aviso amarelo em 5 ilhas.");
  expect(asked).toEqual([]);
  await page.goto("/terceira/biscoitos");
  await expect(page.locator('.mosaico img[data-q="praia-biscoitos"].pronta')).toHaveCount(1);
  expect(asked.length).toBeLessThan(12);
  // o recorte tem de estar no sítio: a praia fica a meio dele
  const [pin, cut] = await Promise.all([page.locator(".praia-ponto[data-praia=biscoitos]").boundingBox(), page.locator('[data-q="praia-biscoitos"]').boundingBox()]);
  expect(Math.abs(pin!.x + pin!.width / 2 - cut!.x - cut!.width / 2)).toBeLessThan(6);
  expect(Math.abs(pin!.y + pin!.height / 2 - cut!.y - cut!.height / 2)).toBeLessThan(6);
  await page.locator("#todas").click();
  await expect(page.locator(".mosaico")).toHaveCount(0);
});

test("quem poupa dados não descarrega a fotografia aérea", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  await serve(page, ALL);
  await page.goto("/terceira/biscoitos");
  await expect(page.locator(".veredito")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator(".mosaico")).toHaveCount(0);
});

test("o painel conta os sismos sentidos na ilha e diz quando não os consegue ler", async ({ page }) => {
  await serve(page, ALL);
  await page.goto("/terceira");
  await expect(page.locator(".sentidos li")).toContainText("Forte");
  await page.goto("/corvo");
  await expect(page.locator(".temp")).toHaveText("17°");
  await expect(page.locator(".sentidos")).toHaveCount(0);
  const { "felt.json": _, ...rest } = ALL;
  await page.unrouteAll();
  await serve(page, rest);
  await page.goto("/terceira");
  await expect(page.locator(".conteudo")).toContainText("Não conseguimos ler os comunicados do CIVISA");
});

// O Chrome chegou a desfocar a fotografia nalguns tamanhos, com tudo carregado e sem erro nenhum. Só olhando se vê.
// O mar fica à vista de propósito: sem ele por baixo, o defeito não aparece.
for (const [name, width, height] of SCREENS)
  test(`${name}: a fotografia das nove ilhas está nítida`, async ({ page }) => {
    test.slow();
    await serve(page, { ...ALL, "now.json": now(0) });
    await page.setViewportSize({ width, height });
    const blurred: string[] = [];
    for (const id of IDS) {
      await page.goto(`/${id}`);
      await expect(page.locator(".temp")).toHaveText("17°");
      await page.addStyleTag({ content: ".nomes, .controlos, .vento { visibility: hidden !important; }" });
      await page.waitForTimeout(900);
      const box = (await page.locator(`.foto[data-foto="${id}"]`).boundingBox())!;
      const png = (await page.screenshot({ clip: { x: box.x + box.width * 0.35, y: box.y + box.height * 0.4, width: box.width * 0.3, height: box.height * 0.25 } })).toString("base64");
      // diferença média entre píxeis vizinhos: baixa quando está desfocado
      const detail = await page.evaluate(async (src) => {
        const img = new Image(); img.src = `data:image/png;base64,${src}`; await img.decode();
        const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }), q = c.getContext("2d")!;
        q.drawImage(img, 0, 0);
        const d = q.getImageData(0, 0, c.width, c.height).data;
        let sum = 0, n = 0;
        for (let y = 0; y < c.height; y++) for (let x = 1; x < c.width; x++) { const i = (y * c.width + x) * 4; sum += Math.abs(d[i + 1]! - d[i - 3]!); n++; }
        return sum / n;
      }, png);
      if (process.env.NITIDEZ) console.log(`nitidez ${name} ${id}: ${detail.toFixed(2)}`);
      if (detail < 6.5) blurred.push(`${id}: ${detail.toFixed(2)}`);
    }
    expect(blurred).toEqual([]);
  });

for (const [name, width, height] of SCREENS)
  test(`${name}: nas Festas, os nomes das vilas não se tapam`, async ({ page }) => {
    await serve(page, ALL);
    await page.setViewportSize({ width, height });
    for (const id of ["sao-miguel", "pico"]) {
      await page.goto(`/${id}`);
      await expect(page.locator("#resumo")).not.toBeEmpty();
      await page.getByRole("button", { name: "Festas", exact: true }).click();
      await page.waitForTimeout(900);
      const clash = await page.locator(".vila b").evaluateAll((list) => {
        const boxes = list.map((n) => ({ n: n.textContent, r: n.getBoundingClientRect() }));
        return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom).map((b) => `${a.n} / ${b.n}`));
      });
      expect(clash).toEqual([]);
      const lowest = await page.locator(".vila b").evaluateAll((list) => Math.max(...list.map((n) => n.getBoundingClientRect().bottom)));
      // o painel começa a tapar o mapa 24 píxeis abaixo do seu topo; o título não serve de medida, porque desliza
      expect(lowest).toBeLessThan(width > height ? height : (await page.locator(".painel").boundingBox())!.y + 24);
    }
  });


test("os nove nomes respondem ao toque, com a ilha guardada e aviso antigo", async ({page}) => {
  await serve(page, {...ALL, "warnings.json":file([], -1)});
  await page.addInitScript(() => localStorage.setItem("minha-ilha","santa-maria"));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await expect(page.locator("#resumo")).toContainText("Avisos por confirmar");
  await expect(page.locator("#resumo")).not.toContainText("Sem avisos");
  for (const [width,height] of [[320,568],[360,740],[390,844],[430,932],[568,320],[844,390]] as const) {
    await page.setViewportSize({width,height});
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll(".ilha[data-id] > a:first-child")].filter(a => {
      const r = a.querySelector(".nome")!.getBoundingClientRect();
      return !a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(a=>a.textContent)), {message:String(width)}).toEqual([]);
  }
  await page.locator("#abrir-hora").click();
  await page.locator("#hora").fill("3");
  await expect(page.locator("#abrir-hora")).toContainText(/\d\d:00/);
});

test("a estrela fica à vista e desfazer recupera a ilha anterior", async ({page}) => {
  await serve(page,ALL);
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(()=>localStorage.setItem("minha-ilha","faial"));
  await page.goto("/santa-maria");
  const save = page.locator(".guardar-ilha");
  await expect(save).toBeInViewport();
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Desfazer"}).click();
  expect(await page.evaluate(()=>localStorage.getItem("minha-ilha"))).toBe("faial");
});
