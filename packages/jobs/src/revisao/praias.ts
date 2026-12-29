import { chromium } from "@playwright/test";
import { z } from "zod";
import { USER_AGENT } from "../lib/http.ts";
import { Parar, verificar, verificarPolitica } from "./fontes.ts";

const months = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
export function periodo(s: string, year: number) {
  const match = /^(\d{1,2}) de ([a-zç]+) a (\d{1,2}) de ([a-zç]+)$/.exec(s);
  if (!match) return false;
  function day(i: number) {
    const m = months.indexOf(match![i+1]!), d = Number(match![i]);
    const date = new Date(Date.UTC(year,m,d));
    return date.getUTCMonth() === m && date.getUTCDate() === d ? date.getTime() : NaN;
  }
  return day(1) < day(3);
}

export function praias(rows: string[][], year: number) {
  const field = z.string().trim().min(1).max(130);
  const row = z.tuple([z.literal("Açores"), field, field, z.string().regex(/^PTA[A-Z0-9]{3}$/),
    field, z.string(), field.refine(s => periodo(s,year))]);
  const data = z.array(row).min(1).parse(rows).map(([,ilha,concelho,codigo,nome,,epoca]) =>
    ({ ilha, concelho, codigo, nome, epoca }));
  if (new Set(data.map(b => b.codigo)).size !== data.length) throw new Error("Códigos repetidos");
  return data;
}

export async function consultarPraias(year: number) {
  const origin = "https://diariodarepublica.pt";
  await verificarPolitica(new URL(origin + "/dr/home"));
  const browser = await chromium.launch({ channel: "chrome" });
  let refused = false;
  try {
    const page = await browser.newPage({ locale: "pt-PT", userAgent: USER_AGENT, serviceWorkers: "block" });
    page.setDefaultTimeout(25000);
    await page.route("**/*",route => {
      const r = route.request();
      return refused || new URL(r.url()).origin !== origin || ["media","image","font"].includes(r.resourceType())
        ? route.abort() : route.continue();
    });
    page.on("response", r => {
      if ([401,403,429].includes(r.status())) {
        refused = true;
        void page.close().catch(() => {});
      }
    });
    async function read() {
      const text = (await page.locator("body").innerText()).replace(/\s+/g," ");
      verificar(text);
      return text;
    }
    await page.goto(origin+"/dr/home",{waitUntil:"domcontentloaded"});
    await read();
    const search = page.getByPlaceholder("Pesquisar conteúdo");
    await search.fill('"identificação das águas balneares costeiras e de transição"');
    await search.press("Enter");
    const results = page.locator(".link-diploma");
    await results.first().waitFor();
    await read();
    await page.locator("select").filter({hasText:"mais recente"}).first().selectOption({label:"Data: mais recente primeiro"});
    await page.waitForLoadState("networkidle");
    await read();
    const paths = await results.evaluateAll(ns=>ns.map(n=>n.querySelector("a[href*='/dr/detalhe/portaria/']")?.getAttribute("href") ?? ""));
    if (!paths.some(p=>/portaria\//.test(p))) throw new Error("Pesquisa sem portarias reconhecíveis");
    const matches = paths.filter(p=>/^\/dr\/detalhe\/portaria\/[0-9a-z-]+-\d+$/.test(p) && p.includes("-"+year+"-"));
    if (!matches.length) return null;
    if (matches.length !== 1) throw new Error("Portarias ambíguas");
    const url = origin+matches[0];
    await verificarPolitica(new URL(url));
    await page.goto(url,{waitUntil:"networkidle"});
    const text = await read();
    if (url !== page.url() || !text.includes("para o ano de "+year) || !text.includes("Região Autónoma dos Açores")
        || !text.includes("Em vigor") || /revogado|suspenso|anulado/i.test(text.split("SUMÁRIO")[0]!))
      throw new Error("Confirmar identidade e vigência da portaria");
    const rows = await page.locator("tr").evaluateAll(nodes=>nodes.map(n=>[...n.querySelectorAll("td")].map(td=>td.innerText.replace(/\s+/g," ").trim())).filter(row=>row[0]==="Açores" || row[3]?.startsWith("PTA")));
    return { year, url, data: praias(rows,year) };
  } catch(e) {
    if (refused) throw new Parar("Recusa no Diário da República");
    throw e;
  } finally { await browser.close(); }
}
