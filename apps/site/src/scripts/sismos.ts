import { EN, LOCALE, tr } from "@acores/core/lang";
import type { Felt } from "@acores/core";
import { ISLANDS } from "@acores/core/islands";
import { AZORES_TZ } from "@acores/core/time";
import { updateDestinations } from "./navegacao";
import { el } from "./dom.ts";
import { collected, feltItem, type File } from "./sentidos.ts";

const box = document.querySelector<HTMLElement>("#sentidos")!;
const select = box.querySelector("select")!, list = box.querySelector<HTMLElement>("#meses-sismos")!, status = box.querySelector("#estado")!, source = box.querySelector("#recolha")!;
const toggle = box.querySelector<HTMLButtonElement>("#abrir-meses")!;
const month = new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, month: "long", year: "numeric" });
function updateToggle() {
  const all = !list.querySelector("details:not([open])");
  toggle.textContent = all ? tr("Recolher todos", "Collapse all") : tr("Abrir todos", "Expand all");
}
toggle.onclick = () => {
  const open = !!list.querySelector("details:not([open])");
  list.querySelectorAll("details").forEach(d => d.open = open);
  updateToggle();
};
list.addEventListener("toggle", updateToggle, true);
let file: File<Felt> | null = null;
const names = (ids: string[]) => new Intl.ListFormat(LOCALE).format(ISLANDS.filter((i) => ids.includes(i.id)).map((i) => i.name));

function render(reset = false) {
  updateDestinations(select.value, ISLANDS.find(i => i.id === select.value)?.name);
  document.querySelectorAll<HTMLAnchorElement>(".topo [hreflang]").forEach(a => a.hash = select.value);
  if (!file) {
    status.replaceChildren(tr("Não conseguimos ler os comunicados. Vê na ", "We could not read the statements. See "), el("a", { href: "https://www.prociv.azores.gov.pt/alertas" }, tr("Proteção Civil", "Civil Protection")), ".");
    return;
  }
  const rows = file.data.filter((f) => !select.value || f.islands.includes(select.value as Felt["islands"][number]));
  const first = file.data.at(-1), since = first && new Intl.DateTimeFormat(LOCALE, { timeZone: "Atlantic/Azores", day: "numeric", month: "long", year: "numeric" }).format(new Date(first.time));
  status.textContent = !rows.length ? tr(`Nenhum comunicado${select.value ? " para esta ilha" : ""}${since ? ` desde ${since}` : ""}.`, `No statements${select.value ? " for this island" : ""}${since ? ` since ${since}` : ""}.`) : tr(`${rows.length === 1 ? "Um sismo sentido" : `${rows.length} sismos sentidos`} desde ${since}.`, `${rows.length === 1 ? "One earthquake" : `${rows.length} earthquakes`} felt since ${since}.`);
  const groups = new Map<string, HTMLElement[]>();
  for (const f of rows) {
    const key = month.format(new Date(f.time));
    if (!groups.has(key)) groups.set(key, []);
    const li = feltItem(f);
    li.append(el("p", {}, el("em", {}, names(f.islands)), el("span", EN ? { lang: "pt" } : {}, f.text.replace(/ \(Escala de Mercalli Modificada\)/g, ""))));
    groups.get(key)!.push(li);
  }
  const expanded = new Map<string, boolean>();
  if (!reset) list.querySelectorAll("details").forEach(d => expanded.set(d.dataset.month!, d.open));
  const focused = document.activeElement?.closest("details")?.dataset.month;
  list.replaceChildren(...Array.from(groups, ([key, items], i) => {
    const name = key[0]!.toUpperCase() + key.slice(1);
    const count = tr(items.length === 1 ? "1 sismo" : `${items.length} sismos`, items.length === 1 ? "1 earthquake" : `${items.length} earthquakes`);
    return el("details", { "data-month": key, ...((expanded.get(key) ?? i === 0) && { open: "" }) },
      el("summary", {}, el("strong", {}, name), el("span", {}, count)),
      el("ol", { class: "sentidos largo" }, ...items));
  }));
  if (focused) Array.from(list.querySelectorAll("details")).find(d => d.dataset.month === focused)?.querySelector("summary")?.focus({ preventScroll: true });
  toggle.hidden = groups.size < 2;
  updateToggle();
  source.textContent = tr(`Comunicados do CIVISA, publicados pela Proteção Civil dos Açores, ${collected(file, Date.now())}.`, `CIVISA statements in Portuguese, published by Azores Civil Protection, ${collected(file, Date.now())}.`);
}
async function load() {
  try {
    const res = await fetch(`${box.dataset.url}/felt.json`, { cache: "no-cache" }), body = await res.json();
    if (res.ok && Array.isArray(body?.data)) file = body;
  } catch { /* fica a leitura anterior */ }
  render();
}
const wanted = location.hash.slice(1);
if (ISLANDS.some((i) => i.id === wanted)) select.value = wanted;
select.addEventListener("change", () => { history.replaceState(null, "", select.value ? `#${select.value}` : location.pathname); render(true); });
void load();
setInterval(() => { if (!document.hidden) void load(); }, 5 * 60_000);
