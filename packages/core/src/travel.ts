/** Regras das viagens entre ilhas. Sem dependências: é usado no browser. */
import { LOCALE, tr } from "./lang.ts";
import { AZORES_TZ } from "./time.ts";

/** As linhas de verão existem de junho a setembro. */
export const inSeason = (summerOnly: boolean, t: number) => {
  const month = Number(new Intl.DateTimeFormat("en", { timeZone: AZORES_TZ, month: "numeric" }).format(t));
  return !summerOnly || (month >= 6 && month <= 9);
};
/** O mar aberto, para quem vai de barco. Diz o que se espera, nunca se o barco sai. */
export const deckName = (m: number) => (m < 1 ? tr("Mar calmo ao largo", "Calm sea offshore") : m < 2 ? tr("Mar com alguma ondulação", "Some swell offshore") : m < 3.5 ? tr("Mar agitado ao largo", "Rough sea offshore") : tr("Mar muito agitado ao largo", "Very rough sea offshore"));
/** Metros em linha reta entre dois pontos próximos. */
export const metres = (aLat: number, aLon: number, bLat: number, bLon: number) => Math.hypot((bLat - aLat) * 110_950, (bLon - aLon) * 111_320 * Math.cos((aLat * Math.PI) / 180));
/** "300 m" ou "1,2 km": arredondado, porque o ponto da paragem também o é. */
export const roughly = (m: number) => (m < 975 ? `${Math.max(50, Math.round(m / 50) * 50)}\u00a0m` : `${(m / 1000).toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0km`);
