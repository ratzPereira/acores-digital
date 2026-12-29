import { JOB_IDS, Status } from "@acores/core";
import { acquireLease, lockFile } from "./lib/lease.ts";
import { isDue, runJobs, type Collectors } from "./lib/runner.ts";
import { collectors } from "./collectors.ts";

export type Bucket = {
  get(key: string): Promise<{ text(): Promise<string>; httpEtag: string } | null>;
  put(key: string, body: string, options: { onlyIf?: Headers; httpMetadata?: Record<string, string> }): Promise<unknown>;
};

export const grace = 40 * 60_000;
export async function recover(bucket: Bucket, sources: Collectors = collectors, now = Date.now(), mode: "pages" | "cron" = "pages") {
  const read = async (key: string) => (await (await bucket.get(key))?.text()) ?? null;
  const raw = await read("status.json");
  const previous = raw === null && mode === "cron" ? null : Status.parse(JSON.parse(raw ?? "null"));
  if (mode === "pages" && previous && now - Date.parse(previous.updatedAt) < grace) return;
  const due = JOB_IDS.filter(id => isDue(id, previous?.jobs[id], now));
  if (!due.length) return;
  const old = await bucket.get(lockFile);
  if (!await acquireLease(old ? { text: await old.text(), etag: old.httpEtag } : null,
    async (body, conditions) => !!await bucket.put(lockFile, body, { onlyIf: new Headers(conditions) }), now)) return;
  const store = {
    read,
    async write(key: string, body: string) {
      await bucket.put(key, body, { httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "public, max-age=60" } });
    },
  };
  if (mode === "cron") return runJobs({ store, collectors: sources, scheduled: due });
  // O Pages dispõe de 30 s após a resposta. Uma fonte lenta não atrasa a gravação do estado.
  function bounded(id: keyof Collectors) {
    return async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([sources[id](), new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Tempo esgotado na recuperação")), 22000);
        })]);
      } finally { clearTimeout(timer); }
    };
  }
  const limited = Object.fromEntries(JOB_IDS.map(id => [id, bounded(id)])) as Collectors;
  return runJobs({ store, collectors: limited });
}
