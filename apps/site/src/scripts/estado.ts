import type { Status } from "@acores/core";
import { JOBS, ago, freshness, type JobId } from "@acores/core/jobs";
import { azoresTime } from "@acores/core/time";

const list = document.querySelector<HTMLElement>("#recolhas")!;
const summary = document.querySelector<HTMLElement>("#resumo")!;
const url = list.dataset.url;
let status: Status | null = null;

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
      label.textContent = "Sem dados";
      detail.textContent = "Não conseguimos ler esta fonte. Vê em";
      continue;
    }
    const at = Date.parse(s.lastSuccessAt);
    row.style.setProperty("--idade", String(Math.min(1, Math.max(0, (now - at) / (job.staleMinutes * 60_000)))));
    label.textContent = state === "antigo" ? `Antigo, ${ago(s.lastSuccessAt, now)}` : ago(s.lastSuccessAt, now);
    detail.textContent = `${state === "antigo" ? "Dados das" : "Recolhido às"} ${azoresTime(s.lastSuccessAt)}${state === "antigo" ? ", pode ter mudado" : ""}.`
      + (s.consecutiveFailures > 0 ? " A última tentativa falhou; mostramos a recolha anterior." : "");
  }
  summary.textContent = !status ? "Não conseguimos ler o registo das recolhas. Não sabemos como estão as fontes."
    : current === rows.length ? "Está tudo em dia."
    : `${current} de ${rows.length} fontes em dia. As outras estão assinaladas em baixo.`;
}

async function load() {
  try {
    if (!url) throw new Error("sem endereço de dados");
    const res = await fetch(`${url}/status.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    if (typeof body?.jobs !== "object" || body.jobs === null) throw new Error("formato inesperado");
    status = body;
  } catch {
    // Mantém a última leitura: a idade continua a contar e passa sozinha a "antigo".
  }
  render();
}

void load();
setInterval(() => { if (!document.hidden) void load(); }, 60_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void load(); });
