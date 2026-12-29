import { z } from "zod";
import { JOB_IDS } from "@acores/core";
import { recover, type Bucket } from "./recovery.ts";

const record = z.strictObject({
  scheduledAt: z.iso.datetime(), finishedAt: z.iso.datetime(),
  ran: z.array(z.enum(JOB_IDS)), failed: z.array(z.enum(JOB_IDS)),
});

// O registo é privado. Mantém a última ronda com trabalho, mesmo entre verificações vazias.
export default {
  async scheduled(event: { scheduledTime: number }, env: { DADOS: Bucket }) {
    const result = await recover(env.DADOS, undefined, Date.now(), "cron");
    const ran = result?.ran ?? [];
    const failed = ran.filter(id => result!.status.jobs[id]!.consecutiveFailures > 0);
    const log = record.parse({
      scheduledAt: new Date(event.scheduledTime).toISOString(), finishedAt: new Date().toISOString(), ran, failed,
    });
    const data = JSON.stringify(log);
    const options = { httpMetadata: { contentType: "application/json", cacheControl: "no-store" } };
    if (ran.length) await env.DADOS.put("_cron-ronda.json", data, options);
    await env.DADOS.put("_cron.json", data, options);
    console.log(data);
    if (failed.length) throw new Error("Fontes por confirmar: " + failed.join(", "));
  },
};
