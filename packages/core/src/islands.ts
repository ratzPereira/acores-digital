export const ISLAND_IDS = [
  "santa-maria", "sao-miguel", "terceira", "graciosa", "sao-jorge", "pico", "faial", "flores", "corvo",
] as const;
export type IslandId = (typeof ISLAND_IDS)[number];

export const WARNING_AREAS = ["AOR", "ACE", "AOC"] as const;
export type WarningArea = (typeof WARNING_AREAS)[number];

export type Point = { lat: number; lon: number };
export type Island = Point & {
  id: IslandId;
  name: string;
  group: "Oriental" | "Central" | "Ocidental";
  globalIdLocal: number;
  warningArea: WarningArea;
  /** O IPMA dá um ponto por ilha: a interface mostra sempre este local. */
  ipmaPlace: string;
  /** No mar, a 2 a 4 km da costa. Verificados a 2026-12-25 (docs/confirmacoes.md). */
  sea: { norte: Point; sul: Point };
};

/** Ids, coordenadas e áreas: distrits-islands.json do IPMA. */
export const ISLANDS: readonly Island[] = [
  { id: "santa-maria", name: "Santa Maria", group: "Oriental", globalIdLocal: 3410100, warningArea: "AOR", lat: 36.9563, lon: -25.1409, ipmaPlace: "Vila do Porto",
    sea: { norte: { lat: 37.045, lon: -25.1 }, sul: { lat: 36.912, lon: -25.1 } } },
  { id: "sao-miguel", name: "São Miguel", group: "Oriental", globalIdLocal: 3420300, warningArea: "AOR", lat: 37.7415, lon: -25.6677, ipmaPlace: "Ponta Delgada",
    sea: { norte: { lat: 37.855, lon: -25.6 }, sul: { lat: 37.712, lon: -25.6 } } },
  { id: "terceira", name: "Terceira", group: "Central", globalIdLocal: 3430100, warningArea: "ACE", lat: 38.67, lon: -27.22, ipmaPlace: "Angra do Heroísmo",
    sea: { norte: { lat: 38.83, lon: -27.22 }, sul: { lat: 38.615, lon: -27.22 } } },
  { id: "graciosa", name: "Graciosa", group: "Central", globalIdLocal: 3440100, warningArea: "ACE", lat: 39.08, lon: -28, ipmaPlace: "Santa Cruz da Graciosa",
    sea: { norte: { lat: 39.125, lon: -28.03 }, sul: { lat: 38.98, lon: -27.98 } } },
  { id: "sao-jorge", name: "São Jorge", group: "Central", globalIdLocal: 3450200, warningArea: "ACE", lat: 38.6842, lon: -28.2133, ipmaPlace: "Velas",
    sea: { norte: { lat: 38.72, lon: -28.1 }, sul: { lat: 38.605, lon: -28.1 } } },
  { id: "pico", name: "Pico", group: "Central", globalIdLocal: 3460200, warningArea: "ACE", lat: 38.5325, lon: -28.5237, ipmaPlace: "Madalena",
    sea: { norte: { lat: 38.585, lon: -28.45 }, sul: { lat: 38.36, lon: -28.25 } } },
  { id: "faial", name: "Faial", group: "Central", globalIdLocal: 3470100, warningArea: "ACE", lat: 38.5363, lon: -28.6315, ipmaPlace: "Horta",
    sea: { norte: { lat: 38.67, lon: -28.7 }, sul: { lat: 38.49, lon: -28.7 } } },
  { id: "flores", name: "Flores", group: "Ocidental", globalIdLocal: 3480200, warningArea: "AOC", lat: 39.45, lon: -31.13, ipmaPlace: "Santa Cruz das Flores",
    sea: { norte: { lat: 39.555, lon: -31.2 }, sul: { lat: 39.345, lon: -31.19 } } },
  { id: "corvo", name: "Corvo", group: "Ocidental", globalIdLocal: 3490100, warningArea: "AOC", lat: 39.67, lon: -31.12, ipmaPlace: "Vila do Corvo",
    sea: { norte: { lat: 39.755, lon: -31.11 }, sul: { lat: 39.64, lon: -31.11 } } },
];

export const islandsInArea = (area: WarningArea): IslandId[] =>
  ISLANDS.filter((i) => i.warningArea === area).map((i) => i.id);

/** O aeroporto de cada ilha, com o código internacional. */
export const AIRPORT: Record<IslandId, string> = {
  "santa-maria": "LPAZ", "sao-miguel": "LPPD", terceira: "LPLA", graciosa: "LPGR", "sao-jorge": "LPSJ", pico: "LPPI", faial: "LPHR", flores: "LPFL", corvo: "LPCR",
};
