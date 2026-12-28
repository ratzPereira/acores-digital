import { ISLANDS, type IslandId, type Point } from "@acores/core/islands";
import { tr } from "@acores/core/lang";
import { HAS, type Opening } from "@acores/core/outings";
import type { Beach } from "../scripts/praia";
import type { Trail } from "../scripts/trilho";
import beaches from "./praias.json";
import trails from "./trilhos.json";
import outings from "./passeios.json";

export const categories = {
  praia: tr("Praias", "Beaches"), trilho: tr("Trilhos", "Trails"),
  miradouro: tr("Miradouros", "Viewpoints"), parque: tr("Merendas", "Picnics"),
};
export type Kind = keyof typeof categories;
export const kinds = Object.keys(categories) as Kind[];
export const types = {
  praia: tr("Praia", "Beach"), trilho: tr("Trilho", "Trail"),
  miradouro: tr("Miradouro", "Viewpoint"), parque: tr("Parque de merendas", "Picnic area"),
};
export const beachTypes = { areia: tr("Areia", "Sand"), piscina: tr("Piscina natural", "Natural pool"), zona: tr("Zona balnear", "Bathing area") };
export const grades = { fácil: tr("Fácil", "Easy"), moderado: tr("Moderado", "Moderate"), difícil: tr("Difícil", "Hard") };
export const refinements: Record<Kind, Record<string, string>> = {
  praia: beachTypes,
  trilho: { ...grades, circular: tr("Circular", "Loop"), linear: tr("Linear", "Linear"), curto: tr("Até 2 horas", "Up to 2 hours") },
  miradouro: { alto: tr("500 m ou mais", "500 m or higher"), baixo: tr("Abaixo de 500 m", "Below 500 m") },
  parque: HAS,
};
type Spot = Point & { id: string; nome: string };
type Entry = { kind: "praia"; item: Beach } | { kind: "trilho"; item: Trail } |
  { kind: "miradouro"; item: Spot & { alt: number } } | { kind: "parque"; item: Spot & { tem: string[]; horas?: Opening } };
export type Place = Entry & { island: IslandId; islandName: string; key: string; index: string; tags: string[] };

const clean = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function tags(e: Entry) {
  switch (e.kind) {
    case "praia": return [e.item.tipo];
    case "miradouro": return [e.item.alt >= 500 ? "alto" : "baixo"];
    case "trilho": return [e.item.forma, e.item.grau ?? "", ...(e.item.minutos && e.item.minutos <= 120 ? ["curto"] : [])];
    case "parque": return e.item.tem;
  }
}

// Uma seleção para a primeira visita. Os restantes resultados seguem por nome.
const first = ["faial/praia/porto-pim", "terceira/miradouro/serra-do-cume", "flores/trilho/prc04flo",
  "sao-miguel/parque/pinhal-da-paz", "pico/praia/criacao-velha", "faial/trilho/prc04fai"];
const rank = (p: Place) => first.includes(p.key) ? first.indexOf(p.key) : first.length;
export const byName = (a: Place, b: Place) => a.item.nome.localeCompare(b.item.nome, "pt", { sensitivity: "base" });
export const catalog: Place[] = ISLANDS.flatMap(({ id, name }) => {
  const entries: Entry[] = [
    ...(beaches[id] as Beach[]).map(item => ({ kind: "praia" as const, item })),
    ...(trails[id] as Trail[]).map(item => ({ kind: "trilho" as const, item })),
    ...outings[id].miradouros.map(item => ({ kind: "miradouro" as const, item })),
    ...outings[id].parques.map(item => ({ kind: "parque" as const, item: item as EntryPark })),
  ];
  return entries.map((e): Place => {
    const keys = tags(e);
    const index = clean([name, e.item.nome, types[e.kind], categories[e.kind], ...keys, ...keys.map(k => refinements[e.kind][k]),
      e.kind === "praia" ? e.item.concelho : "", "codigo" in e.item ? e.item.codigo : ""].join(" "));
    return { ...e, key: `${id}/${e.kind}/${e.item.id}`, island: id, islandName: name, index, tags: keys };
  });
}).sort((a,b) => rank(a) - rank(b) || byName(a,b));
type EntryPark = Extract<Entry, { kind: "parque" }>["item"];

/** No mesmo grupo só se escolhe um valor. Entre grupos, os critérios acumulam. */
export const facets: Record<Kind, [string, string[]][]> = {
  praia: [[tr("Tipo de praia", "Beach type"), Object.keys(beachTypes)]],
  miradouro: [[tr("Altitude", "Elevation"), ["alto", "baixo"]]],
  trilho: [
    [tr("Duração", "Duration"), ["curto"]],
    [tr("Dificuldade", "Difficulty"), Object.keys(grades)],
    [tr("Percurso", "Route"), ["circular", "linear"]],
  ],
  parque: [[tr("Equipamentos", "Facilities"), Object.keys(HAS)]],
};
export function toggleOption(kind: Kind, options: string[], key: string): string[] {
  const group = facets[kind].find(([,keys]) => keys.includes(key));
  if (!group) return options;
  if (options.includes(key)) return options.filter(v => v !== key);
  return [...options.filter(v => kind === "parque" || !group[1].includes(v)), key];
}

/** Distância em linha reta. Para os trilhos, a coordenada é a do início. */
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export type Filter = {
  query?: string; island?: string; kind?: string; options?: string[]; saved?: Set<string>;
  origin?: Point | null; radius?: number; alphabetical?: boolean;
};
export function findPlaces(f: Filter) {
  const tokens = clean(f.query ?? "").split(" ").filter(Boolean);
  // As fichas tanto podem dizer "Porto Pim" como "Praia de Porto Pim".
  const terms = tokens.filter(w => !["de", "da", "das", "do", "dos"].includes(w));
  const words = terms.length ? terms : tokens;
  return catalog.filter(p => (!f.island || p.island === f.island) && (!f.kind || p.kind === f.kind)
    && (!f.options || f.options.every(v => p.tags.includes(v))) && (!f.saved || f.saved.has(p.key))
    && words.every(w => p.index.includes(w)))
    .map(p => ({ p, km: f.origin ? distance(f.origin, p.item) : null }))
    .filter(r => r.km == null || !f.radius || r.km <= f.radius)
    .sort((a,b) => (a.km ?? 0) - (b.km ?? 0) || (f.alphabetical ? byName(a.p,b.p) : 0));
}
