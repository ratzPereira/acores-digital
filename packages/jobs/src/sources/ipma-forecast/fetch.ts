import { ISLANDS, type DailyForecast } from "@acores/core";
import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

export async function collect(): Promise<DailyForecast[]> {
  const days: DailyForecast[] = [];
  for (const i of ISLANDS)
    days.push(...parse(await getJson(`https://api.ipma.pt/open-data/forecast/meteorology/cities/daily/${i.globalIdLocal}.json`), i));
  return days;
}
