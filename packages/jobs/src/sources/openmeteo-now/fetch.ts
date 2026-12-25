import { AZORES_TZ, ISLANDS } from "@acores/core";
import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

// Dez variáveis: acima disso o Open-Meteo conta mais do que um pedido (docs/confirmacoes.md).
const query = new URLSearchParams({
  latitude: ISLANDS.map((i) => i.lat).join(), longitude: ISLANDS.map((i) => i.lon).join(),
  current: "temperature_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,is_day",
  daily: "sunrise,sunset", timezone: AZORES_TZ, forecast_days: "1",
});
export const collect = async () => parse(await getJson(`https://api.open-meteo.com/v1/forecast?${query}`));
