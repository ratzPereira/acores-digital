import { ISLANDS, type Hours } from "@acores/core";
import { z } from "zod";
import { localToUtc } from "../../lib/values.ts";

const HOURS = 36;
const values = z.array(z.number()).length(HOURS);
const Raw = z.array(z.object({
  latitude: z.number(), longitude: z.number(), utc_offset_seconds: z.number(),
  hourly: z.object({
    time: z.array(z.string()).length(HOURS), temperature_2m: values, precipitation: values, cloud_cover: values, wind_speed_10m: values,
    wind_direction_10m: values, wind_gusts_10m: values, weather_code: values, uv_index: z.array(z.number().nullable()).length(HOURS),
  }),
  daily: z.object({ sunrise: z.array(z.string()).min(2), sunset: z.array(z.string()).min(2) }),
})).length(ISLANDS.length);

export function parse(raw: unknown): Hours[] {
  return Raw.parse(raw).map((r, n) => {
    const i = ISLANDS[n]!, h = r.hourly;
    if (Math.abs(r.latitude - i.lat) > 0.2 || Math.abs(r.longitude - i.lon) > 0.25)
      throw new Error(`o Open-Meteo devolveu outro local para ${i.id}`);
    return {
      island: i.id,
      sun: r.daily.sunrise.map((s, d) => ({ sunrise: localToUtc(s, r.utc_offset_seconds), sunset: localToUtc(r.daily.sunset[d]!, r.utc_offset_seconds) })),
      hours: h.time.map((t, k) => ({
        time: localToUtc(t, r.utc_offset_seconds), temp: h.temperature_2m[k]!, rain: h.precipitation[k]!, cloud: h.cloud_cover[k]!,
        wind: h.wind_speed_10m[k]!, gust: h.wind_gusts_10m[k]!, windDirDeg: h.wind_direction_10m[k]!, code: h.weather_code[k]!, uv: h.uv_index[k]!,
      })),
    };
  });
}
