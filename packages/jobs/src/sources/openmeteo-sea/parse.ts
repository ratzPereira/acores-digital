import { ISLANDS, type Sea } from "@acores/core";
import { z } from "zod";
import { localToUtc } from "../../lib/values.ts";

export const POINTS = ISLANDS.flatMap((i) =>
  (["norte", "sul"] as const).map((coast) => ({ island: i.id, coast, ...i.sea[coast] })));

const series = z.array(z.number().nullable());
const Raw = z.array(z.object({
  latitude: z.number(), longitude: z.number(), utc_offset_seconds: z.literal(0),
  hourly: z.object({
    time: z.array(z.string()).min(1), wave_height: series, wave_direction: series, wave_period: series,
    sea_surface_temperature: series,
  }),
})).length(POINTS.length);

export function parse(raw: unknown): Sea[] {
  return Raw.parse(raw).map((r, n) => {
    const p = POINTS[n]!;
    if (Math.abs(r.latitude - p.lat) > 0.2 || Math.abs(r.longitude - p.lon) > 0.25)
      throw new Error(`o Open-Meteo devolveu outro ponto para ${p.island}, costa ${p.coast}`);
    const h = r.hourly;
    if ([h.wave_height, h.wave_direction, h.wave_period, h.sea_surface_temperature].some((s) => s.length !== h.time.length))
      throw new Error(`séries do mar com tamanhos diferentes em ${p.island}`);
    if (h.wave_height.every((v) => v === null)) throw new Error(`sem ondulação em ${p.island}, costa ${p.coast}`);
    return {
      island: p.island, coast: p.coast,
      hourly: h.time.map((t, k) => ({
        time: localToUtc(t, 0), waveHeight: h.wave_height[k]!, waveDir: h.wave_direction[k]!,
        wavePeriod: h.wave_period[k]!, seaTemp: h.sea_surface_temperature[k]!,
        level: null, // Marés desligadas: a estimativa falhou a comparação com o Instituto Hidrográfico.
      })),
    };
  });
}
