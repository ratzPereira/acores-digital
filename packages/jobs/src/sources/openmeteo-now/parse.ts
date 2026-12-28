import { ISLANDS, type Now } from "@acores/core";
import { z } from "zod";
import { airUnits, solar } from "../../lib/openmeteo.ts";
import { unixUtc } from "../../lib/values.ts";

const Raw = z.array(z.object({
  latitude: z.number(), longitude: z.number(), current_units: airUnits,
  current: z.object({
    time: z.int(), apparent_temperature: z.number().nullable(), relative_humidity_2m: z.number().nullable(), visibility: z.number().nullable(),
    temperature_2m: z.number(), precipitation: z.number(), cloud_cover: z.number(), wind_speed_10m: z.number(),
    wind_direction_10m: z.number(), wind_gusts_10m: z.number(), weather_code: z.number(), is_day: z.number(),
  }),
  daily: solar(1),
})).length(ISLANDS.length);

export function parse(raw: unknown, now?: number): Now[] {
  return Raw.parse(raw).map((r, n) => {
    const i = ISLANDS[n]!;
    if (Math.abs(r.latitude - i.lat) > 0.2 || Math.abs(r.longitude - i.lon) > 0.25)
      throw new Error(`o Open-Meteo devolveu outro local para ${i.id}`);
    const c = r.current;
    if (now !== undefined && (now - c.time * 1000 > 3_600_000 || c.time * 1000 > now + 60_000))
      throw new Error(`a estimativa de ${i.id} não é atual`);
    return {
      time: unixUtc(c.time), feelsLike: c.apparent_temperature, humidity: c.relative_humidity_2m, visibilityM: c.visibility,
      island: i.id, temp: c.temperature_2m, rain: c.precipitation, cloud: c.cloud_cover, wind: c.wind_speed_10m,
      gust: c.wind_gusts_10m, windDirDeg: c.wind_direction_10m, code: c.weather_code, isDay: c.is_day === 1,
      sunrise: unixUtc(r.daily.sunrise[0]!), sunset: unixUtc(r.daily.sunset[0]!),
    };
  });
}
