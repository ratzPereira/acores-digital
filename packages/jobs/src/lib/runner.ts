import { FILES, JOBS, JOB_IDS, Status, type JobId } from "@acores/core";
import type { Store } from "./store.ts";

export type Collectors = Record<JobId, () => Promise<unknown>>;
type JobStatus = Status["jobs"][string];
const FRESH: JobStatus = { lastSuccessAt: null, lastError: null, consecutiveFailures: 0 };

/** Um minuto de tolerância para a duração da ronda anterior. A mesma regra nas três vias. */
export function isDue(id: JobId, status: JobStatus | undefined, now: number): boolean {
  if (suspended(status)) return false;
  if (!status?.lastSuccessAt || status.consecutiveFailures > 0) return true;
  return now - Date.parse(status.lastSuccessAt) >= (JOBS[id].everyMinutes - 1) * 60_000;
}

export function suspended(s?: JobStatus) {
  return !!s?.consecutiveFailures && !!s.lastError?.message.startsWith("Recolha suspensa:");
}

type Options = { store: Store; collectors: Collectors; only?: JobId[]; scheduled?: readonly JobId[]; now?: () => Date };

/** No GitHub, verificar o estado antes de ocupar a reserva do cron. Continuar a vigiar falhas. */
export async function runWithLease(o: Options) {
  if (o.store.acquire) {
    const raw = await o.store.read("status.json");
    const status = raw === null ? null : Status.parse(JSON.parse(raw));
    const now = o.now?.().getTime() ?? Date.now();
    if (!o.only && status && !(o.scheduled ?? JOB_IDS).some(id => isDue(id, status.jobs[id], now)))
      return { status, ran: [] };
    if (!await o.store.acquire()) return status ? { status, ran: [] } : undefined;
  }
  return runJobs(o);
}

/** Cada fonte corre isolada. Uma falha regista-se e o ficheiro publicado antes fica como estava. */
export async function runJobs(o: Options) {
  const now = o.now ?? (() => new Date());
  const saved = await o.store.read("status.json");
  const previous = saved === null ? null : Status.parse(JSON.parse(saved));
  const before = previous?.jobs ?? {};
  if (previous && !o.only) {
    const gap = Math.floor((now().getTime() - Date.parse(previous.updatedAt)) / 60_000);
    if (gap > 60) console.warn(`::warning::Passaram ${gap} minutos desde a ronda anterior.`);
  }
  const chosen = o.only ?? (o.scheduled ?? JOB_IDS).filter((id) => isDue(id, before[id], now().getTime()));

  const ran = await Promise.all(chosen.map(async (id): Promise<[JobId, JobStatus]> => {
    const last = before[id] ?? FRESH;
    const job = JOBS[id];
    try {
      const data = await o.collectors[id]();
      const at = now();
      const file = FILES[job.file as keyof typeof FILES].parse({
        source: id, sourceName: job.sourceName, sourceUrl: job.sourceUrl, attribution: job.attribution,
        fetchedAt: at.toISOString(), staleAfter: new Date(at.getTime() + job.staleMinutes * 60_000).toISOString(), data,
      });
      await o.store.write(job.file, JSON.stringify(file));
      return [id, { ...last, lastSuccessAt: at.toISOString(), consecutiveFailures: 0 }];
    } catch (e) {
      const message = describe(e);
      console.error(`${id}: ${message}`);
      return [id, { ...last, lastError: { at: now().toISOString(), message }, consecutiveFailures: last.consecutiveFailures + 1 }];
    }
  }));

  const status = Status.parse({ updatedAt: now().toISOString(), jobs: { ...before, ...Object.fromEntries(ran) } });
  await o.store.write("status.json", JSON.stringify(status));
  return { status, ran: ran.map(([id]) => id) };
}

/** Mensagem curta: vai para um ficheiro público. */
function describe(e: unknown): string {
  if (e instanceof Error && e.name === "ZodError") {
    const first = (e as Error & { issues: { path: PropertyKey[]; message: string }[] }).issues[0];
    return `resposta com formato inesperado em ${first?.path.join(".") || "raiz"}: ${first?.message}`.slice(0, 200);
  }
  return (e instanceof Error && e.message ? e.message : "erro desconhecido").slice(0, 200);
}
