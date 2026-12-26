import type { Felt } from "@acores/core";
import { ISLANDS } from "@acores/core/islands";
import { el } from "./dom.ts";
import { collected, feltItem, type File } from "./sentidos.ts";

const box = document.querySelector<HTMLElement>("#sentidos")!;
const select = box.querySelector("select")!, list = box.querySelector("ol")!, status = box.querySelector("#estado")!, source = box.querySelector("#recolha")!;
let file: File<Felt> | null = null;
const names = (ids: string[]) => new Intl.ListFormat("pt-PT").format(ISLANDS.filter((i) => ids.includes(i.id)).map((i) => i.name));

function render() {
  if (!file) {
    status.replaceChildren("Não conseguimos ler os comunicados. Vê na ", el("a", { href: "https://www.prociv.azores.gov.pt/alertas" }, "Proteção Civil"), ".");
    return;
  }
  const rows = file.data.filter((f) => !select.value || f.islands.includes(select.value as Felt["islands"][number]));
  const first = file.data.at(-1), since = first && new Intl.DateTimeFormat("pt-PT", { timeZone: "Atlantic/Azores", day: "numeric", month: "long", year: "numeric" }).format(new Date(first.time));
  status.textContent = !rows.length ? `Nenhum comunicado${select.value ? " para esta ilha" : ""}${since ? ` desde ${since}` : ""}.` : `${rows.length === 1 ? "Um sismo sentido" : `${rows.length} sismos sentidos`} desde ${since}.`;
  list.replaceChildren(...rows.map((f) => {
    const li = feltItem(f);
    li.append(el("p", {}, el("em", {}, names(f.islands)), f.text.replace(/ \(Escala de Mercalli Modificada\)/g, "")));
    return li;
  }));
  source.textContent = `Comunicados do CIVISA, publicados pela Proteção Civil dos Açores, ${collected(file, Date.now())}.`;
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
select.addEventListener("change", () => { history.replaceState(null, "", select.value ? `#${select.value}` : location.pathname); render(); });
void load();
setInterval(() => { if (!document.hidden) void load(); }, 5 * 60_000);
