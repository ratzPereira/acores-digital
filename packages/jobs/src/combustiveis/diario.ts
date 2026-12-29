import { FuelPrice } from "@acores/core";
import { azoresDay } from "@acores/core/calendar";
import { PRODUCTS, merge, missing, wanted } from "./precos.ts";

export const origin = "https://diariodarepublica.pt";
export const actPath = /^\/dr\/detalhe\/despacho-normativo\/(\d+)-(20\d\d)-\d+$/;
type Act = { path: string; text: string };
const months = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
const clean = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

/** Só os dois sumários regionais. Exclui, por exemplo, o fuelóleo para eletricidade. */
export function candidates(results: Act[]) {
  const regional = results.filter(r => actPath.test(r.path) && /Ato do Jornal Oficial dos Açores/i.test(clean(r.text)));
  const find = (topic: RegExp) => regional.find(r => topic.test(clean(r.text)))?.path;
  const road = find(/combustíveis líquidos e dos gases de petróleo liquefeitos/i);
  const marked = find(/gasóleo colorido e marcado.*agricultura.*pesca/i);
  if (!road || !marked || road === marked) throw new Error("Não se identificaram os dois tipos de despacho na pesquisa.");
  return { road, marked };
}

function source({ path, text }: Act) {
  const match = actPath.exec(path);
  const normalized = clean(text);
  const issue = /Publicação:\s*JORNAL OFICIAL DOS AÇORES - 1\.ª SÉRIE, Nº (\d+), de (20\d\d-\d\d-\d\d)/i.exec(normalized);
  const body = normalized.split(/\bTEXTO\s+/)[1] ?? "";
  const title = /^Despacho Normativo n\.º (\d+)\/(20\d\d)\b/i.exec(body);
  if (!match || !issue || !title || match[1] !== title[1] || match[2] !== title[2] ||
      !issue[2]!.startsWith(title[2]!) || /\b(revogado|anulado|suspenso)\b/i.test(normalized.split("SUMÁRIO")[0]!)) {
    throw new Error("Não foi possível confirmar a identidade e a publicação do despacho açoriano.");
  }
  const dates = [...body.matchAll(/entram em vigor na Região Autónoma dos Açores a partir das zero horas do dia 0?1 de ([a-zç]+) de (20\d\d)\b/gi)];
  const month = months.indexOf(dates[0]?.[1]?.toLowerCase() ?? "") + 1;
  if (dates.length !== 1 || !month) throw new Error("Data de entrada em vigor ausente ou ambígua.");
  const validFrom = dates[0]![2] + "-" + String(month).padStart(2, "0") + "-01";
  const publication = issue[2]!;
  if (!Number.isFinite(Date.parse(publication)) || Math.abs(Date.parse(validFrom) - Date.parse(publication)) > 31 * 86400000) {
    throw new Error("Data de publicação incompatível com a entrada em vigor.");
  }
  return { body, validFrom, publication, issue: issue[1], actUrl: origin + path };
}

function price(body: string, label: RegExp, unit: "litro" | "quilograma") {
  const pattern = new RegExp(label.source + "\\s*€\\s*(\\d,\\d{3}) por " + unit + "\\b", "gi");
  const matches = [...body.matchAll(pattern)];
  if (matches.length !== 1) throw new Error("Preço em falta, repetido ou com unidade inesperada.");
  const value = Number(matches[0]![1]!.replace(",", "."));
  if (value <= .8 || value >= 4) throw new Error("Preço fora do intervalo de validação.");
  return value;
}

/** Um despacho em falta ou do mês anterior não autoriza uma atualização parcial. */
export function extract(road: Act, marked: Act, month: string, today: string): FuelPrice[] | null {
  const a = source(road), b = source(marked);
  if (a.publication > today || b.publication > today) throw new Error("Publicação futura.");
  if (a.validFrom !== month || b.validFrom !== month) return null;
  if (a.issue !== b.issue || a.publication !== b.publication || a.actUrl === b.actUrl) throw new Error("Despachos incompatíveis.");
  const fishing = price(b.body, /gasóleo colorido e marcado consumido na pesca artesanal é fixado em/, "litro");
  const fleet = price(b.body, /gasóleo colorido e marcado consumido pela frota de pesca costeira de convés fechado e do largo é fixado em/, "litro");
  if (fishing !== fleet) throw new Error("Os dois preços da pesca são diferentes.");
  const values = {
    GASOLINA: price(a.body, /Gasolina sem chumbo I\.O\. 95 octanas,[^;€]{1,140}[-–—]/, "litro"),
    GASOLEO: price(a.body, /Gasóleo, classificado pelo código NC [\d a]+[-–—]/, "litro"),
    AGRICOLA: price(b.body, /gasóleo colorido e marcado consumido na agricultura é fixado em/, "litro"),
    PESCA: fishing,
    GAS: price(a.body, /Butano em garrafas de 26 litros ou mais [-–—]/, "quilograma"),
    GAS_LEVE: price(a.body, /Butano em garrafas de 24 litros, construídas em materiais leves [^;€]{1,70}[-–—]/, "quilograma"),
  };
  return FuelPrice.array().length(6).parse(PRODUCTS.map(({ product, unit, campo }) => ({
    product, unit, priceEur: values[campo], validFrom: month,
    actUrl: campo === "AGRICOLA" || campo === "PESCA" ? b.actUrl : a.actUrl,
  })));
}

export function target(old: FuelPrice[], now: number) {
  const current = azoresDay(now).slice(0, 7) + "-01";
  return missing(old, current).length ? current : wanted(now);
}

export function combine(old: FuelPrice[], next: FuelPrice[], now: number) {
  const month = target(old, now);
  if (next.length !== PRODUCTS.length || missing(next, month).length) throw new Error("Preços incompletos ou mês incorreto.");
  for (const f of next) {
    const saved = old.find(r => r.validFrom === month && r.product === f.product);
    if (saved && saved.priceEur !== f.priceEur) throw new Error("Um valor já confirmado diverge do despacho.");
  }
  return merge(old, next, now);
}
