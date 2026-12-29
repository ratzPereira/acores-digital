import type { FuelPrice } from "@acores/core";
import { EN } from "@acores/core/lang";
import { euros, fuelAt, fuelChange, fuelIsCurrent, monthName } from "@acores/core/useful";

const NAMES: Record<string, string> = { "Gasolina 95": "Petrol 95", "Gasóleo": "Diesel", "Gasóleo agrícola": "Farm diesel", "Gasóleo da pesca": "Fishing diesel", "Gás em garrafa": "Bottled gas", "Gás em garrafa leve": "Bottled gas, light cylinder" };
export const fuelName = (product: string, en = EN) => (en ? NAMES[product] ?? product : product);
/** Um ou dois atos por mês, com ligação também aos preços já publicados para o mês seguinte. */
export function fuelSources(rows: FuelPrice[], now: number, en = EN) {
  const links = new Map<string, string>();
  for (const { now: current, next } of fuelAt(rows, now)) {
    for (const f of [current, next]) {
      if (!f || links.has(f.actUrl)) continue;
      const act = /\/despacho-normativo\/(\d+)-(\d{4})-/.exec(f.actUrl);
      const name = act ? (en ? "Order " : "Despacho ") + act[1] + "/" + act[2] : (en ? "Official Journal" : "Jornal Oficial");
      links.set(f.actUrl, name + " · " + monthName(f.validFrom, en));
      if (f.via) links.set(f.via, new URL(f.via).hostname);
    }
  }
  return [...links];
}
/** Os textos do bloco dos combustíveis num dado momento. Servem a construção do site e o browser, para nunca dizerem coisas diferentes. */
export function fuelText(rows: FuelPrice[], now: number, en = EN): Record<string, string> {
  const t = (pt: string, english: string) => (en ? english : pt), name = (day: string) => monthName(day, en);
  const list = fuelAt(rows, now);
  if (!list.length) return { titulo: t("Combustíveis", "Fuel"), passou: t("Sem preços para esta data.", "No prices for this date.") };
  const month = list[0]!.now.validFrom, out: Record<string, string> = {
    titulo: t(`Combustíveis em ${name(month)}`, `Fuel prices in ${name(month)}`),
    passou: fuelIsCurrent(month, now) ? "" : t(`Estes preços são de ${name(month)}. Já houve mudança de mês e ainda não temos os novos.`, `These prices are from ${name(month)}. The month has changed and we don't have the new ones yet.`),
  };
  for (const { now: f, next } of list) {
    out[f.product] = euros(f.priceEur, en);
    out[`muda:${f.product}`] = next ? t(`A partir de 1 de ${name(next.validFrom).split(" ")[0]}: ${euros(next.priceEur)}, ${fuelChange(f.priceEur, next.priceEur)}`, `From 1 ${name(next.validFrom).split(" ")[0]}: ${euros(next.priceEur, true)}, ${fuelChange(f.priceEur, next.priceEur, true)}`)
      : f.validFrom < month ? t(`Preço de ${name(f.validFrom)}. Ainda não temos o novo.`, `Price from ${name(f.validFrom)}. We don't have the new one yet.`) : "";
  }
  return out;
}
