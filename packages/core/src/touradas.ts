/** Touradas à corda: a época e as regras. Sem dependências: é usado no browser. Fontes em docs/confirmacoes.md. */
import { azoresDay, daysBetween } from "./calendar.ts";

/** Decreto Legislativo Regional n.º 5/2018/A: de 1 de maio a 15 de outubro, com três horas no máximo. */
export const LONGEST_HOURS = 3;
export function season(now: number): { open: true; ends: string; left: number } | { open: false; starts: string; wait: number } {
  const today = azoresDay(now), y = Number(today.slice(0, 4)), start = `${y}-05-01`, end = `${y}-10-15`;
  if (today >= start && today <= end) return { open: true, ends: end, left: daysBetween(today, end) };
  const starts = today < start ? start : `${y + 1}-05-01`;
  return { open: false, starts, wait: daysBetween(today, starts) };
}
export type Bullfight = { date: string; time: string | null; kind: string; parish: string | null; place: string | null; url: string };
/** As de hoje e dos próximos dias. A de hoje fica até ao fim do dia: a rua só reabre depois. */
export const comingUp = (list: Bullfight[], now: number, days = 7) => {
  const today = azoresDay(now);
  return list.filter((b) => b.date >= today && daysBetween(today, b.date) < days).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "99").localeCompare(b.time ?? "99"));
};
