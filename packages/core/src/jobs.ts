/** Sem dependências: é usado no browser. */
import { features } from "./features.ts";
import { EN } from "./lang.ts";

const ALL = ["ipma-warnings", "ipma-seismic", "prociv-felt", "openmeteo-now", "openmeteo-hours", "ipma-forecast", "openmeteo-sea", "visitazores-trails", "noaa-metar", "cmpv-touradas"] as const;
export type JobId = (typeof ALL)[number];
/** As fontes ligadas. As que precisam de autorização só entram com o interruptor de features.ts. */
export const JOB_IDS: readonly JobId[] = ALL.filter((id) => id !== "cmpv-touradas" || features.touradas);
export type JobInfo = {
  id: JobId; file: string; label: string; sourceName: string; sourceUrl: string; attribution: string;
  everyMinutes: number; staleMinutes: number;
};

const ipma = { sourceName: "IPMA", attribution: "Fonte: IPMA, Instituto Português do Mar e da Atmosfera" };
const openMeteo = {
  sourceName: "Open-Meteo", sourceUrl: "https://open-meteo.com/",
  attribution: "Dados meteorológicos: Open-Meteo.com (CC BY 4.0)",
};

export const JOBS: Record<JobId, JobInfo> = {
  "ipma-warnings": { id: "ipma-warnings", file: "warnings.json", label: "Avisos do tempo", ...ipma,
    sourceUrl: "https://www.ipma.pt/pt/otempo/prev-sam/", everyMinutes: 30, staleMinutes: 120 },
  "ipma-seismic": { id: "ipma-seismic", file: "quakes.json", label: "Sismos", ...ipma,
    sourceUrl: "https://www.ipma.pt/pt/geofisica/sismicidade/", everyMinutes: 30, staleMinutes: 180 },
  "prociv-felt": { id: "prociv-felt", file: "felt.json", label: "Sismos sentidos", sourceName: "CIVISA e Proteção Civil", attribution: "Fonte: comunicados do CIVISA, publicados pela Proteção Civil dos Açores",
    sourceUrl: "https://www.prociv.azores.gov.pt/alertas", everyMinutes: 30, staleMinutes: 180 },
  "openmeteo-now": { id: "openmeteo-now", file: "now.json", label: "O tempo agora", ...openMeteo,
    everyMinutes: 30, staleMinutes: 120 },
  "openmeteo-hours": { id: "openmeteo-hours", file: "hours.json", label: "As próximas horas", ...openMeteo,
    everyMinutes: 180, staleMinutes: 600 },
  "ipma-forecast": { id: "ipma-forecast", file: "forecast.json", label: "Próximos dias", ...ipma,
    sourceUrl: "https://www.ipma.pt/", everyMinutes: 180, staleMinutes: 720 },
  "openmeteo-sea": { id: "openmeteo-sea", file: "sea.json", label: "Estado do mar", ...openMeteo,
    everyMinutes: 360, staleMinutes: 1440 },
  "visitazores-trails": { id: "visitazores-trails", file: "trails.json", label: "Trilhos fechados", sourceName: "Turismo dos Açores", attribution: "Fonte: trails.visitazores.com, Turismo dos Açores",
    sourceUrl: "https://trails.visitazores.com/pt-pt/alertas", everyMinutes: 360, staleMinutes: 1440 },
  "noaa-metar": { id: "noaa-metar", file: "clouds.json", label: "Nuvens nos aeroportos", sourceName: "NOAA", attribution: "Medições dos aeroportos, distribuídas pelo Aviation Weather Center da NOAA",
    sourceUrl: "https://aviationweather.gov/", everyMinutes: 30, staleMinutes: 120 },
  "cmpv-touradas": { id: "cmpv-touradas", file: "bullfights.json", label: "Touradas à corda", sourceName: "Câmara Municipal da Praia da Vitória", attribution: "Fonte: agenda da Câmara Municipal da Praia da Vitória",
    sourceUrl: "https://www.cmpv.pt/index.php?op=agenda&catid=1", everyMinutes: 720, staleMinutes: 2880 },
};

export const LABELS_EN: Record<JobId, string> = { "ipma-warnings": "Weather warnings", "ipma-seismic": "Earthquakes", "prociv-felt": "Felt earthquakes", "openmeteo-now": "Weather now", "openmeteo-hours": "Next hours", "ipma-forecast": "Next days", "openmeteo-sea": "Sea conditions", "noaa-metar": "Clouds at the airports", "visitazores-trails": "Closed trails", "cmpv-touradas": "Street bullfights" };

/** "sem-dados" nunca se confunde com "atual": sem recolha provada, não há dados. */
export type Freshness = "atual" | "antigo" | "sem-dados";
export function freshness(lastSuccessAt: string | null | undefined, staleMinutes: number, now: number): Freshness {
  const at = lastSuccessAt ? Date.parse(lastSuccessAt) : NaN;
  if (Number.isNaN(at)) return "sem-dados";
  return now - at > staleMinutes * 60_000 ? "antigo" : "atual";
}

export function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (EN) return min < 1 ? "just now" : min < 60 ? `${min} min ago` : min < 48 * 60 ? `${Math.floor(min / 60)} h ago` : `${Math.floor(min / 1440)} days ago`;
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  if (min < 48 * 60) return `há ${Math.floor(min / 60)} h`;
  return `há ${Math.floor(min / 1440)} dias`;
}
