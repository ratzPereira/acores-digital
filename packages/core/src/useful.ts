import { azoresDay } from "./calendar.ts";

/** O preço fixa-se para um mês. Passado esse mês, já não sabemos se ainda vale. */
export const fuelIsCurrent = (validFrom: string, now: number) => azoresDay(now).slice(0, 7) === validFrom.slice(0, 7);

type Priced = { product: string; priceEur: number; validFrom: string };
/** De cada produto, o preço que vale hoje e, se já se souber, o do mês seguinte. */
export function fuelAt<T extends Priced>(rows: T[], now: number): { now: T; next: T | null }[] {
  const today = azoresDay(now);
  return [...new Set(rows.map((r) => r.product))].flatMap((product) => {
    const all = rows.filter((r) => r.product === product).sort((a, b) => a.validFrom.localeCompare(b.validFrom));
    const current = all.filter((r) => r.validFrom <= today).at(-1);
    return current ? [{ now: current, next: all.find((r) => r.validFrom > today) ?? null }] : [];
  });
}
/** "desce 4,3 cêntimos" */
export function fuelChange(from: number, to: number): string {
  const c = Math.round((to - from) * 1000) / 10, n = Math.abs(c);
  return c ? `${c > 0 ? "sobe" : "desce"} ${String(n).replace(".", ",")} ${n === 1 ? "cêntimo" : "cêntimos"}` : "fica igual";
}

/** "dezembro de 2026" */
export const monthName = (day: string) => new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.parse(`${day}T00:00:00Z`));

/** "1,834 €": no combustível contam as três casas. */
export const euros = (v: number) => `${v.toFixed(3).replace(".", ",")} €`;

/** "296 203 000" */
export const phone = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ");

const GRADES = ["", "Impercetível", "Muito fraco", "Fraco", "Moderado", "Forte", "Bastante forte", "Muito forte", "Ruinoso", "Desastroso"];
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
/** "III/IV" → { grade: 4, word: "Fraco a moderado" }. Nomes da escala de Mercalli modificada, como os escreve o IPMA. */
export function strength(intensity: string | null): { grade: number; word: string } | null {
  const grades = (intensity ?? "").split("/").map((r) => ROMAN.indexOf(r));
  if (!intensity || grades.some((g) => g < 1)) return null;
  const words = grades.map((g) => GRADES[g]);
  return { grade: Math.max(...grades), word: words.every(Boolean) ? words.map((w, i) => (i ? w!.toLowerCase() : w)).join(" a ") : `Grau ${intensity}` };
}

const WINDS: Record<string, string> = { N: "norte", NNE: "nor-nordeste", NE: "nordeste", ENE: "lés-nordeste", E: "leste", ESE: "lés-sueste", SE: "sueste", SSE: "sul-sueste",
  S: "sul", SSW: "sul-sudoeste", SW: "sudoeste", WSW: "oés-sudoeste", W: "oeste", WNW: "oés-noroeste", NW: "noroeste", NNW: "nor-noroeste" };
/** "a cerca de 4 km a ENE de Doze Ribeiras" → "a cerca de 4 km a lés-nordeste de Doze Ribeiras" */
export const spelledOut = (place: string) => place.replace(/(km a )([NSEW]{1,3})(?= d)/, (all, a, w) => (WINDS[w] ? a + WINDS[w] : all));
