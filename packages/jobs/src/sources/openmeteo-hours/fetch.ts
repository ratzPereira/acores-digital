import { AZORES_TZ, ISLANDS } from "@acores/core";
import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

// Oito variáveis por hora e duas por dia: no limite de dez em que o pedido conta como um.
export const query = new URLSearchParams({
  latitude: ISLANDS.map((i) => i.lat).join(), longitude: ISLANDS.map((i) => i.lon).join(),
  hourly: "temperature_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,uv_index",
  daily: "sunrise,sunset", timezone: AZORES_TZ, forecast_hours: "36", forecast_days: "3",
});
export const collect = async () => parse(await getJson(`https://api.open-meteo.com/v1/forecast?${query}`));
