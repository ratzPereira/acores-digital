import { z } from "zod";

// A reserva comum ao Pages e às Actions expira mesmo que uma execução seja interrompida.
export const lockFile = "_recolha.json";
const Lease = z.strictObject({ until: z.iso.datetime() });
export async function acquireLease(
  previous: { etag: string; text: string } | null,
  put: (text: string, conditions: Record<string, string>) => Promise<boolean>,
  now = Date.now(),
) {
  if (previous) {
    if (!previous.etag) throw new Error("Bloqueio sem ETag");
    if (Date.parse(Lease.parse(JSON.parse(previous.text)).until) > now) return false;
  }
  const lease = Lease.parse({ until: new Date(now + 10 * 60_000).toISOString() });
  return put(JSON.stringify(lease), previous ? { "If-Match": previous.etag } : { "If-None-Match": "*" });
}
