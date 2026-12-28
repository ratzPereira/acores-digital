import { tr } from "@acores/core/lang";
import { categories, facets, findPlaces, kinds, refinements, toggleOption, type Kind, type Filter } from "../data/explorar";
import { el } from "./dom";

export type Options = { kind: Kind | ""; options: string[]; radius: number; alphabetical: boolean };
export const defaults = (): Options => ({kind:"", options:[], radius:0, alphabetical:false});
export const quantity = (n: number) => n === 1 ? tr("1 resultado", "1 result") : tr(`${n} resultados`, `${n} results`);

/** Propõe apenas uma alteração que de facto recupera resultados. */
export function relax(filter: Options & Filter) {
  const {kind, options} = filter;
  if (kind) for (const key of options) {
    const next = options.filter(v => v !== key);
    const n = findPlaces({...filter, options:next}).length;
    const label = refinements[kind][key];
    if (n) return {options:next, text:tr(`Retirar «${label}» · ${quantity(n)}`, `Remove “${label}” · ${quantity(n)}`)};
  }
  return null;
}

export function setupFilters(current: () => Options & Filter, commit: (next: Options) => void) {
  const sheet = document.querySelector<HTMLDialogElement>("#filtrar")!;
  const select = (id: string) => sheet.querySelector<HTMLSelectElement>("#" + id)!;
  const type = select("tipo-filtro"), radius = select("raio"), order = select("ordem");
  const groups = sheet.querySelector<HTMLElement>("#opcoes")!, hint = sheet.querySelector<HTMLElement>("#sugestao")!;
  const apply = sheet.querySelector<HTMLButtonElement>("#aplicar")!;
  type.append(new Option(tr("Tudo", "All"), ""), ...kinds.map(k => new Option(categories[k], k)));
  let draft = defaults();
  function preview() {
    const filter = {...current(), ...draft};
    const n = findPlaces(filter).length;
    for (const b of groups.querySelectorAll("button")) b.setAttribute("aria-pressed", String(draft.options.includes(b.value)));
    apply.textContent = n ? tr("Ver ", "Show ") + quantity(n) : quantity(0);
    apply.disabled = !n;
    hint.replaceChildren();
    if (n) return;
    const suggestion = relax(filter);
    if (!suggestion) {
      hint.textContent = tr("Experimenta outra combinação ou muda a ilha na lista.", "Try another combination or change the island in the list.");
      return;
    }
    const b = el("button", {type:"button"}, suggestion.text);
    b.onclick = () => { draft.options = suggestion.options; preview(); apply.focus(); };
    hint.append(b);
  }
  function show() {
    type.value = draft.kind;
    radius.value = draft.radius ? String(draft.radius) : "";
    order.value = draft.alphabetical ? "az" : "";
    const near = !!current().origin;
    document.getElementById("distancia")!.hidden = !near;
    document.getElementById("ordenacao")!.hidden = near;
    groups.replaceChildren();
    const kind = draft.kind;
    if (kind) for (const [title,values] of facets[kind]) {
      const row = el("div", {role:"group", "aria-label":title}, el("strong", {}, title));
      for (const key of values) {
        const b = el("button", { type:"button", value:key }, refinements[kind][key]);
        b.onclick = () => { draft.options = toggleOption(kind, draft.options, key); preview(); };
        row.append(b);
      }
      groups.append(row);
    }
    preview();
  }
  type.onchange = () => { draft.kind = type.value as Kind | ""; draft.options = []; show(); };
  radius.onchange = () => { draft.radius = Number(radius.value); preview(); };
  order.onchange = () => { draft.alphabetical = order.value === "az"; preview(); };
  document.getElementById("filtros")!.onclick = () => {
    const {kind,options,radius,alphabetical} = current();
    draft = {kind,options,radius,alphabetical};
    show(); sheet.showModal(); sheet.scrollTop = 0;
  };
  document.getElementById("repor")!.onclick = () => { draft = defaults(); show(); };
  document.getElementById("cancelar")!.onclick = () => sheet.close();
  apply.onclick = () => { sheet.close(); commit(draft); };
  sheet.onclick = e => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
  };
  return sheet;
}
