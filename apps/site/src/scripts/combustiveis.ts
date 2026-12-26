import type { FuelPrice } from "@acores/core";
import { euros, fuelAt, fuelChange, fuelIsCurrent, monthName } from "@acores/core/useful";

/** Os textos do bloco dos combustíveis num dado momento. Servem a construção do site e o browser, para nunca dizerem coisas diferentes. */
export function fuelText(rows: FuelPrice[], now: number): Record<string, string> {
  const list = fuelAt(rows, now), month = list[0]!.now.validFrom, out: Record<string, string> = {
    titulo: `Combustíveis em ${monthName(month)}`,
    passou: fuelIsCurrent(month, now) ? "" : `Estes preços são de ${monthName(month)}. Já houve mudança de mês e ainda não temos os novos.`,
  };
  for (const { now: f, next } of list) {
    out[f.product] = euros(f.priceEur);
    out[`muda:${f.product}`] = next ? `A partir de 1 de ${monthName(next.validFrom).split(" ")[0]}: ${euros(next.priceEur)}, ${fuelChange(f.priceEur, next.priceEur)}`
      : f.validFrom < month ? `Preço de ${monthName(f.validFrom)}. Ainda não temos o novo.` : "";
  }
  return out;
}
