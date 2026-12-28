import { ISLANDS, type Hours } from "@acores/core";
import { z } from "zod";
import { airUnits, solar } from "../../lib/openmeteo.ts";
import { checkHours, unixUtc } from "../../lib/values.ts";

// O último instante fecha o intervalo da 36.ª hora.
const HOURS = 37;
const values = z.array(z.number()).length(HOURS);
const optionalValues = z.array(z.number().nullable()).length(HOURS);
const Raw = z.array(z.object({
  latitude: z.number(), longitude: z.number(), hourly_units: airUnits,
  hourly: z.object({
    time: z.array(z.int()).length(HOURS), temperature_2m: values, precipitation: values, cloud_cover: values, wind_speed_10m: values,
    wind_direction_10m: values, wind_gusts_10m: values, weather_code: values, uv_index: optionalValues,
    apparent_temperature: optionalValues, relative_humidity_2m: optionalValues, visibility: optionalValues,
  }),
  daily: solar(3),
})).length(ISLANDS.length);

export function parse(raw: unknown, now?: number): Hours[] {
  return Raw.parse(raw).map((r, n) => {
    const i = ISLANDS[n]!, h = r.hourly;
    if (Math.abs(r.latitude - i.lat) > 0.2 || Math.abs(r.longitude - i.lon) > 0.25)
      throw new Error(`o Open-Meteo devolveu outro local para ${i.id}`);
    const times = h.time.slice(0, -1);
    checkHours(h.time, now);
    if (now !== undefined && now - times[0]! * 1000 >= 3_600_000) throw new Error("previsão horária desatualizada");
    return {
      island: i.id,
      sun: r.daily.sunrise.map((s, d) => ({ sunrise: unixUtc(s), sunset: unixUtc(r.daily.sunset[d]!) })),
      hours: times.map((t, k) => ({
        // A API indica a chuva acumulada e a rajada máxima no fim da hora.
        rain: h.precipitation[k + 1]!, gust: h.wind_gusts_10m[k + 1]!,
        time: unixUtc(t), temp: h.temperature_2m[k]!, cloud: h.cloud_cover[k]!,
        wind: h.wind_speed_10m[k]!, windDirDeg: h.wind_direction_10m[k]!, code: h.weather_code[k]!, uv: h.uv_index[k]!,
        feelsLike: h.apparent_temperature[k]!, humidity: h.relative_humidity_2m[k]!, visibilityM: h.visibility[k]!,
      })),
    };
  });
}
