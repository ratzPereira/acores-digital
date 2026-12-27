import { season } from "@acores/core/touradas";
import { getText } from "../../lib/http.ts";
import { BASE, parseEvent, parseMonth } from "./parse.ts";

const pause = () => new Promise((r) => setTimeout(r, 2000));
/** Este mês e o seguinte, uma página de cada vez. Só corre com features.touradas ligado (docs/decisoes.md). Fora da época não pede nada. */
export async function collect(now = new Date()) {
  const s = season(now.getTime());
  if (!s.open && s.wait > 31) return [];
  const today = now.toISOString().slice(0, 10), out = [];
  for (const k of [0, 1]) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
    const days = parseMonth(await getText(`${BASE}&ano=${y}&mes=${m}&catid=1`), y, m).filter((x) => x.date >= today);
    for (const day of days) { await pause(); out.push(parseEvent(await getText(`${BASE}&id=${day.id}`), day)); }
    await pause();
  }
  return out;
}
