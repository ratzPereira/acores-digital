/** Regras dos trilhos. Sem dependências: é usado no browser. */
import { tr } from "./lang.ts";
import type { Hours, TrailStatus } from "./schemas.ts";

type File<T> = { fetchedAt: string; staleAfter: string; data: T };
/** "livre" quer dizer que não está na lista oficial de fechados. Nunca é o mesmo que "ilegivel". */
export type TrailState = { kind: "ilegivel" } | { kind: "livre" | "fechado" | "parcial" | "manutencao"; note: string | null; stale: boolean; fetchedAt: string };
export function trailState(file: File<TrailStatus[]> | null, code: string, now: number): TrailState {
  if (!file || !Array.isArray(file.data)) return { kind: "ilegivel" };
  const found = file.data.filter((t) => t.code === code), hit = found.find((t) => t.state === "fechado") ?? found[0];
  return { kind: hit?.state ?? "livre", note: hit?.note ?? null, stale: now > Date.parse(file.staleAfter), fetchedAt: file.fetchedAt };
}

/** "3 h", "2 h 30 min" ou "45 min". */
export const lasts = (min: number) => [min >= 60 && `${Math.floor(min / 60)}\u00a0h`, min % 60 && `${min % 60}\u00a0min`].filter(Boolean).join(" ");

/** Dá para acabar com luz? `sun` são os dias da previsão. null se não os há. */
export function daylightFor(sun: Hours["sun"] | null, start: number, minutes: number): { kind: "noite"; sunrise: string | null } | { kind: "dia" | "acaba-de-noite"; end: number; sunset: string } | null {
  if (!sun?.length) return null;
  const today = sun.find((s) => start >= Date.parse(s.sunrise) && start < Date.parse(s.sunset));
  if (!today) return { kind: "noite", sunrise: sun.find((s) => Date.parse(s.sunrise) > start)?.sunrise ?? null };
  const end = start + minutes * 60_000;
  return { kind: end <= Date.parse(today.sunset) ? "dia" : "acaba-de-noite", end, sunset: today.sunset };
}

/** O tempo durante a caminhada, ou null se a previsão não a cobre toda. */
export function walkWeather(hours: Hours["hours"] | null, start: number, minutes: number) {
  const end = start + minutes * 60_000, list = hours?.filter((h) => Date.parse(h.time) + 3_600_000 > start && Date.parse(h.time) < end) ?? [];
  if (!list.length || Date.parse(list[0]!.time) > start || Date.parse(list.at(-1)!.time) + 3_600_000 < end) return null;
  const temps = list.map((h) => h.temp);
  return { min: Math.round(Math.min(...temps)), max: Math.round(Math.max(...temps)), gust: Math.round(Math.max(...list.map((h) => h.gust))), rainAt: list.find((h) => h.rain > 0.1)?.time ?? null, storm: list.some((h) => h.code >= 95) };
}

/** Os graus oficiais (trails.visitazores.com, "Ética e Segurança"), resumidos. */
export const EFFORT = { 1: tr("É quase plano.", "It is almost flat."), 2: tr("Tem subidas e descidas pouco acentuadas.", "It has gentle ups and downs."), 3: tr("Tem subidas e descidas íngremes: pede boa forma física.", "It has steep ups and downs: you need to be fit.") } as const;
export const RISK = { 1: tr("Não tem grandes riscos, com as devidas cautelas.", "No major risks, if you take care."), 2: tr("Tem alguns riscos: não é para crianças, pessoas de idade ou com limitações físicas.", "It has some risks: not for children, older people or anyone with limited mobility."), 3: tr("É perigoso: só para quem tem prática de montanha.", "It is dangerous: only for people with mountain experience.") } as const;
