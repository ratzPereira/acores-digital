/** "Onde se está bem agora?" Regras simples e à vista. Nunca dizem que é seguro nadar. Sem dependências: é usado no browser. */
import type { Now } from "./schemas.ts";
import { reachName, windSide, type Light, type WarningView } from "./view.ts";

export type Mood = "sem-dados" | "abrigo" | "noite" | "chuva" | "bem";
type Air = Pick<Now, "rain" | "wind" | "gust" | "code" | "windDirDeg">;
/** Com que se conta para sair de casa. "abrigo": aviso laranja ou vermelho, trovoada, ou vento a partir do limite dos avisos do IPMA. */
export function moodOf(w: Air | null, light: Light, view: WarningView): { mood: Mood; why: "aviso" | "trovoada" | "vento" | null } {
  if (view.kind === "ativos" && view.active.some((a) => a.level !== "yellow")) return { mood: "abrigo", why: "aviso" };
  if (!w) return { mood: "sem-dados", why: null };
  if (w.code >= 95) return { mood: "abrigo", why: "trovoada" };
  if (w.wind > 55 || w.gust >= 70) return { mood: "abrigo", why: "vento" };
  if (light === "noite") return { mood: "noite", why: null };
  return { mood: w.rain > 0.1 ? "chuva" : "bem", why: null };
}
export const seaWarning = (view: WarningView) => view.kind === "ativos" && view.active.some((a) => /mar[ií]tima|ondas|mar\b/i.test(a.type));

/** A primeira aberta com pelo menos duas horas seguidas. As posições são horas a partir de agora; `to` é a hora em que acaba. */
export function nextOpening(moods: Mood[], from = 1): { from: number; to: number } | null {
  for (let i = from; i < moods.length; i++) {
    let j = i;
    while (moods[j] === "bem") j++;
    if (j - i >= 2) return { from: i, to: j };
    i = j;
  }
  return null;
}

type Shore = { reach: number | null; vira: number };
/** As praias com menos ondas, as abrigadas do vento primeiro. Com ondas pela cintura ou mais, ou vento forte do mar, não entram. */
export function calmest<T extends Shore>(list: T[], air: Air, most = 2): T[] {
  const rank = { terra: 0, lado: 1, mar: 2 };
  return list.filter((b) => b.reach !== null && b.reach < 1 && !(air.wind >= 36 && windSide(b.vira, air.windDirDeg) === "mar"))
    .sort((a, b) => reachName(a.reach!).level - reachName(b.reach!).level || rank[windSide(a.vira, air.windDirDeg)] - rank[windSide(b.vira, air.windDirDeg)] || a.reach! - b.reach!)
    .slice(0, most);
}
/** A costa com o mar mais calmo, quando a diferença se nota: meio metro em média. */
export function calmSide(list: Shore[]): "norte" | "sul" | null {
  const mean = (sign: number) => { const r = list.filter((b) => b.reach !== null && Math.cos((b.vira * Math.PI) / 180) * sign > 0.35).map((b) => b.reach!); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null; };
  const north = mean(1), south = mean(-1);
  return north === null || south === null || Math.abs(north - south) < 0.5 ? null : north < south ? "norte" : "sul";
}
