export const AZORES_TZ = "Atlantic/Azores";

const hour = new Intl.DateTimeFormat("pt-PT", {
  timeZone: AZORES_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** "09:30" na hora dos Açores, seja qual for o fuso de quem visita. */
export const azoresTime = (utcIso: string): string => hour.format(new Date(utcIso));

/** O IPMA dá avisos e sismos em UTC mas sem o indicar ("2026-12-25T00:00:00"). */
export function ipmaTimeToUtc(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) throw new Error(`hora do IPMA inesperada: ${value}`);
  return new Date(`${value}Z`).toISOString();
}
