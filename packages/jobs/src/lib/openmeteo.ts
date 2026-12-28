import { AZORES_TZ, ISLANDS } from "@acores/core";
import { z } from "zod";

export const forecast = {
  latitude: ISLANDS.map((i) => i.lat).join(), longitude: ISLANDS.map((i) => i.lon).join(),
  daily: "sunrise,sunset", timezone: AZORES_TZ, timeformat: "unixtime",
};
export const airUnits = z.object({
  time: z.literal("unixtime"), temperature_2m: z.literal("°C"), precipitation: z.literal("mm"),
  wind_speed_10m: z.literal("km/h"), wind_gusts_10m: z.literal("km/h"), wind_direction_10m: z.literal("°"),
  cloud_cover: z.literal("%"), weather_code: z.literal("wmo code"),
  apparent_temperature: z.literal("°C"), relative_humidity_2m: z.literal("%"), visibility: z.literal("m"),
});
export const airFields = Object.keys(airUnits.shape).filter((key) => key !== "time").join();
export const solar = (days: number) => z.object({
  sunrise: z.array(z.int()).length(days), sunset: z.array(z.int()).length(days),
}).refine((d) => d.sunrise.every((rise, i) => rise < d.sunset[i]!), "horas de sol inválidas");
