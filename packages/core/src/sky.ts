/** O céu da noite: a lua, calculada, e as chuvas de estrelas. Sem dependências: é usado no browser. */
import { tr } from "./lang.ts";

const rad = Math.PI / 180, norm = (d: number) => ((d % 360) + 360) % 360;
/** Ângulo entre a lua e o sol visto da Terra: 0 na lua nova, 180 na cheia. Termos principais de Meeus, erro abaixo de meio grau. */
export function moonAngle(t: number): number {
  const d = t / 86_400_000 - 10957.5; // dias desde 2000-01-01 12:00
  const D = (297.8502 + 12.19074912 * d) * rad, M = (357.5291 + 0.98560028 * d) * rad, m = (134.9634 + 13.06499295 * d) * rad, F = (93.2721 + 13.22935024 * d) * rad;
  return norm(D / rad + 6.289 * Math.sin(m) + 1.274 * Math.sin(2 * D - m) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * m) - 0.186 * Math.sin(M) - 0.114 * Math.sin(2 * F) - 1.915 * Math.sin(M) - 0.02 * Math.sin(2 * M));
}
export type Moon = { angle: number; lit: number; name: string };
export function moonAt(t: number): Moon {
  const angle = moonAngle(t), lit = (1 - Math.cos(angle * rad)) / 2, near = (a: number) => Math.abs(((angle - a + 540) % 360) - 180) < 7;
  const name = near(0) ? tr("Lua nova", "New moon") : near(90) ? tr("Quarto crescente", "First quarter") : near(180) ? tr("Lua cheia", "Full moon") : near(270) ? tr("Quarto minguante", "Last quarter")
    : angle < 180 ? tr("Lua a crescer", "Waxing moon") : tr("Lua a minguar", "Waning moon");
  return { angle, lit, name };
}

/** Só as que se veem bem a olho nu dos Açores. Datas do calendário da International Meteor Organization para 2027, tabela 5. Rever no fim do ano. */
export const SHOWERS = [
  { name: tr("Quadrântidas", "Quadrantids"), peak: "2027-01-04", perHour: 80 }, { name: tr("Líridas", "Lyrids"), peak: "2027-04-23", perHour: 18 }, { name: tr("Eta-Aquáridas", "Eta Aquariids"), peak: "2027-05-06", perHour: 50 },
  { name: tr("Perseidas", "Perseids"), peak: "2027-08-13", perHour: 110 }, { name: tr("Oriónidas", "Orionids"), peak: "2027-10-22", perHour: 20 }, { name: tr("Leónidas", "Leonids"), peak: "2027-11-18", perHour: 15 }, { name: tr("Gemínidas", "Geminids"), peak: "2027-12-14", perHour: 150 },
] as const;
export const nextShower = (today: string) => SHOWERS.find((s) => s.peak >= today) ?? null;

export type NightSky = "limpo" | "abertas" | "tapado";
/** As nuvens previstas entre hora e meia e cinco horas e meia depois do pôr do sol. null: a previsão não chega lá. */
export function nightClouds(hours: readonly { time: string; cloud: number; rain: number }[], sunset: string): NightSky | null {
  const from = Date.parse(sunset) + 1.5 * 3_600_000, list = hours.filter((h) => { const t = Date.parse(h.time); return t >= from - 1_800_000 && t < from + 4 * 3_600_000; });
  if (list.length < 3) return null;
  const mean = list.reduce((s, h) => s + h.cloud, 0) / list.length;
  return mean < 30 ? "limpo" : mean < 75 ? "abertas" : "tapado";
}
