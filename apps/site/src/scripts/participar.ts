/** O que diz quem está na praia: lê, mostra e deixa responder. Desligado enquanto `data-relatos` estiver vazio. */
import { tr } from "@acores/core/lang";
import { KINDS, REPORTS, current, shownAs, type ReportCount, type ReportKind, type Reports } from "@acores/core/reports";
import { azoresTime } from "@acores/core/time";
import { el } from "./dom.ts";

const url = document.querySelector<HTMLElement>(".app")!.dataset.relatos ?? "";
export const joining = url !== "";
/** null: não conseguimos ler. */
let reports: Reports | null = null;
/** O que esta pessoa respondeu, para lhe mostrar o que está escolhido e a deixar mudar. */
const mine = new Map<string, string>();
let opened: string | null = null;

const KEY = "quem";
let id = "";
function who(): string {
  if (id) return id;
  try { id = localStorage.getItem(KEY) ?? ""; } catch { /* sem armazenamento, vale só para esta visita */ }
  if (!/^[0-9a-f-]{36}$/.test(id)) {
    const b = crypto.getRandomValues(new Uint8Array(16)), h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    try { localStorage.setItem(KEY, id); } catch { /* idem */ }
  }
  return id;
}

export async function loadReports() {
  if (!joining) return;
  try {
    const res = await fetch(url), body = await res.json();
    if (!res.ok || typeof body?.praias !== "object") throw 0;
    reports = body;
  } catch { reports = null; }
}

const ART = {
  caravelas: '<path d="M4 12.5C6 5.5 13.5 3.5 20 9.5c-1.6 2.6-3.4 3.4-6 3.4Z" fill="currentColor" fill-opacity=".35"/><path d="M7 13c-1.6 2.4 1.4 4-.4 7.6M10.6 13c-1.4 2.6 1.4 4.4 0 8M14 13c-1.2 2 1.2 3.6 0 6.4"/>',
  bandeira: '<path d="M6 21V3.6"/><path d="M6 4.4c4-2 7.4 2 12.5 0v8.400c-5.1 2-8.5-2-12.5 0Z" fill="var(--bandeira, none)"/>',
  mar: '<path d="M2.5 9.500q3-4 6 0t6 0 6 0M2.5 15.500q3-4 6 0t6 0 6 0"/>',
  gente: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M2.5 19.500c0-7 11-7 11 0M14.5 14.600c3.5-1.3 7 .9 7 4.9"/>',
} satisfies Record<ReportKind, string>;
const art = (kind: ReportKind, value?: string) => {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${value ? ` data-valor="${value}"` : ""}>${ART[kind]}</svg>`;
  return t.content.firstChild as SVGElement;
};
const people = (r: ReportCount) => (r.pessoas === 1 ? tr(`segundo 1 pessoa, às ${azoresTime(r.ultimo)}`, `according to 1 person, at ${azoresTime(r.ultimo)}`) : tr(`segundo ${r.pessoas} pessoas, a última às ${azoresTime(r.ultimo)}`, `according to ${r.pessoas} people, the last at ${azoresTime(r.ultimo)}`));

/** Na lista das praias só cabe o que mais importa: caravelas vistas e a bandeira. */
export function reportTag(beach: string, now: number): HTMLElement | null {
  const said = reports?.praias[beach], seen = current(said?.caravelas, "caravelas", now)[0], flag = current(said?.bandeira, "bandeira", now)[0];
  const parts = [seen && seen.valor !== "nenhuma" && (["caravelas", seen] as const), flag && flag.valor !== "sem" && (["bandeira", flag] as const)].filter((x) => !!x);
  return parts.length ? el("small", { class: "dito" }, ...parts.map(([k, r]) => el("span", {}, art(k, r.valor), `${shownAs(k, r)}, ${people(r)}`))) : null;
}

export function createReports(beach: string): HTMLElement {
  const list = el("ul", { class: "relatos" }), status = el("p", { class: "resposta", role: "status" }), form = el("div", { class: "perguntas", id: "perguntas" });
  const toggle = el("button", { type: "button", class: "dizer", "aria-controls": "perguntas" });
  const box = el("div", { class: "bloco participar" }, el("h3", {}, tr("O que diz quem está na praia", "What people at the beach say")), list, toggle, form, status);

  function paint() {
    const now = Date.now(), said = reports?.praias[beach];
    const rows = KINDS.flatMap((k) => current(said?.[k], k, now).map((r) => el("li", {}, art(k, r.valor), el("span", {}, el("strong", {}, shownAs(k, r)), el("small", {}, people(r))))));
    list.replaceChildren(...(rows.length ? rows : [el("li", { class: "vazio" }, reports ? tr("Ninguém disse nada nas últimas horas.", "Nobody has said anything in the last few hours.") : tr("Não conseguimos ler o que as pessoas disseram.", "We could not read what people said."))]));
    const open = opened === beach;
    toggle.textContent = open ? tr("Fechar", "Close") : tr("Estás na praia? Diz o que vês", "At the beach? Tell us what you see");
    toggle.setAttribute("aria-expanded", String(open));
    form.hidden = !open;
    for (const b of form.querySelectorAll<HTMLElement>("button")) b.setAttribute("aria-pressed", String(mine.get(`${beach}|${b.dataset.tipo}`) === b.dataset.valor));
  }
  async function send(kind: ReportKind, value: string) {
    const key = `${beach}|${kind}`, before = mine.get(key), next = before === value ? null : value;
    if (next) mine.set(key, next); else mine.delete(key);
    status.textContent = tr("A enviar…", "Sending…");
    paint();
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ praia: beach, tipo: kind, valor: next, quem: who() }) });
      if (!res.ok) throw res.status;
      const fresh = (await res.json()) as Reports;
      reports = { agora: fresh.agora, praias: { ...reports?.praias, [beach]: fresh.praias[beach] ?? {} } };
      status.textContent = next ? tr("Obrigado, já está à vista de todos. Se mudar, toca noutra resposta.", "Thank you, everyone can see it now. If things change, tap another answer.") : tr("Retirámos a tua resposta.", "Your answer was removed.");
    } catch (e) {
      if (before) mine.set(key, before); else mine.delete(key);
      status.textContent = e === 429 ? tr("Já há muitas respostas desta ligação. Tenta mais tarde.", "There are already many answers from this connection. Try later.") : tr("Não conseguimos guardar a tua resposta. Tenta outra vez.", "We could not save your answer. Try again.");
    }
    paint();
  }
  toggle.addEventListener("click", () => { opened = opened === beach ? null : beach; status.textContent = ""; paint(); });
  form.append(...KINDS.map((k) => el("fieldset", {}, el("legend", {}, REPORTS[k].question),
    ...Object.entries(REPORTS[k].values).map(([value, [answer]]) => {
      const b = el("button", { type: "button", "data-tipo": k, "data-valor": value }, k === "bandeira" && value !== "sem" && art(k, value), answer);
      b.addEventListener("click", () => void send(k, value));
      return b;
    }))),
    el("p", { class: "nota" }, tr("Responde só se estiveres lá agora. Não pedimos nome nem localização: guardamos a resposta, a hora e dois códigos cifrados, para não contar a mesma pessoa duas vezes, e apagamos tudo ao fim de um dia.", "Answer only if you are there now. We don't ask for your name or location: we keep the answer, the time and two encrypted codes, so we don't count the same person twice, and we delete everything after a day.")));
  paint();
  return box;
}
