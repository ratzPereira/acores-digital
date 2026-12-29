import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a barra mantém o mapa, Hoje e Explorar na mesma linha a 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, current] of [
    ["/santa-maria", ".destino-mapa"],
    ["/hoje/santa-maria", ".destino-hoje"],
    ["/en/explorar#ilha=santa-maria", "#explorar"],
  ] as const) {
    await page.goto(path);
    const nav = page.locator(".nav-site");
    await expect(nav.locator(current)).toHaveAttribute("aria-current", "page");
    await expect(nav.locator(".destino-hoje")).toHaveAttribute("href", /\/hoje\/santa-maria$/);
    let end = 0;
    for (const selector of [".destino-mapa", ".destino-hoje", "#explorar", ".idioma", ".abrir-menu"]) {
      const link = nav.locator(selector);
      await expect(link).toBeInViewport({ ratio: 1 });
      const box = (await link.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(end);
      end = box.x + box.width;
    }
    await nav.locator(".abrir-menu").click();
    await expect(nav.locator('#menu-site [data-destino="util"]')).toHaveAttribute("href", /\/util\/santa-maria$/);
  }
});

test("Natureza começa pelo mês dos Açores e permite consultar o ano completo", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // Já é março em UTC, mas nos Açores ainda é fevereiro.
  await page.clock.setFixedTime(new Date("2027-03-01T00:30:00Z"));
  await page.goto("/en/natureza");
  await expect(page.getByRole("combobox")).toHaveValue("2");
  await expect(page.locator(".ano > li:visible h2").first()).toHaveText("Camellias in bloom");
  await page.clock.setFixedTime(new Date("2026-12-29T12:00:00Z"));
  await page.goto("/natureza");
  await expect(page.getByRole("combobox")).toHaveValue("12");
  await expect(page.locator(".ano > li:visible h2").first()).toHaveText("Cachalotes e golfinhos");
  const flowers = page.getByRole("heading", { name: "Camélias em flor" });
  await expect(flowers).toBeHidden();
  await page.getByRole("button", { name: "Ver todo o ano" }).click();
  await expect(flowers).toBeVisible();
  await page.getByRole("button", { name: "Mês atual" }).click();
  await expect(flowers).toBeHidden();
  await page.getByRole("combobox").selectOption("7");
  await expect(page.getByRole("heading", { name: "Hortênsias em flor" })).toBeVisible();
});

test("a ilha fica ao lado do título e o primeiro contacto cabe no ecrã", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/util/santa-maria");
  const title = (await page.locator("h1").boundingBox())!;
  const island = (await page.locator(".capa img").boundingBox())!;
  expect(island.x).toBeGreaterThan(title.x + title.width);
  await expect(page.locator(".socorro")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".numeros a").first()).toBeInViewport({ ratio: 1 });
});

test("a ilha acompanha o percurso entre a praia, Explorar, Hoje, Telefones e o mapa", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sao-jorge/preguica-velas");
  await expect(page.locator("#explorar")).toHaveAccessibleName("Explorar São Jorge");
  await page.locator("#explorar").click();
  await expect(page.locator("#ilha")).toHaveValue("sao-jorge");
  await page.locator("#ilha").selectOption("santa-maria");
  await expect(page.locator(".destino-mapa")).toHaveAttribute("href", "/santa-maria");
  await page.locator(".destino-hoje").click();
  await expect(page).toHaveURL(/\/hoje\/santa-maria\/?$/);
  await page.locator(".abrir-menu").click();
  await page.locator('#menu-site [data-destino="util"]').click();
  await expect(page).toHaveURL(/\/util\/santa-maria\/?$/);
  await expect(page.locator("#explorar")).toHaveAttribute("href", "/explorar#ilha=santa-maria");
  await page.locator(".indice summary").click();
  await page.locator('.indice [href="#combustiveis"]').click();
  await expect(page.locator("#combustiveis")).toBeInViewport();
  await page.locator(".destino-mapa").click();
  await expect(page.locator(".painel h2")).toHaveText("Santa Maria");
});

test("o painel ganha espaço e Escape fecha o menu sem perder a ilha", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/en/santa-maria");
  const block = page.locator(".conteudo");
  await expect(block.locator("h2")).toHaveText("Santa Maria");
  const height = await block.evaluate(n => n.clientHeight);
  await page.locator("#alargar").click();
  expect(await block.evaluate(n => n.clientHeight)).toBeGreaterThan(height + 150);
  await page.locator(".abrir-menu").click();
  await expect(page.locator("#menu-site")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-site")).toBeHidden();
  await expect(page.locator("#alargar")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#alargar")).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/\/en\/santa-maria\/?$/);
});

test("Explorar abre o miradouro escolhido na lista de Hoje", async ({ page }) => {
  await page.goto("/explorar#ilha=faial&tipo=miradouro");
  await page.locator(".escolher").filter({ hasText: "Monte da Guia" }).click();
  const name = await page.locator("#nome-local").innerText();
  await page.locator(".abrir").click();
  const current = page.locator('#miradouros li[aria-current="location"]');
  await expect(current).toContainText(name);
  await expect(current).toBeInViewport();
  await expect(current).toHaveCSS("outline-style", "solid");
});
