import { expect, it, vi } from "vitest";
import { JOB_IDS } from "@acores/core";
import { collectors } from "./collectors.ts";
import worker from "./cron.ts";
import { lockFile } from "./lib/lease.ts";

it("o cron corre sem pedidos HTTP, respeita intervalos e guarda a última ronda em privado", async () => {
  const time = Date.parse("2026-12-29T18:55:00Z");
  vi.useFakeTimers({now:time});
  try {
    const jobs = Object.fromEntries(JOB_IDS.map(id=>[id,{
      lastSuccessAt:new Date(time - (id==="ipma-warnings" ? 30 : 21)*60000).toISOString(),
      consecutiveFailures:0,lastError:null,
    }]));
    const files = new Map([["status.json", JSON.stringify({updatedAt:new Date(time-120000).toISOString(),jobs})]]);
    const bucket = {
      async get(k:string) {
        const value = files.get(k);
        return value ? { text:async()=>value, httpEtag: '"etag"' } : null;
      },
      async put(k:string,v:string) {files.set(k,v);return {};},
    };
    for (const id of JOB_IDS) vi.spyOn(collectors,id).mockResolvedValue([]);
    await worker.scheduled({scheduledTime:time},{DADOS:bucket});
    expect(JSON.parse(files.get("_cron-ronda.json")!)).toMatchObject({ran:["ipma-warnings"],failed:[]});
    expect(files.has("warnings.json")).toBe(true);
    expect(files.has(lockFile)).toBe(true);
    vi.setSystemTime(time+300000);
    await worker.scheduled({scheduledTime:time+300000},{DADOS:bucket});
    expect(JSON.parse(files.get("_cron.json")!).ran).toEqual([]);
    expect(JSON.parse(files.get("_cron-ronda.json")!).ran).toEqual(["ipma-warnings"]);
    expect(collectors["ipma-warnings"]).toHaveBeenCalledTimes(1);
  } finally {vi.restoreAllMocks();vi.useRealTimers();}
});
