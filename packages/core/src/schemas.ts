import { z } from "zod";
import { AIRPORT, ISLAND_IDS, WARNING_AREAS, islandsInArea } from "./islands.ts";

const island = z.enum(ISLAND_IDS);
/** Só UTC com "Z": uma hora sem fuso é rejeitada. */
const utc = z.iso.datetime();
const num = z.number().nullable();
const text = z.string().trim().min(1);
const httpsUrl = z.url({ protocol: /^https$/ });
const degrees = z.number().min(0).max(360);
const percent = z.number().min(0).max(100);

const bilingual = z.tuple([text, text]);
export const DiscoveryBook = z.strictObject({
  reviewed: z.iso.date(),
  stories: z.array(z.strictObject({
    key: text,
    months: z.array(z.int().min(1).max(12)),
    topics: z.array(text),
    title: bilingual,
    body: bilingual,
    alt: bilingual,
    sources: z.array(z.tuple([text, httpsUrl])).min(1),
  })).refine(rows => new Set(rows.map(r => r.key)).size === rows.length, "Local repetido"),
});

export const DailyForecast = z.strictObject({
  island, date: z.iso.date(), tMin: num, tMax: num, rainProb: percent.nullable(),
  windDir: z.string().nullable(), windClass: num, weatherType: num,
});

// Opcionais para que uma cópia guardada antes da atualização continue legível.
const comfort = {
  feelsLike: num.optional(), humidity: percent.nullable().optional(),
  visibilityM: z.number().nonnegative().nullable().optional(),
};
export const Now = z.strictObject({
  ...comfort, time: utc.optional(),
  island, temp: z.number(), rain: z.number().min(0), cloud: percent, wind: z.number().min(0),
  gust: z.number().min(0), windDirDeg: degrees, code: z.number().int(), isDay: z.boolean(),
  sunrise: utc, sunset: utc,
});

/** As próximas horas em cada ilha, e o nascer e o pôr do sol dos dias que elas apanham. */
export const Hours = z.strictObject({
  island, sun: z.array(z.strictObject({ sunrise: utc, sunset: utc })).min(1),
  hours: z.array(z.strictObject({
    ...comfort,
    time: utc, temp: z.number(), rain: z.number().min(0), cloud: percent, wind: z.number().min(0), gust: z.number().min(0),
    windDirDeg: degrees, code: z.number().int(), uv: z.number().min(0).nullable(),
  })).min(1),
});

export const Warning = z
  .strictObject({
    area: z.enum(WARNING_AREAS), islands: z.array(island).min(1), type: text,
    level: z.enum(["yellow", "orange", "red"]), text: z.string(), start: utc, end: utc,
  })
  .refine((w) => Date.parse(w.end) > Date.parse(w.start), "o aviso acaba antes de começar")
  .refine(
    (w) => [...w.islands].sort().join() === islandsInArea(w.area).sort().join(),
    "o aviso tem de cobrir todas as ilhas do grupo",
  );

export const Sea = z.strictObject({
  island, coast: z.enum(["norte", "sul"]),
  hourly: z.array(z.strictObject({
    time: utc, waveHeight: z.number().nonnegative().nullable(), waveDir: degrees.nullable(), wavePeriod: z.number().nonnegative().nullable(), seaTemp: num, level: num,
  })),
});

export const Tide = z.strictObject({
  island, kind: z.enum(["preia-mar", "baixa-mar"]), time: utc, heightM: z.number(),
});

export const Quake = z.strictObject({
  time: utc, lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  depthKm: num, magnitude: z.number().min(0).nullable(), region: z.string(),
  nearest: island.nullable(), distanceKm: num, felt: z.string().nullable(),
});

/** Um sismo sentido, tal como o CIVISA o comunicou. O que não se conseguiu ler do texto fica a null. */
export const Felt = z.strictObject({
  id: z.number().int().positive(), time: utc, islands: z.array(island), magnitude: z.number().min(0).max(10).nullable(),
  epicentre: text.nullable(), intensity: z.string().regex(/^[IVX]+(\/[IVX]+)?$/).nullable(), text,
});

export const NewsItem = z.strictObject({
  id: text, title: text, url: httpsUrl, outlet: text, firstSeenAt: utc, islands: z.array(island),
});

export const FuelPrice = z.strictObject({
  product: text, unit: z.enum(["litro", "quilo"]), priceEur: z.number().positive(), validFrom: z.iso.date().regex(/-01$/), actUrl: httpsUrl,
  /** Onde foi lido, quando não foi diretamente no Jornal Oficial. */
  via: httpsUrl.optional(),
});

/** Um número fixo dos Açores, já confirmado em duas fontes ou numa oficial. */
export const Contact = z.strictObject({
  tipo: z.enum(["saude", "bombeiros", "policia", "farmacia"]), nome: text, telefone: z.string().regex(/^29[256]\d{6}$/),
});

/** Só os trilhos com aviso. Um que não está aqui "não está na lista de fechados"; nunca dizemos que está aberto. */
export const TrailStatus = z.strictObject({
  code: z.string().regex(/^(?:PR|GR)C?\d\d[A-Z]{3}$/), state: z.enum(["fechado", "parcial", "manutencao"]), note: z.string().nullable(),
});

/** Uma tourada à corda licenciada. O que a câmara não escreveu de forma reconhecível fica a null. */
export const Bullfight = z.strictObject({
  date: z.iso.date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(), kind: text, parish: text.nullable(), place: text.nullable(), url: httpsUrl,
});

/** O que se mede no aeroporto. As alturas das nuvens são acima do mar, em metros; sem camadas, não há nuvens baixas. */
export const Airport = z.strictObject({
  island, station: z.enum(Object.values(AIRPORT)), time: utc, visibilityM: z.number().min(0).nullable(),
  layers: z.array(z.strictObject({ cover: z.enum(["FEW", "SCT", "BKN", "OVC", "VV"]), baseM: z.number().min(0) })),
}).refine((a) => AIRPORT[a.island] === a.station, "o aeroporto não é desta ilha");

export const Shortcut = z.strictObject({
  id: text, islands: z.array(island).min(1), label: text, url: httpsUrl, kind: text, note: z.string().optional(),
});

export const JobStatus = z.strictObject({
  lastSuccessAt: utc.nullable(),
  lastError: z.strictObject({ at: utc, message: text }).nullable(),
  consecutiveFailures: z.number().int().min(0),
});
export const Status = z.strictObject({ updatedAt: utc, jobs: z.record(z.string(), JobStatus) });

export const envelope = <T extends z.ZodType>(data: T) =>
  z
    .strictObject({
      source: text, sourceName: text, sourceUrl: httpsUrl, attribution: text,
      fetchedAt: utc, staleAfter: utc, data,
    })
    .refine((e) => Date.parse(e.staleAfter) > Date.parse(e.fetchedAt), "staleAfter tem de ser depois de fetchedAt");

/** Um esquema por ficheiro publicado em dados.<domínio>. */
export const FILES = {
  "now.json": envelope(z.array(Now)),
  "hours.json": envelope(z.array(Hours)),
  "forecast.json": envelope(z.array(DailyForecast)),
  "warnings.json": envelope(z.array(Warning)),
  "sea.json": envelope(z.array(Sea)),
  "tides.json": envelope(z.array(Tide)),
  "quakes.json": envelope(z.array(Quake)),
  "felt.json": envelope(z.array(Felt)),
  "trails.json": envelope(z.array(TrailStatus)),
  "clouds.json": envelope(z.array(Airport)),
  "bullfights.json": envelope(z.array(Bullfight)),
  "news.json": envelope(z.array(NewsItem).max(40)),
  "status.json": Status,
} as const;

export type DailyForecast = z.infer<typeof DailyForecast>;
export type Now = z.infer<typeof Now>;
export type Hours = z.infer<typeof Hours>;
export type Warning = z.infer<typeof Warning>;
export type Sea = z.infer<typeof Sea>;
export type Tide = z.infer<typeof Tide>;
export type Quake = z.infer<typeof Quake>;
export type Airport = z.infer<typeof Airport>;
export type Felt = z.infer<typeof Felt>;
export type NewsItem = z.infer<typeof NewsItem>;
export type FuelPrice = z.infer<typeof FuelPrice>;
export type Contact = z.infer<typeof Contact>;
export type TrailStatus = z.infer<typeof TrailStatus>;
export type Shortcut = z.infer<typeof Shortcut>;
export type Status = z.infer<typeof Status>;
