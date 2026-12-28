import { getJson } from "../../lib/http.ts";
import { POINTS, parse } from "./parse.ts";

export const query = new URLSearchParams({
  latitude: POINTS.map((p) => p.lat).join(), longitude: POINTS.map((p) => p.lon).join(),
  hourly: "wave_height,wave_direction,wave_period,sea_surface_temperature", timeformat: "unixtime", timezone: "GMT", forecast_days: "3",
});
export const collect = async () => parse(await getJson(`https://marine-api.open-meteo.com/v1/marine?${query}`), Date.now());
