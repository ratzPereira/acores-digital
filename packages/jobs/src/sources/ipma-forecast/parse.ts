import type { DailyForecast, Island } from "@acores/core";
import { z } from "zod";
import { looseNumber } from "../../lib/values.ts";

const Raw = z.object({
  globalIdLocal: z.number(),
  data: z.array(z.object({
    forecastDate: z.string(), tMin: looseNumber, tMax: looseNumber, precipitaProb: looseNumber,
    predWindDir: z.string().nullish(), classWindSpeed: looseNumber, idWeatherType: looseNumber,
  })).min(1),
});

export function parse(raw: unknown, island: Pick<Island, "id" | "globalIdLocal">): DailyForecast[] {
  const { globalIdLocal, data } = Raw.parse(raw);
  if (globalIdLocal !== island.globalIdLocal) throw new Error(`o IPMA devolveu o local ${globalIdLocal} para ${island.id}`);
  return data.map((d) => ({
    island: island.id, date: d.forecastDate, tMin: d.tMin, tMax: d.tMax, rainProb: d.precipitaProb,
    windDir: d.predWindDir || null, windClass: d.classWindSpeed, weatherType: d.idWeatherType,
  }));
}
