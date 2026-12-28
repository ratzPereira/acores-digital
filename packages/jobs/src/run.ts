// node src/run.ts             corre as fontes que já estão na hora
// node src/run.ts <id> ...    corre só essas
// node src/run.ts --tempo-local   ronda do servidor de desenvolvimento, sempre em disco
import { fileURLToPath } from "node:url";
import { JOB_IDS, type JobId } from "@acores/core";
import { githubTracker, syncIssues } from "./lib/issues.ts";
import { runJobs, type Collectors } from "./lib/runner.ts";
import { diskStore, r2Store } from "./lib/store.ts";
import { collect as bullfights } from "./sources/cmpv-touradas/fetch.ts";
import { collect as forecast } from "./sources/ipma-forecast/fetch.ts";
import { collect as seismic } from "./sources/ipma-seismic/fetch.ts";
import { collect as warnings } from "./sources/ipma-warnings/fetch.ts";
import { collect as clouds } from "./sources/noaa-metar/fetch.ts";
import { collect as hours } from "./sources/openmeteo-hours/fetch.ts";
import { collect as now } from "./sources/openmeteo-now/fetch.ts";
import { collect as sea } from "./sources/openmeteo-sea/fetch.ts";
import { collect as felt } from "./sources/prociv-felt/fetch.ts";
import { collect as trails } from "./sources/visitazores-trails/fetch.ts";

const collectors: Collectors = {
  "ipma-warnings": warnings, "ipma-seismic": seismic, "prociv-felt": felt, "ipma-forecast": forecast,
  "openmeteo-now": now, "openmeteo-hours": hours, "openmeteo-sea": sea, "visitazores-trails": trails, "noaa-metar": clouds, "cmpv-touradas": () => bullfights(),
};

const args = process.argv.slice(2);
const local = args.length === 1 && args[0] === "--tempo-local";
if (local) args.shift();
const unknown = args.filter((a) => !(JOB_IDS as readonly string[]).includes(a));
if (unknown.length) throw new Error(`fonte desconhecida: ${unknown.join(", ")}`);

const { R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, GITHUB_REPOSITORY, GITHUB_TOKEN, CI } = process.env;
const r2 = !local && R2_ACCOUNT_ID && R2_BUCKET && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY;
if (CI && !r2) throw new Error("faltam os segredos do R2");
const store = r2
  ? r2Store({ accountId: R2_ACCOUNT_ID, bucket: R2_BUCKET, accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY })
  : diskStore(fileURLToPath(new URL("../../../apps/site/public/dados", import.meta.url)));

const weather = ["openmeteo-now", "openmeteo-hours", "openmeteo-sea", "ipma-forecast", "ipma-warnings"] as const;
const { status, ran } = await runJobs({ store, collectors, ...(local ? { scheduled: weather } : args.length && { only: args as JobId[] }) });
for (const id of ran) console.log(status.jobs[id]!.consecutiveFailures ? "falhou" : "ok    ", id);
if (!ran.length) console.log("nada para recolher agora");
if (CI && GITHUB_REPOSITORY && GITHUB_TOKEN) await syncIssues(status, githubTracker(GITHUB_REPOSITORY, GITHUB_TOKEN));
