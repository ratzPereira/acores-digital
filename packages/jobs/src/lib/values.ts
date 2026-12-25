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

/** Hora local do Open-Meteo ("2026-12-25T07:51") para UTC. */
export function localToUtc(local: string, offsetSeconds: number): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error(`hora inesperada: ${local}`);
  return new Date(Date.parse(`${local}Z`) - offsetSeconds * 1000).toISOString();
}

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2
    + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
