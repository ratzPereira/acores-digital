import { ISLANDS, ipmaTimeToUtc, type Quake } from "@acores/core";
import { z } from "zod";
import { distanceKm, looseNumber } from "../../lib/values.ts";

const coordinate = z.union([z.number(), z.string().trim().min(1).pipe(z.coerce.number())]);

const Raw = z.object({
  idArea: z.literal(3),
  data: z.array(z.object({
    time: z.string(), lat: coordinate, lon: coordinate, depth: looseNumber, magnitud: looseNumber,
    obsRegion: z.string().nullable(), sensed: z.unknown(), degree: z.union([z.string(), z.number()]).nullish(),
    local: z.string().nullish(),
  })),
});

export function parse(raw: unknown): Quake[] {
  return Raw.parse(raw).data.map((q) => {
    const near = ISLANDS
      .map((i) => ({ id: i.id, km: distanceKm(q.lat, q.lon, i.lat, i.lon) }))
      .reduce((a, b) => (b.km < a.km ? b : a));
    const felt = [q.degree ? `intensidade ${q.degree}` : "", q.local?.trim() ?? ""].filter(Boolean).join(", ");
    return {
      time: ipmaTimeToUtc(q.time), lat: q.lat, lon: q.lon, depthKm: q.depth,
      magnitude: q.magnitud !== null && q.magnitud >= 0 ? q.magnitud : null,
      region: q.obsRegion ?? "", nearest: near.id, distanceKm: Math.round(near.km),
      felt: felt || (q.sensed === true ? "sentido" : null),
    };
  }).sort((a, b) => b.time.localeCompare(a.time));
}
