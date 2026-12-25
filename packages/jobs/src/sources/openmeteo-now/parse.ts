import { ISLANDS, type Now } from "@acores/core";
import { z } from "zod";
import { localToUtc } from "../../lib/values.ts";

const Raw = z.array(z.object({
  latitude: z.number(), longitude: z.number(), utc_offset_seconds: z.number(),
  current: z.object({
    temperature_2m: z.number(), precipitation: z.number(), cloud_cover: z.number(), wind_speed_10m: z.number(),
    wind_direction_10m: z.number(), wind_gusts_10m: z.number(), weather_code: z.number(), is_day: z.number(),
  }),
  daily: z.object({ sunrise: z.array(z.string()).min(1), sunset: z.array(z.string()).min(1) }),
})).length(ISLANDS.length);

export function parse(raw: unknown): Now[] {
  return Raw.parse(raw).map((r, n) => {
    const i = ISLANDS[n]!;
    if (Math.abs(r.latitude - i.lat) > 0.2 || Math.abs(r.longitude - i.lon) > 0.25)
      throw new Error(`o Open-Meteo devolveu outro local para ${i.id}`);
    const c = r.current;
    return {
      island: i.id, temp: c.temperature_2m, rain: c.precipitation, cloud: c.cloud_cover, wind: c.wind_speed_10m,
      gust: c.wind_gusts_10m, windDirDeg: c.wind_direction_10m, code: c.weather_code, isDay: c.is_day === 1,
      sunrise: localToUtc(r.daily.sunrise[0]!, r.utc_offset_seconds),
      sunset: localToUtc(r.daily.sunset[0]!, r.utc_offset_seconds),
    };
  });
}
