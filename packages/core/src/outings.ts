/** Miradouros, parques de merendas e o que há na natureza. Sem dependências: é usado no browser. */
import { AIRPORT, type IslandId } from "./islands.ts";
import { tr } from "./lang.ts";
import type { Airport } from "./schemas.ts";

type File<T> = { fetchedAt: string; staleAfter: string; data: T };
const HOUR = 3_600_000;
/** Ao fim de duas horas a medição já não diz como está a serra (docs/confirmacoes.md, 2026-12-27). */
const VALID = 2 * HOUR;
/** Nuvem que tapa o céu quase todo ou todo. */
const THICK = new Set(["BKN", "OVC", "VV"]);

/** A última medição do aeroporto da ilha, se ainda servir. */
export function airportNow(file: File<Airport[]> | null, island: IslandId, now: number): Airport | null {
  const a = file?.data?.find((x) => x.station === AIRPORT[island]);
  const age = a ? now - Date.parse(a.time) : Infinity;
  return a && age < VALID && age > -HOUR ? a : null;
}
export type View = "destapado" | "nuvens" | "tapado" | "nevoeiro";
/** O miradouro comparado com a altura das nuvens medida no aeroporto. É uma estimativa: a serra pode ter mais nuvens. */
export function viewFrom(altitude: number, a: Airport): View {
  const thick = Math.min(Infinity, ...a.layers.filter((l) => THICK.has(l.cover)).map((l) => l.baseM)), any = Math.min(Infinity, ...a.layers.map((l) => l.baseM));
  if (thick <= altitude) return "tapado";
  if (a.visibilityM !== null && a.visibilityM < 5000) return "nevoeiro";
  return any <= altitude + 60 ? "nuvens" : "destapado";
}
export const VIEW: Record<View, string> = { destapado: tr("Deve estar destapado", "Probably clear"), nuvens: tr("Pode ter nuvens", "May have some cloud"), tapado: tr("Deve estar tapado", "Probably in cloud"), nevoeiro: tr("Pouca visibilidade", "Poor visibility") };
/** A altura da camada mais baixa que tapa, ou da primeira nuvem. */
export function cloudHeight(a: Airport): { baseM: number; thick: boolean } | null {
  const low = (l: Airport["layers"]) => (l.length ? Math.min(...l.map((x) => x.baseM)) : null), thick = low(a.layers.filter((l) => THICK.has(l.cover))), any = low(a.layers);
  return thick !== null ? { baseM: thick, thick: true } : any !== null ? { baseM: any, thick: false } : null;
}

/** De, até (mês-dia), dias de semana, fim de semana e feriados. null: encerrado. "?": a fonte não diz. */
export type Season = readonly [from: string, to: string, week: string | null, weekend: string | null];
export type Opening = "sempre" | "militar" | readonly Season[];
export type OpenState = { kind: "sempre" | "militar" | "sem-dados" | "encerrado" } | { kind: "horas"; from: string; to: string };
/** `day` é um dia do calendário, "2027-06-24". */
export function openOn(o: Opening | undefined, day: string, holiday: boolean): OpenState {
  if (!o) return { kind: "sem-dados" };
  if (typeof o === "string") return { kind: o };
  const md = day.slice(5), inside = ([a, b]: Season) => (a <= b ? a <= md && md <= b : md >= a || md <= b);
  const s = o.find(inside);
  if (!s) return { kind: "sem-dados" };
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay(), h = holiday || weekday === 0 || weekday === 6 ? s[3] : s[2];
  if (h === "?") return { kind: "sem-dados" };
  if (h === null) return { kind: "encerrado" };
  const [from, to] = h.split("-") as [string, string];
  return { kind: "horas", from, to };
}
export const HAS: Record<string, string> = { grelhadores: tr("grelhadores", "barbecues"), wc: tr("casa de banho", "toilets"), infantil: tr("parque infantil", "playground"), agua: tr("água", "water"), cobertos: tr("mesas cobertas", "covered tables"), gamos: tr("gamos", "deer") };

export type Wild = { id: string; months: readonly number[]; best?: readonly number[]; islands: "todas" | readonly IslandId[]; name: readonly [pt: string, en: string]; text: readonly [pt: string, en: string] };
const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Cada época tem a fonte em docs/confirmacoes.md. */
export const NATURE: readonly Wild[] = [
  { id: "cagarros-juvenis", months: [10, 11], islands: "todas", name: ["Cagarros a sair do ninho", "Young shearwaters leaving the nest"], text: ["De outubro a meados de novembro, os cagarros novos voam para o mar pela primeira vez e as luzes desorientam-nos. Abranda junto à costa à noite.", "From October to mid November, young shearwaters fly out to sea for the first time and get confused by lights. Drive slowly near the coast at night."] },
  { id: "aves-migratorias", months: [10], islands: "todas", name: ["Aves vindas da América", "Birds blown in from America"], text: ["Na primeira metade de outubro, os ventos de oeste trazem aves raras.", "In the first half of October, westerly winds bring rare birds."] },
  { id: "camelias", months: [2, 3], best: [3], islands: ["sao-miguel"], name: ["Camélias em flor", "Camellias in bloom"], text: ["Nas Furnas, enchem os jardins no fim de fevereiro e em março.", "In Furnas they fill the gardens in late February and March."] },
  { id: "chegada-aves", months: [2, 3, 4], islands: "todas", name: ["Chegam os cagarros e os garajaus", "Shearwaters and terns arrive"], text: ["Voltam do mar para fazer ninho na costa.", "They come back from the sea to nest on the coast."] },
  { id: "baleias", months: [3, 4, 5], best: [4, 5], islands: "todas", name: ["Baleias-azuis e baleias-comuns", "Blue whales and fin whales"], text: ["Passam ao largo na primavera, a caminho do norte.", "They pass by in spring on their way north."] },
  { id: "ninhos", months: [4, 5, 6], islands: "todas", name: ["Aves marinhas no ninho", "Seabirds nesting"], text: ["Não te aproximes das colónias nem dos ilhéus: assustam-se e largam o ninho.", "Keep away from colonies and islets: they take fright and leave the nest."] },
  { id: "hortensias", months: [6, 7, 8], best: [7], islands: "todas", name: ["Hortênsias em flor", "Hydrangeas in bloom"], text: ["Pintam as bermas e as sebes. O auge costuma ser em julho.", "They colour the roadsides and hedges. The peak is usually in July."] },
  { id: "cachalotes", months: all, islands: "todas", name: ["Cachalotes e golfinhos", "Sperm whales and dolphins"], text: ["Vivem cá todo o ano. No inverno há menos saídas de barco.", "They live here all year. In winter there are fewer boat trips."] },
  { id: "priolo", months: all, islands: ["sao-miguel"], name: ["Priolo", "Azores bullfinch"], text: ["Só existe na floresta do leste de São Miguel, e em mais lado nenhum do mundo.", "It lives only in the forest of eastern São Miguel, and nowhere else in the world."] },
];
export const natureIn = (month: number, island?: IslandId) => NATURE.filter((n) => n.months.includes(month) && (!island || n.islands === "todas" || n.islands.includes(island)));
