/** O que se pode seguir para receber avisos no telemóvel. Sem dependências: é usado no browser e no serviço que envia. */
import { ISLAND_IDS } from "./islands.ts";
import type { TrailStatus, Warning } from "./schemas.ts";

/** "aviso/terceira" são os laranja e vermelhos; "amarelo/terceira" os amarelos; "trilho/PRC01TER" é um trilho que feche. */
export const isTopic = (t: unknown): t is string => {
  if (typeof t !== "string") return false;
  const [kind, id = "", more] = t.split("/");
  return more === undefined && (kind === "trilho" ? /^(?:PR|GR)C?\d\d[A-Z]{3}$/.test(id) : (kind === "aviso" || kind === "amarelo") && (ISLAND_IDS as readonly string[]).includes(id));
};
export type Event = { key: string; topics: string[] };
/** O que está a acontecer agora. A chave não leva horas: o IPMA prolonga um aviso sem que ele passe a ser outro. */
export function happening(warnings: Warning[], trails: TrailStatus[], now: number): Event[] {
  const all = [...warnings.filter((w) => Date.parse(w.end) > now).map((w) => ({ key: `aviso|${w.area}|${w.type}|${w.level}`, topics: w.islands.map((i) => `${w.level === "yellow" ? "amarelo" : "aviso"}/${i}`) })),
    ...trails.filter((t) => t.state === "fechado").map((t) => ({ key: `trilho|${t.code}`, topics: [`trilho/${t.code}`] }))];
  return [...new Map(all.map((e) => [e.key, e])).values()];
}
