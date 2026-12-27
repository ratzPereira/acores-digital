import { EN } from "./lang.ts";
/** Cópia das tabelas de https://api.ipma.pt/ (2026-12-25). O código -99 é "sem valor". */
export const WEATHER_TYPES: Record<number, string> = {
  "0": "Sem informação",
  "1": "Céu limpo",
  "2": "Céu pouco nublado",
  "3": "Céu parcialmente nublado",
  "4": "Céu muito nublado ou encoberto",
  "5": "Céu nublado por nuvens altas",
  "6": "Aguaceiros/chuva",
  "7": "Aguaceiros/chuva fracos",
  "8": "Aguaceiros/chuva fortes",
  "9": "Chuva/aguaceiros",
  "10": "Chuva fraca ou chuvisco",
  "11": "Chuva/aguaceiros forte",
  "12": "Períodos de chuva",
  "13": "Períodos de chuva fraca",
  "14": "Períodos de chuva forte",
  "15": "Chuvisco",
  "16": "Neblina",
  "17": "Nevoeiro ou nuvens baixas",
  "18": "Neve",
  "19": "Trovoada",
  "20": "Aguaceiros e possibilidade de trovoada",
  "21": "Granizo",
  "22": "Geada",
  "23": "Chuva e possibilidade de trovoada",
  "24": "Nebulosidade convectiva",
  "25": "Céu com períodos de muito nublado",
  "26": "Nevoeiro",
  "27": "Céu nublado",
  "28": "Aguaceiros de neve",
  "29": "Chuva e Neve",
  "30": "Chuva e Neve"
};

export const WIND_CLASSES: Record<number, string> = {
  "1": "Fraco",
  "2": "Moderado",
  "3": "Forte",
  "4": "Muito forte"
};

export const RAIN_CLASSES: Record<number, string> = {
  "0": "Sem precipitação",
  "1": "Fraco",
  "2": "Moderado",
  "3": "Forte"
};

/** A nossa tradução. */
const ENGLISH = ["No information", "Clear sky", "Partly cloudy", "Sunny intervals", "Cloudy or overcast", "High cloud", "Showers or rain", "Light showers or rain", "Heavy showers or rain", "Rain or showers", "Light rain or drizzle", "Heavy rain or showers", "Rain at times", "Light rain at times", "Heavy rain at times", "Drizzle", "Mist", "Fog or low cloud", "Snow", "Thunderstorms", "Showers, possible thunder", "Hail", "Frost", "Rain, possible thunder", "Convective cloud", "Cloudy spells", "Fog", "Cloudy", "Snow showers", "Rain and snow", "Rain and snow"];
export const weatherName = (type: number | null): string | null => (type === null || !WEATHER_TYPES[type] ? null : EN ? ENGLISH[type] ?? null : WEATHER_TYPES[type]);
