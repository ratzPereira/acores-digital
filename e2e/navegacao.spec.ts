import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
