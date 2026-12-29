import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/util", "/util/sao-miguel", "/util/santa-maria", "/util/graciosa", "/fontes", "/sobre", "/privacidade", "/sismos", "/hoje", "/natureza"];
for (const path of PAGES)
  test(`${path} lê-se no telemóvel e passa na acessibilidade`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    if (process.env.SHOTS) {
      const name = path.slice(1).replace("/", "-");
      await page.screenshot({ path: `${process.env.SHOTS}/${name}-m.png`, fullPage: true });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
    }
  });

test("os telefones ligam a um toque e o que não está confirmado não aparece", async ({ page }) => {
  await page.goto("/util/santa-maria");
  await expect(page.locator(".socorro")).toHaveAttribute("href", "tel:112");
  await expect(page.locator('[data-tipo="saude"] a')).toHaveAttribute("href", "tel:+351296820100");
  await expect(page.locator('[data-tipo="bombeiros"]')).toContainText("liga 112");
  await expect(page.locator('[data-tipo="bombeiros"] .numeros')).toHaveCount(0);
});

test("o preço do combustível avisa quando o mês já passou", async ({ page }) => {
  // Isolar o relógio do teste das futuras recolhas reais.
  await page.route(/\/util\/?$/, async r => {
    const res = await r.fetch(), rows = [{ product: "Gasolina 95", unit: "litro", priceEur: 1.834, validFrom: "2026-12-01", actUrl: "https://jo.azores.gov.pt/x" }];
    await r.fulfill({ response: res, body: (await res.text()).replace(/data-precos="[^"]*"/, `data-precos="${JSON.stringify(rows).replaceAll('"', "&#34;")}"`) });
  });
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
  await page.goto("/util");
  await expect(page.locator(".precos")).toContainText("1,834 €");
  await expect(page.locator("#passou")).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-01-02T12:00:00Z"));
  await page.reload();
  await expect(page.locator("#passou")).toBeVisible();
});

test("quando já se sabe o preço do mês seguinte, a página diz quanto muda e troca sozinha no dia 1", async ({ page }) => {
  await page.route(/\/util\/?$/, async (r) => {
    const res = await r.fetch(), rows = [1.834, 1.812].map((priceEur, i) => ({ product: "Gasolina 95", unit: "litro", priceEur, validFrom: i ? "2027-01-01" : "2026-12-01", actUrl: i ? "https://diariodarepublica.pt/dr/detalhe/despacho-normativo/42-2026-999" : "https://jo.azores.gov.pt/x" }));
    await r.fulfill({ response: res, body: (await res.text()).replace(/data-precos="[^"]*"/, `data-precos="${JSON.stringify(rows).replaceAll('"', "&#34;")}"`) });
  });
  await page.clock.install({ time: new Date("2027-01-01T00:58:00Z") });
  await page.goto("/util");
  await expect(page.locator(".precos").first()).toContainText("A partir de 1 de janeiro: 1,812 €, desce 2,2 cêntimos");
  await expect(page.locator(".atos a")).toHaveCount(2);
  await page.clock.fastForward(130000);
  await expect(page.locator(".atos a")).toHaveText("Despacho 42/2026 · janeiro de 2027");
  await expect(page.locator("#combustiveis")).toHaveText("Combustíveis em janeiro de 2027");
  await expect(page.locator(".precos dd").first()).toHaveText("1,812 €");
  await expect(page.locator("#passou")).toBeHidden();
});

test("do mapa chega-se aos telefones da ilha aberta", async ({ page }) => {
  await page.goto("/terceira");
  await page.locator(".util a[href$=\"/util/terceira\"]").click();
  await expect(page).toHaveURL(/\/util\/terceira\/?$/);
  await expect(page.locator("h1")).toContainText("Terceira");
});

test("no telemóvel, as ligações, os botões e a régua não se tapam", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("minha-ilha", "santa-maria"));
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator("#minha")).toBeVisible();
    const hits = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>(".topo > *, .controlos button, .tempo, .app > footer > *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width > 1);
      const out: string[] = [], boxes = items.map((e) => [e.textContent!.trim().slice(0, 20), e.getBoundingClientRect()] as const);
      boxes.forEach(([a, r], i) => boxes.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${a} × ${b}`); }));
      return out;
    });
    expect(hits, String(width)).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/topo-${width}.png` });
  }
});

test("os sismos sentidos dizem onde e com que força", async ({ page }) => {
  const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
  const one = (id: number, islands: string[], intensity: string) => ({ id, time: at(-id), islands, magnitude: 3.4, epicentre: "a cerca de 4 km a ENE de Doze Ribeiras, ilha Terceira", intensity, text: "O sismo foi sentido com intensidade máxima V (Escala de Mercalli Modificada) em Doze Ribeiras, Santa Bárbara, Cinco Ribeiras, S. Bartolomeu, Serreta, Raminho e Altares (concelho de Angra do Heroísmo)." });
  let ok = true;
  await page.route("**/dados/felt.json", (r) => (ok ? r.fulfill({ json: { fetchedAt: at(-10), staleAfter: at(60), data: [one(2000, ["terceira"], "V"), one(9000, ["sao-miguel", "terceira"], "III/IV"), one(20000, ["faial"], "VI/VII")] } }) : r.fulfill({ status: 500 })));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sismos#terceira");
  await expect(page.locator("#sentidos li")).toHaveCount(2);
  await expect(page.locator("#sentidos li").first()).toContainText("Forte");
  await expect(page.locator("#sentidos li").first()).toContainText("lés-nordeste");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sentidos-m.png`, fullPage: true });
  await page.getByLabel("Mostrar").selectOption("corvo");
  await expect(page.locator("#estado")).toContainText("Nenhum comunicado para esta ilha");
  await page.getByLabel("Mostrar").selectOption("");
  await expect(page.locator("#sentidos li")).toHaveCount(3);
  if (process.env.SHOTS) { await page.setViewportSize({ width: 1280, height: 800 }); await page.screenshot({ path: `${process.env.SHOTS}/sentidos.png`, fullPage: true }); }
  ok = false;
  await page.reload();
  await expect(page.locator("#estado")).toContainText("Não conseguimos ler");
});

test("no telemóvel, as letras leem-se e os botões têm tamanho para um dedo", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/terceira", "/terceira/biscoitos", "/sao-miguel/trilhos/pr04smi", "/faial/viajar/horta-madalena", "/util/terceira", "/sismos", "/instalar"]) {
    await page.goto(path);
    await page.waitForTimeout(1200);
    const bad = await page.evaluate(() => {
      const seen = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 1 && !e.closest("[aria-hidden=true]");
      const out: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const e = walk.currentNode.parentElement!, t = walk.currentNode.textContent!.trim();
        if (t && !["SCRIPT", "STYLE"].includes(e.tagName) && seen(e) && parseFloat(getComputedStyle(e).fontSize) < 14) out.push(`letra: ${t.slice(0, 30)}`);
      }
      for (const e of document.querySelectorAll("a, button, select, summary")) {
        const inline = e.tagName === "A" && getComputedStyle(e).display === "inline" && e.parentElement!.textContent!.trim().length > e.textContent!.trim().length + 3;
        if (seen(e) && !inline && e.getBoundingClientRect().height < 43) out.push(`toque: ${e.textContent!.trim().slice(0, 30)}`);
      }
      return out;
    });
    expect(bad, path).toEqual([]);
  }
});
