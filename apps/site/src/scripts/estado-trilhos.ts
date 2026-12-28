import type { TrailStatus } from "@acores/core";
import { tr } from "@acores/core/lang";
import { trailState } from "@acores/core/trails";
import { clock, type File } from "./sentidos";
import { el } from "./dom";

let file: File<TrailStatus> | null = null;
const url = "https://trails.visitazores.com/pt-pt/alertas";

function describe(node: HTMLElement, now: number) {
  const state = trailState(file, node.dataset.codigo!, now);
  const detail = node.classList.contains("alerta-ficha");
  node.replaceChildren();
  const unknown = tr("Estado por confirmar", "Status unconfirmed");
  const old = state.kind === "ilegivel" || state.stale;
  const message = state.kind === "fechado" ? tr("Fechado", "Closed")
    : state.kind === "parcial" ? tr("Fecho parcial", "Partly closed")
    : state.kind === "manutencao" ? tr("Em manutenção", "Under maintenance") : "";
  if (old) node.append(message ? tr(`Lista antiga · ${message}`, `Old list · ${message}`) : unknown);
  else if (message) node.append(message);
  else if (detail) node.append(tr("Fora da lista oficial de fechos", "Not on the official closure list"));
  node.classList.toggle("restricao", !!message);
  if (detail) {
    if (state.kind !== "ilegivel") {
      if (state.note) node.append(el("span", {lang:"pt"}, " · " + state.note));
      node.append(tr(`. Leitura das ${clock(state.fetchedAt, now)}. `, `. Checked at ${clock(state.fetchedAt, now)}. `));
    } else node.append(". ");
    node.append(el("a", {href:url, target:"_blank", rel:"noreferrer"}, tr("Alertas oficiais", "Official alerts")));
  }
}

export function trailNotice(code: string, detail = false) {
  const node = el(detail ? "p" : "span", {"data-codigo":code, class: detail ? "alerta-ficha" : "alerta-lista"});
  describe(node, Date.now());
  return node;
}

export function watchTrails(base: string) {
  let pending = false;
  function refresh() {
    const now = Date.now();
    document.querySelectorAll<HTMLElement>("[data-codigo]").forEach(node => describe(node, now));
  }
  async function load() {
    if (pending || document.hidden) return;
    pending = true;
    try {
      const r = await fetch(base + "/trails.json", {cache:"no-cache"});
      const body = r.ok && await r.json();
      if (Array.isArray(body?.data) && Number.isFinite(Date.parse(body.fetchedAt)) && Number.isFinite(Date.parse(body.staleAfter))
          && body.data.every((t: TrailStatus) => typeof t?.code === "string" && ["parcial","fechado","manutencao"].includes(t.state))) file = body;
    } catch { /* A cópia anterior conserva a data de validade. */ }
    finally { pending = false; refresh(); }
  }
  void load();
  setInterval(load, 5 * 60_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); void load(); } });
}
