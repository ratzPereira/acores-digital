import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/util", "/util/sao-miguel", "/util/santa-maria", "/util/graciosa", "/fontes", "/sobre", "/privacidade", "/sismos"];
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
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
  await page.goto("/util");
  await expect(page.locator(".precos")).toContainText("1,834 €");
  await expect(page.locator("#passou")).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-01-02T12:00:00Z"));
  await page.reload();
  await expect(page.locator("#passou")).toBeVisible();
});

test("do mapa chega-se aos telefones da ilha aberta", async ({ page }) => {
  await page.goto("/terceira");
  await page.locator(".util a").first().click();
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
