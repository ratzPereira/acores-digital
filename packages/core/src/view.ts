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
  // passadas doze horas, uma lista sem nada não prova que não haja avisos novos; um que ainda esteja dentro do prazo continua a contar
  const expired = now - Date.parse(file.fetchedAt) > 12 * 3_600_000;
  const active = file.data
    .filter((w) => w.islands.includes(island) && Date.parse(w.start) <= at && at < Date.parse(w.end))
    .sort((a, b) => RANK[b.level] - RANK[a.level]);
  if (expired && !active.length) return { kind: "ilegivel" };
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
    return h ? [{ coast: s.coast, height: h.waveHeight, seaTemp: h.seaTemp, waveDir: h.waveDir }] : [];
  });
}

/**
 * Parte da energia da ondulação que chega a uma praia, de 0 a 1.
 * `open` traz um algarismo por cada 10 graus, de 0 (terra em frente) a 9 (mar aberto).
 * A ondulação nunca vem de uma só direção: espalha-se à volta da principal, com peso cos⁶.
 */
export function exposure(open: string, fromDeg: number): number {
  let sum = 0, all = 0;
  for (let i = 0; i < open.length; i++) {
    const w = Math.max(0, Math.cos(((i * 10 - fromDeg) * Math.PI) / 180)) ** 6;
    all += w;
    sum += (w * Number(open[i])) / 9;
  }
  return all ? sum / all : 0;
}
/** De que lado a ondulação entra na praia: a direção aberta que traz mais energia. null se a terra tapa tudo. */
export function arrival(open: string, fromDeg: number): number | null {
  let best = 0, at: number | null = null;
  for (let i = 0; i < open.length; i++) {
    const e = Math.max(0, Math.cos(((i * 10 - fromDeg) * Math.PI) / 180)) ** 6 * Number(open[i]);
    if (e > best) { best = e; at = i * 10; }
  }
  return at;
}
const WAVES = ["Quase sem ondas", "Ondas pequenas", "Ondas médias", "Ondas grandes"] as const;
/** Em palavras de todos os dias, a altura que chega. Nunca é um conselho para nadar. */
export function reachName(m: number): { level: 0 | 1 | 2 | 3; short: (typeof WAVES)[number]; long: string } {
  const level = m < 0.4 ? 0 : m < 1 ? 1 : m < 2 ? 2 : 3;
  return { level, short: WAVES[level], long: level ? `${WAVES[level]}, ${bodyName(m)}.` : `${WAVES[0]}.` };
}
/** A mesma altura, comparada com uma pessoa de 1,70 m. */
export const bodyName = (m: number) =>
  m < 0.6 ? "pelo joelho" : m < 1.15 ? "pela cintura" : m < 1.5 ? "pelo peito" : m < 1.9 ? "da altura de uma pessoa" : m < 3.4 ? "mais altas do que uma pessoa" : "com mais do dobro da altura de uma pessoa";
/** Classes de vento do IPMA. */
export const windForce = (kmh: number) => (kmh < 15 ? "fraco" : kmh < 36 ? "moderado" : kmh <= 55 ? "forte" : "muito forte");
/** De onde vem o vento, para quem está na praia virado para o mar. */
export function windSide(faces: number, fromDeg: number): "mar" | "terra" | "lado" {
  const d = Math.abs(((fromDeg - faces + 540) % 360) - 180);
  return d < 60 ? "mar" : d > 120 ? "terra" : "lado";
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
