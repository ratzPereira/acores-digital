import type { Hours } from "@acores/core";
import { azoresTime } from "@acores/core/time";
import { tr } from "@acores/core/lang";

const H = 3_600_000;
type Sample = Pick<Hours["hours"][number], "time" | "gust" | "rain" | "code">;

/** O job já atribui cada acumulado à hora de início. Só usamos três intervalos completos. */
export function nextChange(hours: readonly Sample[], start: number): string | null {
  const pos = hours.findIndex(h => Date.parse(h.time) === start);
  if (pos < 0) return null;
  const span = hours.slice(pos, pos + 4);
  if (span.length !== 4 || span.some((h,i) => Date.parse(h.time) !== start + i * H)) return null;
  const clock = (i: number) => azoresTime(new Date(start + i * H).toISOString());
  for (let i = 1; i < span.length; i++) {
    const h = span[i]!, from = clock(i), to = clock(i + 1);
    if (from === to) return null; // mudança para a hora de inverno
    if (h.code >= 95) return tr(`Há previsão de trovoada entre as ${from} e as ${to}.`, `Thunderstorms are forecast between ${from} and ${to}.`);
    if (h.rain > 0.1 && span[0]!.rain <= 0.1) return tr(`Prevê-se chuva entre as ${from} e as ${to}.`, `Rain is forecast between ${from} and ${to}.`);
    if (h.gust >= 40 && h.gust >= span[0]!.gust + 15) return tr(`Entre as ${from} e as ${to}, as rajadas podem chegar aos ${Math.round(h.gust)} km/h.`, `Gusts may reach ${Math.round(h.gust)} km/h between ${from} and ${to}.`);
  }
  return null;
}
