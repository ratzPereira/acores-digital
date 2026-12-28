import { getJson } from "../../lib/http.ts";
import { airFields, forecast } from "../../lib/openmeteo.ts";
import { parse } from "./parse.ts";

export const query = new URLSearchParams({
  ...forecast, current: `${airFields},is_day`, forecast_days: "1",
});
export const collect = async () => parse(await getJson(`https://api.open-meteo.com/v1/forecast?${query}`), Date.now());
