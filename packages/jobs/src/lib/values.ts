import { z } from "zod";

/** Número que pode vir como string; vazio, null, ausente ou -99 (código do IPMA) é "sem valor". */
export const looseNumber = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) return null;
    const n = Number(v);
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: "custom", message: `número inválido: ${v}` });
      return z.NEVER;
    }
    return n === -99 ? null : n;
  });

/** Segundos Unix da API. A conversão para a hora dos Açores só se faz na apresentação. */
export const unixUtc = (seconds: number) => new Date(seconds * 1000).toISOString();

export function checkHours(times: number[], now?: number) {
  const first = times[0]!;
  if (first % 3600 || times.some((t, i) => t !== first + i * 3600))
    throw new Error("série com horas em falta ou repetidas");
  const current = now === undefined ? first : Math.floor(now / 3_600_000) * 3600;
  if (current < first || current + 24 * 3600 > times.at(-1)!)
    throw new Error("a série não cobre a hora atual e as próximas 24 horas");
}

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2
    + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
