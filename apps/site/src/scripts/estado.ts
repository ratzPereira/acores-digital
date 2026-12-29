import { tr } from "@acores/core/lang";
import type { Status } from "@acores/core";
import { JOBS, ago, freshness, type JobId } from "@acores/core/jobs";
import { azoresTime } from "@acores/core/time";

const list = document.querySelector<HTMLElement>("#recolhas")!;
const summary = document.querySelector<HTMLElement>("#resumo")!;
const url = list.dataset.url;
let status: Status | null = null;
let late = false;

function render() {
  const now = Date.now();
  let current = 0;
  const rows = list.querySelectorAll<HTMLElement>("[data-job]");
  for (const row of rows) {
    const job = JOBS[row.dataset.job as JobId];
    const s = status?.jobs?.[job.id];
    const state = freshness(s?.lastSuccessAt, job.staleMinutes, now);
    if (state === "atual") current++;
    row.dataset.estado = state;
    const label = row.querySelector(".estado")!;
    const detail = row.querySelector(".detalhe")!;
    if (state === "sem-dados" || !s?.lastSuccessAt) {
      label.textContent = tr("Sem dados", "No data");
      detail.textContent = tr("Não conseguimos ler esta fonte. Vê em", "We could not read this source. See");
      continue;
    }
    const at = Date.parse(s.lastSuccessAt);
    row.style.setProperty("--idade", String(Math.min(1, Math.max(0, (now - at) / (job.staleMinutes * 60_000)))));
    label.textContent = state === "antigo" ? tr(`Antigo, ${ago(s.lastSuccessAt, now)}`, `Old, ${ago(s.lastSuccessAt, now)}`) : ago(s.lastSuccessAt, now);
    detail.textContent = `${state === "antigo" ? tr("Dados das", "Data from") : tr("Recolhido às", "Collected at")} ${azoresTime(s.lastSuccessAt)}${state === "antigo" ? tr(", pode ter mudado", ", may have changed") : ""}.`
      + (s.consecutiveFailures > 0 ? tr(" A última tentativa falhou; mostramos a recolha anterior.", " The last attempt failed; we show the previous data.") : "");
  }
  summary.textContent = !status ? tr("Não conseguimos ler o registo das recolhas. Não sabemos como estão as fontes.", "We could not read the collection log. We don't know the state of the sources.")
    : current === rows.length ? tr("Está tudo em dia.", "Everything is up to date.")
    : tr(`${current} de ${rows.length} fontes em dia. As outras estão assinaladas em baixo.`, `${current} of ${rows.length} sources up to date. The others are marked below.`);
  if (status && (late || now - Date.parse(status.updatedAt) > 60 * 60_000)) {
    summary.append(tr(` A recolha está atrasada. Última ronda ${ago(status.updatedAt, now)}.`, `Collection is delayed. Last run ${ago(status.updatedAt, now)}.`));
  }
}

async function load() {
  try {
    if (!url) throw new Error("sem endereço de dados");
    const res = await fetch(`${url}/status.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    if (typeof body?.jobs !== "object" || body.jobs === null) throw new Error("formato inesperado");
    status = body;
    late = res.headers.has("x-dados-antigos");
  } catch {
    // Mantém a última leitura: a idade continua a contar e passa sozinha a "antigo".
  }
  render();
}

void load();
setInterval(() => { if (!document.hidden) void load(); }, 60_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void load(); });
