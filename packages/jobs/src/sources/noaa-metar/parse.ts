import { AIRPORT, ISLAND_IDS, type Airport } from "@acores/core";
import { z } from "zod";

const Raw = z.array(z.object({
  icaoId: z.string(), obsTime: z.number().int().positive(), elev: z.number(), visib: z.union([z.number(), z.string()]).nullish(), rawOb: z.string(), cover: z.string().nullish(),
  clouds: z.array(z.object({ cover: z.string(), base: z.number().nullish() })),
})).min(1);
const FOOT = 0.3048, MILE = 1609.344;
/** Quando não há nuvens, a medição di-lo com uma destas palavras. Sem nenhuma delas, não se sabe. */
const CLEAR = /\s(CAVOK|NSC|NCD|SKC|CLR)\b/;

/** Os aeroportos pequenos só medem quando estão abertos: um que falte não é um erro. */
export function parse(raw: unknown): Airport[] {
  const latest = new Map<string, z.infer<typeof Raw>[number]>();
  for (const r of Raw.parse(raw)) if (r.obsTime > (latest.get(r.icaoId)?.obsTime ?? 0)) latest.set(r.icaoId, r);
  const out = ISLAND_IDS.flatMap((island): Airport[] => {
    const r = latest.get(AIRPORT[island]);
    if (!r) return [];
    // um céu invisível (VV) sem altura é nevoeiro no chão; outra camada sem altura não serve
    const layers = r.clouds.flatMap((c) => {
      const cover = c.cover === "OVX" ? "VV" : c.cover, base = c.base ?? (cover === "VV" ? 0 : null);
      return base === null || !["FEW", "SCT", "BKN", "OVC", "VV"].includes(cover) ? [] : [{ cover: cover as Airport["layers"][number]["cover"], baseM: Math.round(base * FOOT + r.elev) }];
    });
    if (!layers.length && !CLEAR.test(r.rawOb)) return [];
    const miles = typeof r.visib === "string" ? parseFloat(r.visib) : r.visib;
    return [{ island, station: r.icaoId as Airport["station"], time: new Date(r.obsTime * 1000).toISOString(), visibilityM: miles === null || miles === undefined || Number.isNaN(miles) ? null : Math.round(miles * MILE), layers }];
  });
  if (!out.length) throw new Error("nenhuma medição dos aeroportos dos Açores");
  return out;
}
