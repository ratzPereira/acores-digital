/** Regras do que se mostra. Sem dependências: é usado no browser. */
import type { IslandId } from "./islands.ts";
import type { Hours, Now, Sea, Warning } from "./schemas.ts";

type File<T> = { fetchedAt: string; staleAfter: string; data: T };

export type WarningView =
  | { kind: "ilegivel" }
  | { kind: "nenhum" | "ativos"; stale: boolean; fetchedAt: string; active: Warning[] };

const RANK = { yellow: 1, orange: 2, red: 3 } as const;

/** "Não conseguimos ler" e "sem avisos" são estados diferentes. Sempre. `at` é a hora a mostrar; a idade dos dados conta-se sempre de agora. */
export function warningsFor(file: File<Warning[]> | null, island: IslandId, now: number, at = now): WarningView {
  if (!file || !Array.isArray(file.data)) return { kind: "ilegivel" };
  const active = file.data
    .filter((w) => w.islands.includes(island) && Date.parse(w.start) <= at && at < Date.parse(w.end))
    .sort((a, b) => RANK[b.level] - RANK[a.level]);
  return { kind: active.length ? "ativos" : "nenhum", stale: now > Date.parse(file.staleAfter), fetchedAt: file.fetchedAt, active };
}

/** Pelos valores medidos, porque o código do modelo por vezes diz "limpo" com o céu coberto. */
export function skyText(n: Pick<Now, "rain" | "cloud" | "code">): string {
  if (n.code >= 95) return "trovoada";
  if (n.rain > 0.1) return [65, 67, 82].includes(n.code) ? "chuva forte" : [63, 81].includes(n.code) ? "chuva" : "chuva fraca";
  if (n.code === 45 || n.code === 48) return "nevoeiro";
  return n.cloud < 20 ? "céu limpo" : n.cloud < 60 ? "pouco nublado" : n.cloud < 90 ? "muito nublado" : "céu coberto";
}

export type Light = "dia" | "crepusculo" | "noite";
export function lightAt(n: Pick<Now, "sunrise" | "sunset">, now: number): Light {
  const rise = Date.parse(n.sunrise), set = Date.parse(n.sunset), h = 3_600_000;
  if (Math.abs(now - rise) < h * 0.75 || Math.abs(now - set) < h) return "crepusculo";
  return now > rise && now < set ? "dia" : "noite";
}

const HOUR = 3_600_000;
/** A hora prevista que contém o instante, ou null se a previsão não chega lá. */
export function hourAt(data: Hours[], island: IslandId, t: number) {
  return data.find((x) => x.island === island)?.hours.find((h) => t >= Date.parse(h.time) && t < Date.parse(h.time) + HOUR) ?? null;
}
/** O nascer e o pôr do sol do dia em que o instante calha. */
export function sunAt(data: Hours[], island: IslandId, t: number) {
  const noon = (s: Hours["sun"][number]) => Math.abs((Date.parse(s.sunrise) + Date.parse(s.sunset)) / 2 - t);
  return data.find((x) => x.island === island)?.sun.reduce((a, b) => (noon(b) < noon(a) ? b : a)) ?? null;
}
const WINDS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
/** De onde sopra. */
export const windName = (deg: number) => WINDS[Math.round(deg / 45) % 8]!;
/** Escala da Organização Mundial da Saúde. */
export const uvName = (uv: number) => { const n = Math.round(uv); return n < 3 ? "baixo" : n < 6 ? "moderado" : n < 8 ? "alto" : n < 11 ? "muito alto" : "extremo"; };

/** As duas costas à hora atual. */
export function seaNow(data: Sea[], island: IslandId, now: number) {
  return data.filter((x) => x.island === island).flatMap((s) => {
    const h = s.hourly.find((x) => now >= Date.parse(x.time) && now < Date.parse(x.time) + 3_600_000);
    return h ? [{ coast: s.coast, height: h.waveHeight, seaTemp: h.seaTemp }] : [];
  });
}

/** A costa com mais ondulação à hora atual. */
export function worstSea(data: Sea[], island: IslandId, now: number): { height: number; fromDeg: number | null } | null {
  let worst: { height: number; fromDeg: number | null } | null = null;
  for (const s of data.filter((x) => x.island === island)) {
    const h = s.hourly.find((x) => now >= Date.parse(x.time) && now < Date.parse(x.time) + 3_600_000);
    if (h?.waveHeight != null && (!worst || h.waveHeight > worst.height)) worst = { height: h.waveHeight, fromDeg: h.waveDir };
  }
  return worst;
}
