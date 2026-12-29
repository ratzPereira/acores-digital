import { chromium } from "@playwright/test";
import { candidates, extract, origin } from "./diario.ts";
import { USER_AGENT } from "../lib/http.ts";

export class Refusal extends Error {}
const challenge = /just a moment|cf-chl-|captcha|verifique que é humano|verify you are human/i;

/** Sem cookies de utilizador, conta, serviços de pesquisa ou APIs internas. Só no job. */
export async function collect(month: string, today: string) {
  const robots = await fetch(origin + "/robots.txt", { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20000) });
  if ([401, 403, 429].includes(robots.status)) throw new Refusal("robots.txt respondeu " + robots.status);
  if (!robots.ok && robots.status !== 404) throw new Error("Falhou a leitura do robots.txt");
  const policy = await robots.text();
  if (challenge.test(policy.slice(0, 3000)) || /^\s*disallow:[ \t]*[^\s#]/im.test(policy)) {
    throw new Refusal("Rever a política de acesso do Diário da República.");
  }
  const browser = await chromium.launch({ channel: "chrome" });
  let refusal = "";
  try {
    const page = await browser.newPage({ locale: "pt-PT", serviceWorkers: "block" });
    page.setDefaultTimeout(25000);
    await page.route("**/*", route => {
      const request = route.request();
      if (refusal || new URL(request.url()).origin !== origin ||
          ["image", "font", "media"].includes(request.resourceType())) return route.abort();
      return route.continue();
    });
    page.on("response", res => {
      if ([401, 403, 429].includes(res.status())) {
        refusal = "Consulta interrompida. HTTP " + res.status();
        void page.close().catch(() => {});
      }
    });
    const read = async () => {
      const text = await page.locator("body").innerText();
      if (challenge.test(text)) throw new Refusal("O Diário da República pediu verificação humana.");
      return text;
    };
    try {
      await page.goto(origin + "/dr/home", { waitUntil: "domcontentloaded" });
      await read();
      const field = page.getByPlaceholder("Pesquisar conteúdo");
      await field.fill('"preços máximos de venda ao público"');
      await field.press("Enter");
      const results = page.locator(".link-diploma");
      await results.first().waitFor();
      await read();
      const sort = page.locator("select").filter({ hasText: "mais recente" }).first();
      await sort.selectOption({ label: "Data: mais recente primeiro" });
      await page.waitForLoadState("networkidle");
      await results.filter({ hasText: "Ato do Jornal Oficial dos Açores" }).first().waitFor();
      await read();
      const selected = candidates(await results.evaluateAll(nodes => nodes.map(n => ({
        path: n.querySelector("a[href*='/dr/detalhe/despacho-normativo/']")?.getAttribute("href") ?? "",
        text: (n as HTMLElement).innerText,
      }))));
      async function act(path: string) {
        await page.goto(origin + path, { waitUntil: "domcontentloaded" });
        await read();
        await page.getByText(/zero horas do dia/i).first().waitFor({ state: "attached" });
        if (page.url() !== origin + path) throw new Error("Endereço do despacho inesperado.");
        return { path, text: await read() };
      }
      const road = await act(selected.road), marked = await act(selected.marked);
      console.log("Despachos consultados", origin + road.path, origin + marked.path);
      return extract(road, marked, month, today);
    } catch (e) {
      if (refusal) throw new Refusal(refusal);
      if (!page.isClosed()) await read();
      throw e;
    }
  } finally { await browser.close(); }
}
