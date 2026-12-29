import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Explorar cruza pesquisas e filtros e mantém os favoritos ao mudar de língua", async ({ page }) => {
  await page.goto("/explorar");
  const count = page.locator("#quantidade");
  await expect(count).toHaveText("282 resultados");
  await expect(page.locator("#terra img")).toBeVisible();
  await page.locator("#mais").click();
  await expect(page.locator(".escolher")).toHaveCount(48);
  await page.locator("#ilha").selectOption("faial");
  await page.locator("[data-tipo=trilho]").click();
  await expect(count).toHaveText("11 resultados");
  await page.locator("#filtros").click();
  await page.locator('#opcoes [value=circular]').click();
  await page.locator("#aplicar").click();
  await page.locator("#pesquisa").fill("prc04fai");
  await expect(count).toHaveText("1 resultado");
  await expect(page.locator(".abrir")).toHaveAttribute("href", "/faial/trilhos/prc04fai");
  await page.locator("#lista .guardar").click();
  await expect(page.locator("#ficha .guardar")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("#quantos")).toHaveText("1");
  await page.locator("#filtros").click();
  await expect(page.locator('#opcoes [value=circular]')).toHaveAttribute("aria-pressed","true");
  await page.locator("#cancelar").click();
  await page.locator("#limpar").click();
  await page.locator("#favoritos").click();
  await page.locator("#idioma").click();
  await expect(count).toHaveText("1 result");
  await expect(page.locator(".abrir")).toHaveAttribute("href", "/en/faial/trilhos/prc04fai");
  await page.locator("#ficha .guardar").click();
  await expect(page.locator("#vazio")).toContainText("no favourites");
  await page.locator("#limpar").click();
  await expect(count).toHaveText("282 results");
});

test("no telemóvel abre a ilha certa, percorre as fichas e regressa à lista", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/hoje/faial");
  await page.locator('header a[href*="explorar"]').click();
  await expect(page.locator("#ilha")).toHaveValue("faial");
  await expect(page.locator("#quantidade")).toHaveText("32 resultados");
  await page.locator("[data-tipo=miradouro]").click();
  await page.locator("#filtros").click();
  await page.locator('#opcoes [value=alto]').click();
  await page.locator("#aplicar").click();
  await page.locator(".escolher").first().click();
  await expect(page.locator("dialog #terra img")).toBeVisible();
  const first = await page.locator("#nome-local").innerText();
  await page.locator("#seguinte").click();
  await expect(page.locator("#nome-local")).not.toHaveText(first);
  await page.locator("#ficha .guardar").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#quantos")).toHaveText("1");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  await page.locator(".escolher").first().click();
  await page.locator(".abrir").click();
  await expect(page.locator("#miradouros")).toBeInViewport();
});

test("a proximidade só é ativada pelo botão e não envia a posição", async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  page.on("request", r => requests.push(r.url()));
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 38.55425123, longitude: -28.60823123 });
  await page.goto("/explorar");
  await expect(page.locator("#nome-local")).toHaveText("Porto Pim");
  await expect(page.locator("#raio")).toBeHidden();
  await page.locator("#perto").click();
  await expect(page.locator("#nome-local")).toHaveText("Almoxarife");
  await page.locator("#filtros").click();
  await page.locator("#raio").selectOption("1");
  await page.locator("#aplicar").click();
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
  expect(page.url()).not.toContain("38.55425123");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("38.55425123");
  expect(requests.filter(u => !u.startsWith(baseURL!) || u.includes("38.55425123"))).toEqual([]);
  await page.locator("#perto").click();
  await expect(page.locator("#quantidade")).toHaveText("282 resultados");
  await expect(page.locator("#raio")).toBeHidden();
});

test("com localização recusada continua a ser possível pesquisar", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, fail) => fail?.({ code: 1 } as GeolocationPositionError);
  });
  await page.goto("/explorar");
  await page.locator("#perto").click();
  await expect(page.locator("#aviso-geo")).toContainText("bloqueada");
  await page.locator("#pesquisa").fill("faja de lopo vaz");
  await expect(page.locator("#nome-local")).toHaveText("Fajã de Lopo Vaz");
});

test("cancelar a localização descarta respostas tardias e os favoritos funcionam sem armazenamento", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = success => {
      window.addEventListener("posicao", () => success({ coords: { latitude: 38.55425, longitude: -28.60823 } } as GeolocationPosition), { once: true });
    };
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
  });
  await page.goto("/explorar");
  await page.locator("#perto").click();
  await expect(page.locator("#aviso-geo")).toContainText("A localizar");
  await page.locator("#perto").click();
  await page.evaluate(() => window.dispatchEvent(new Event("posicao")));
  await expect(page.locator("#raio")).toBeHidden();
  await expect(page.locator("#nome-local")).toHaveText("Porto Pim");
  await page.locator("#ficha .guardar").click();
  await page.locator("#favoritos").click();
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
  await expect(page.locator("#aviso-memoria")).toContainText("até fechares");
});

test("a partir do mapa, Explorar respeita a ilha e não fica tapado nos ecrãs pequenos", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/faial");
  await expect(page.locator("#explorar")).toHaveAttribute("href", "/explorar#ilha=faial");
  const link = await page.locator("#explorar").boundingBox(), back = await page.locator("#todas").boundingBox();
  expect(back!.x + back!.width).toBeLessThan(link!.x);
  await page.locator("#explorar").click();
  await expect(page.locator("#ilha")).toHaveValue("faial");
  await page.goto("/explorar#ilha=corvo&tipo=parque");
  await expect(page.locator("#ilha")).toHaveValue("corvo");
  await expect(page.locator("#vazio")).toBeVisible();
  await page.locator("#limpar").click();
  await expect(page.locator("#quantidade")).toHaveText("282 resultados");
});

test("Explorar é acessível na lista e na ficha móvel", async ({ page }) => {
  await page.goto("/explorar");
  await expect(page.locator("#nome-local")).toBeVisible();
  const violations = async () => (await new AxeBuilder({ page }).analyze()).violations.map(v => [v.id, v.nodes.map(n => n.target)]);
  expect(await violations()).toEqual([]);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.locator(".escolher").first().click();
  await expect(page.locator("#ampliar")).toBeVisible();
  expect(await violations()).toEqual([]);
  await page.locator("#ampliar").click();
  expect(await violations()).toEqual([]);
});

test("fotografia, mapa, original e licença acompanham o local selecionado", async ({ page }) => {
  await page.goto("/explorar");
  await expect(page.locator("#ampliar img")).toHaveAttribute("src", "/locais/163456936.webp");
  await page.locator("#alternar").click();
  await expect(page.locator("#ampliar")).toBeHidden();
  await expect(page.locator("#legenda")).toContainText("° N");
  await page.locator("#alternar").click();
  await page.locator("#legenda button").click();
  await expect(page.locator("#creditos")).toContainText("Vitor Oliveira");
  await expect(page.getByRole("link", {name:"CC BY-SA 2.0"})).toHaveAttribute("href","https://creativecommons.org/licenses/by-sa/2.0");
  await expect(page.getByRole("link", {name:"Wikimedia Commons"})).toHaveAttribute("href", /curid=163456936$/);
  await page.keyboard.press("Escape");
  await page.locator("#seguinte").click();
  await expect(page.locator("#legenda")).toContainText("Diego Delso");
  await page.locator("#pesquisa").fill("Piolho");
  await expect(page.locator("#alternar")).toBeHidden();
  await expect(page.locator("#ampliar")).toBeHidden();
  await expect(page.locator("#pino")).toBeVisible();
  await expect(page.locator("#lista .mini")).toBeVisible();
});

test("se faltar um WebP usa o mapa sem bloquear a pesquisa", async ({ page }) => {
  await page.route("**/locais/163456936*.webp", r => r.abort());
  await page.goto("/explorar");
  await expect(page.locator("#lista li").first().locator(".mini")).toBeVisible();
  await expect(page.locator("#pino")).toBeVisible();
  await expect(page.locator("#ampliar")).toBeHidden();
  await page.locator("#seguinte").click();
  await expect(page.locator("#ampliar")).toBeVisible();
});

test("distingue as vistas aéreas da IDEiA das fotografias do Commons", async ({ page }) => {
  await page.goto("/explorar#q=Carapacho&tipo=praia");
  await expect(page.locator(".amostra .aerea")).toHaveText("Vista aérea");
  await expect(page.locator("#legenda button")).toContainText("IDEiA");
  await page.locator("#ampliar").click();
  await expect(page.locator("#creditos")).toContainText("Governo dos Açores");
  await expect(page.locator("#creditos")).not.toContainText("Wikimedia");
  await expect(page.locator("#creditos a").last()).toHaveAttribute("href", /^https:\/\/sma\.idea\.azores\.gov\.pt\//);
  await page.keyboard.press("Escape");
  await page.locator("#pesquisa").fill("Poças Sul dos Mosteiros");
  await expect(page.locator("#legenda button")).toContainText("Carlos Pacheco");
  await expect(page.locator(".amostra .aerea")).toHaveCount(0);
});

test("a galeria móvel segue os filtros, salta lacunas e mantém a ficha ao fechar", async ({ page }) => {
  await page.setViewportSize({width:360,height:740});
  await page.goto("/explorar#ilha=faial&tipo=parque");
  await page.locator(".escolher").first().click();
  await page.locator("#ampliar").click();
  await expect(page.locator("#numero-foto")).toHaveText("1 / 2");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#titulo-foto")).toHaveText("Falca, Faial");
  await expect(page.locator("#creditos")).toContainText("Domínio público");
  await page.locator("#foto-anterior").click();
  await expect(page.locator("#titulo-foto")).toHaveText("Cabouco Velho, Faial");
  await page.locator("#foto-seguinte").click();
  await expect(page.locator("#titulo-foto")).toHaveText("Falca, Faial");
  await page.locator("#fechar-foto").click();
  await expect(page.locator("#nome-local")).toHaveText("Falca");
  await expect(page.locator("#ampliar img")).toHaveAttribute("src", "/locais/13302861.webp");
  await page.locator("#fechar").click();
  await expect(page.locator("#lista [aria-current]")).toContainText("Falca");
});


test("combina critérios, recupera de zero e abre a mesma ficha depois de partilhar", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/sao-jorge");
  await page.locator("#explorar").click();
  await page.locator("[data-tipo=trilho]").click();
  await page.locator("#filtros").click();
  for (const key of ["curto","fácil","circular"]) await page.locator(`#opcoes [value="${key}"]`).click();
  await expect(page.locator("#aplicar")).toBeDisabled();
  await expect(page.locator("#sugestao")).toContainText("Retirar «Fácil»");
  expect((await new AxeBuilder({page}).analyze()).violations.map(v=>v.id)).toEqual([]);
  await page.locator("#sugestao button").click();
  await page.locator("#aplicar").click();
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
  expect(page.url()).not.toContain("local=");
  await page.locator(".escolher").click();
  const url = page.url();
  expect(url).toContain("local=");
  await page.goBack();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#ilha")).toHaveValue("sao-jorge");
  await expect(page.locator(".escolher")).toBeFocused();
  await page.goForward();
  await expect(page.locator("dialog[open] #nome-local")).toHaveText("Caminho das Fontes");
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/sao-jorge\/?$/);
  await page.goto(url);
  await expect(page.locator("dialog[open] #nome-local")).toHaveText("Caminho das Fontes");
  await page.locator("#fechar").click();
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("um favorito noutra ilha pode ser encontrado sem perder o contexto", async ({page}) => {
  await page.goto("/explorar#ilha=sao-jorge");
  await page.locator("#lista .guardar").first().click();
  await page.locator("#ilha").selectOption("faial");
  await page.locator("#favoritos").click();
  await expect(page.locator("#vazio")).toContainText("Faial · Não tens favoritos nesta ilha");
  await page.locator("#vazio button").click();
  await expect(page.locator(".escolher")).toHaveCount(1);
  await page.locator("#repor-pesquisa").click();
  await expect(page.locator("#ilha")).toHaveValue("faial");
});

test("alertas antigos aparecem na lista e na ficha com a data da leitura", async ({page}) => {
  await page.route("**/trails.json", r => r.fulfill({ json:{
    fetchedAt:"2026-01-03T11:00:00Z", staleAfter:"2026-01-04T11:00:00Z",
    data:[{code:"PR05SMA",state:"fechado",note:null}]
  }}));
  await page.clock.setFixedTime(new Date("2026-01-06T11:00:00Z"));
  await page.goto("/explorar#q=PR05SMA");
  await expect(page.locator(".alerta-lista")).toContainText("Lista antiga · Fechado");
  await expect(page.locator(".alerta-ficha")).toContainText("3 de janeiro");
});

test("no telemóvel a primeira imagem fica à vista e a ficha usa a história do local", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const root of ["", "/en"]) {
    await page.goto(root + "/explorar#ilha=terceira");
    const first = page.locator(".escolher").first();
    await expect(first).toContainText("Serra do Cume");
    await page.evaluate(() => document.fonts.ready);
    expect((await first.locator("img").boundingBox())!.y).toBeLessThanOrEqual(290);
    await first.click();
    await expect(page.locator("#legenda .arquivo")).toHaveText(root ? "Archive image" : "Imagem de arquivo");
    await expect(page.locator("#local .historia-local p")).toContainText(root ? "stone walls" : "muros de pedra");
    await page.locator(".historia-local summary").click();
    await expect(page.locator(".historia-local a")).toHaveAttribute("href", /azoresgeopark/);
    await page.locator("#seguinte").click();
    await expect(page.locator("#local .historia-local")).toHaveCount(0);
  }
});

test("ao fechar a ficha, a lista longa mantém o foco e a posição", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/explorar");
  await page.locator("#mais").click();
  const place = page.locator(".escolher").nth(33);
  await place.evaluate(node => node.scrollIntoView({block:"center"}));
  const y = await page.evaluate(() => window.scrollY);
  await place.click();
  await page.locator("#fechar").click();
  await expect(place).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test("desfazer repõe o coração na ficha, na lista e nos favoritos vazios", async ({page}) => {
  await page.setViewportSize({width:375,height:720});
  await page.goto("/explorar");
  const heart = page.locator("#lista .guardar").first();
  await heart.click();
  await page.locator(".escolher").first().click();
  await page.locator("#ficha .guardar").click();
  await page.locator("#local #desfazer").click();
  await expect(page.locator("#ficha .guardar")).toHaveAttribute("aria-pressed","true");
  await page.locator("#fechar").click();
  await expect(heart).toHaveAttribute("aria-pressed","true");
  await page.locator("#favoritos").click();
  await page.locator(".escolher").click();
  await page.locator("#ficha .guardar").click();
  await expect(page.locator("#vazio")).toBeVisible();
  await page.locator("main #desfazer").click();
  await expect(heart).toBeFocused();
  await page.reload();
  await expect(page.locator("#quantos")).toHaveText("1");
  await expect(page.locator("#quantidade")).toHaveText("1 resultado");
});
