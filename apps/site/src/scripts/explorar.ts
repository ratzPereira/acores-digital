import season from "../data/epoca.json";
import { ROOT, tr } from "@acores/core/lang";
import { updateDestinations } from "./navegacao";
import type { Point } from "@acores/core/islands";
import { HAS, openOn } from "@acores/core/outings";
import { azoresDay, feastsFor } from "@acores/core/calendar";
import { lasts } from "@acores/core/trails";
import { catalog, categories, kinds, refinements, types, grades, beachTypes, findPlaces, toggleOption, type Place, type Kind } from "../data/explorar";
import { defaults, quantity, relax, setupFilters } from "./filtros";
import { trailNotice, watchTrails } from "./estado-trilhos";
import boxes from "../data/ilhas.json";
import { byPlace, credits, photoPath } from "./fotografias";
import { decimal, el, named, period } from "./dom";

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const select = (id: string) => get<HTMLSelectElement>(id);
const search = get<HTMLInputElement>("pesquisa"), island = select("ilha");
const list = get("lista"), near = get("perto"), favs = get("favoritos"), reset = get("limpar"), more = get("mais");
const panel = get("painel"), card = get("ficha"), dialog = get<HTMLDialogElement>("local");
const removed = get("removido");
const storyFor = (p: Place) => get<HTMLTemplateElement>(`historia-${p.key}`);
const viewer = get<HTMLDialogElement>("fotografia"), expand = get("ampliar"), toggle = get("alternar");
const aerialLabel = tr("Vista aérea", "Aerial view");
const narrow = matchMedia("(max-width: 54rem)");
const storageKey = "na-ilha-favoritos";
const pageSize = 24;
const tmp = tr("Neste navegador, os favoritos só ficam até fechares esta página.", "In this browser favourites only last until you leave this page.");
function readSaved(): Set<string> {
  try {
    const keys: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return new Set(catalog.filter(p => Array.isArray(keys) && keys.includes(p.key)).map(p => p.key));
  } catch { get("aviso-memoria").textContent = tmp; return new Set(); }
}
let saved = readSaved(), savedOnly = false, origin: Point | null = null, pending = false, request = 0;
let filters = defaults(), limit = pageSize, selected = "";
const current = () => ({ ...filters, query: search.value, island: island.value, ...(savedOnly && { saved }), origin });
const filterSheet = setupFilters(current, next => { filters = next; draw(); });
let results: ReturnType<typeof findPlaces> = [];
const pressed = (b: HTMLElement, state: boolean) => b.setAttribute("aria-pressed", String(state));
const setOption = (s: HTMLSelectElement, value: string | null) => { if (value && [...s.options].some(o => o.value === value)) s.value = value; };
const icon = (id: string) => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"), use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + id);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
};
const distanceText = (km: number | null) => km === null ? "" : km < 1 ? `${Math.round(km * 1000)} m` : `${decimal(km)} km`;
function saveFavourites() {
  try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
  catch { get("aviso-memoria").textContent = tmp; }
  get("quantos").textContent = String(saved.size);
}
function syncHearts(p: Place) {
  for (const button of document.querySelectorAll<HTMLElement>(".guardar")) if (button.dataset.key === p.key) markHeart(button, p);
}
function offerUndo(p: Place, inCard: boolean) {
  const focusHeart = () => {
    const buttons = (inCard && (!narrow.matches || dialog.open) ? card : list).querySelectorAll<HTMLElement>(".guardar");
    const target = Array.from(buttons).find(b => b.dataset.key === p.key);
    (target ?? (dialog.open ? get("fechar") : favs)).focus({preventScroll:true});
  };
  (dialog.open ? dialog : panel.parentElement!).append(removed);
  removed.hidden = false;
  removed.querySelector("span")!.textContent = tr(`${p.item.nome} saiu dos favoritos.`, `${p.item.nome} removed from favourites.`);
  get("desfazer").onclick = () => {
    removed.hidden = true;
    saved.add(p.key);
    saveFavourites();
    if (savedOnly) { selected = p.key; draw(false); }
    else syncHearts(p);
    focusHeart();
  };
  get("dispensar").onclick = () => { removed.hidden = true; focusHeart(); };
}
function heart(p: Place) {
  const b = el("button", { class: "guardar", type: "button", "data-key": p.key }, icon("heart"));
  markHeart(b, p);
  b.addEventListener("click", (event) => {
    const inCard = card.contains(b);
    const index = results.findIndex(r => r.p.key === p.key);
    const removing = saved.delete(p.key);
    if (!removing) saved.add(p.key);
    saveFavourites();
    removed.hidden = true;
    if (savedOnly) {
      selected = results[index + 1]?.p.key ?? results[index - 1]?.p.key ?? "";
      draw(false);
      if (!results.length) favs.focus();
      else (inCard ? card.querySelector<HTMLElement>(".guardar") : list.querySelector<HTMLElement>('[aria-current] + .guardar'))?.focus();
    } else syncHearts(p);
    if (removing) {
      offerUndo(p, inCard);
      if (event.detail === 0 || (inCard && savedOnly && !results.length)) get("desfazer").focus({preventScroll: true});
    }
  });
  return b;
}
function markHeart(b: HTMLElement, p: Place) {
  const has = saved.has(p.key);
  pressed(b, has);
  const title = has ? tr("Retirar dos favoritos", "Remove from favourites") : tr("Guardar nos favoritos", "Add to favourites");
  b.title = title;
  b.setAttribute("aria-label", `${title} — ${p.item.nome}, ${p.islandName}`);
}

function info(p: Place) {
  switch (p.kind) {
    case "trilho": return [p.item.grau && grades[p.item.grau], decimal(p.item.km) + " km", p.item.minutos ? lasts(p.item.minutos) : p.item.etapas && tr(`${p.item.etapas} etapas`, `${p.item.etapas} stages`)];
    case "praia": return [beachTypes[p.item.tipo], p.item.concelho];
    case "parque": return p.item.tem.map(k => HAS[k]);
    case "miradouro": return [tr(`${p.item.alt} m de altitude`, `${p.item.alt} m above sea level`)];
  }
}
function details(p: Place) {
  switch (p.kind) {
    case "praia": return tr(`Época balnear de ${season.year}, `, `${season.year} bathing season, `) + period(p.item.epoca) + "." +
      (p.item.aproximado ? tr(" Localização aproximada.", " Approximate location.") : "");
    case "trilho": return [p.item.codigo, refinements.trilho[p.item.forma], tr("O ponto marca o início do trilho.", "The pin marks the trailhead.")].join(" · ");
    case "miradouro": return tr("Consulta a estimativa de nuvens na página de hoje da ilha.", "Check the cloud estimate on the island’s Today page.");
    case "parque": {
      const now = Date.now(), day = azoresDay(now);
      const holiday = feastsFor(p.island, now, 2).some(f => f.dia === day && !f.costuma && (f.tipo === "nacional" || f.tipo === "regional"));
      const time = openOn(p.item.horas, day, holiday);
      switch (time.kind) {
        case "sempre": return tr("Sempre aberto.", "Always open.");
        case "horas": return tr(`Hoje, das ${time.from} às ${time.to}. Em feriados o horário pode mudar.`, `Today, ${time.from} to ${time.to}. Holiday hours may vary.`);
        case "encerrado": return tr("Encerrado hoje.", "Closed today.");
        case "militar": return tr("Horário definido pelo quartel.", "Hours set by the barracks.");
        default: return tr("Horário por confirmar.", "Opening hours unconfirmed.");
      }
    }
  }
}

// A fotografia só substitui a carta depois de carregar. Sem rede a carta continua utilizável.
function showMedia(p: Place) {
  const { lat, lon, nome } = p.item;
  const photo = byPlace[p.key];
  const caption = get("legenda");
  function display(mode: "island" | "photo" | "map") {
    const visible = mode === "photo";
    card.classList.toggle("com-foto", visible);
    expand.hidden = !visible;
    toggle.hidden = mode === "island";
    caption.replaceChildren(el("span", named(), p.islandName));
    if (visible && photo) {
      const byline = el("button", {type:"button", "aria-haspopup":"dialog", title: tr("Ver créditos", "View credits")},
        icon("camera"), el("span", {}, typeof photo.id === "string" ? aerialLabel + " · IDEiA" : photo.credito.split(/ from | \/ www\./)[0]));
      byline.addEventListener("click", () => expand.click());
      caption.append(el("small", {class:"arquivo"}, tr("Imagem de arquivo", "Archive image")), byline);
      toggle.replaceChildren(el("span", {}, tr("Mapa", "Map")));
    } else {
      caption.append(el("small", {}, `${lat.toFixed(4)}° N   ${Math.abs(lon).toFixed(4)}° ${tr("O", "W")}`));
      if (mode === "map" && photo) toggle.replaceChildren(el("img", {src:photoPath(photo.id), alt:""}), el("span", {}, tr("Foto", "Photo")));
    }
  }
  const previous = expand.querySelector("img");
  if (previous?.dataset.key === p.key && previous.naturalWidth) return;
  previous?.remove();
  display("island");
  if (!photo || (narrow.matches && !dialog.open && !viewer.open)) return;
  const img = new Image();
  img.dataset.key = p.key;
  const aerial = typeof photo.id === "string";
  img.alt = storyFor(p)?.dataset.alt ?? tr(photo.alt, (aerial ? "Aerial view, 2024. " : "") + `${nome}, ${p.islandName}`);
  img.onload = () => {
    if (img.parentNode !== expand) return;
    display("photo");
    if (viewer.open) present();
  };
  img.onerror = () => {
    if (img.parentNode !== expand) return;
    img.remove();
    viewer.close();
  };
  expand.prepend(img);
  img.src = photoPath(photo.id);
  toggle.onclick = () => display(expand.hidden ? "photo" : "map");
  function present() {
    if (!photo) return;
    get("imagem-inteira").replaceChildren(img.cloneNode());
    get("titulo-foto").textContent = `${nome}, ${p.islandName}`;
    const photos = withPhotos();
    get("passos-foto").hidden = photos.length < 2;
    get("numero-foto").textContent = `${photos.findIndex(r => r.p.key === p.key) + 1} / ${photos.length}`;
    get("creditos").replaceChildren(...credits(photo));
    if (!viewer.open) viewer.showModal();
  }
  expand.onclick = present;
}
const withPhotos = () => results.filter(r => byPlace[r.p.key]);
function nextPhoto(step: number) {
  const rows = withPhotos();
  if (rows.length < 2) return;
  const index = rows.findIndex(r => r.p.key === selected);
  selected = rows[(index + step + rows.length) % rows.length]!.p.key;
  if (results.findIndex(r => r.p.key === selected) >= limit) draw(false);
  else { showPlace(); remember(); }
}
get("foto-anterior").addEventListener("click", () => nextPhoto(-1));
get("foto-seguinte").addEventListener("click", () => nextPhoto(1));
viewer.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    nextPhoto(e.key === "ArrowLeft" ? -1 : 1);
  }
});
let start: Touch | undefined;
viewer.addEventListener("touchstart", e => { start = e.touches.length === 1 ? e.touches[0] : undefined; }, {passive:true});
viewer.addEventListener("touchend", e => {
  const end = e.changedTouches[0];
  if (!start || !end || (window.visualViewport?.scale ?? 1) > 1) return;
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(50, Math.abs(end.clientY - start.clientY) * 2)) nextPhoto(dx < 0 ? 1 : -1);
  start = undefined;
});
get("fechar-foto").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener("close", () => {
  get("imagem-inteira").replaceChildren();
  if (!dialog.open) list.querySelector("[aria-current]")?.scrollIntoView({block:"nearest"});
});

function share(p: Place) {
  const button = el("button", {type:"button", class:"partilhar"}, tr("Partilhar", "Share"));
  button.onclick = async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = new URLSearchParams({ ilha:p.island, local:p.key }).toString();
    try {
      if (navigator.share) await navigator.share({ title:p.item.nome, url:url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        button.textContent = tr("Link copiado", "Link copied");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const link = el("input", {value:url.href, readonly:"", "aria-label":tr("Copiar ligação", "Copy link")}) as HTMLInputElement;
      button.replaceWith(link); link.select();
    }
  };
  return button;
}

function showPlace() {
  const index = results.findIndex(r => r.p.key === selected), row = results[index];
  panel.hidden = !row;
  if (!row) { viewer.close(); if (dialog.open) dismiss(); return; }
  const { p, km } = row, { lat, lon, nome, id } = p.item;
  card.dataset.kind = p.kind;
  const box = boxes[p.island], land = get("terra");
  const x = 100 * (lon - box.w) / (box.e - box.w), y = 100 * (box.n - lat) / (box.n - box.s);
  land.style.setProperty("--ratio", String(box.width / box.height));
  if (land.dataset.id !== p.island) {
    land.dataset.id = p.island;
    land.replaceChildren(el("img", { alt: "", src: `/ilhas/${p.island}-640.avif`, draggable: "false" }),
      el("span", { id: "pino", "aria-hidden": "true" }));
  }
  const pin = get("pino");
  pin.style.left = x + "%"; pin.style.top = y + "%";
  pin.replaceChildren(icon(p.kind));
  showMedia(p);
  const path = p.kind === "praia" ? `/${p.island}/${id}` : p.kind === "trilho" ? `/${p.island}/trilhos/${id}` :
    `/hoje/${p.island}#${p.kind}-${id}`;
  const label = { praia: tr("Ver praia", "View beach"), trilho: tr("Ver percurso", "View trail"),
    parque: tr("Ver parque", "View picnic area"), miradouro: tr("Ver miradouro", "View viewpoint") }[p.kind];
  get("texto").replaceChildren(
    el("p", { class: "especie" }, types[p.kind], km != null && " · " + distanceText(km)),
    el("h2", { id: "nome-local", ...named() }, nome),
    el("p", { class: "dados-chave" }, info(p).filter(Boolean).join(" · ")),
    el("p", { class: "nota" }, details(p)),
    ...(p.kind === "trilho" ? [trailNotice(p.item.codigo, true)] : []),
    el("div", { class: "acoes" }, el("a", { class: "abrir", href: ROOT + path }, label),
      el("a", { href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`, rel: "noreferrer", target: "_blank" }, tr("Localização", "Location")), share(p), heart(p)));
  const story = storyFor(p);
  if (story) get("texto").append(story.content.cloneNode(true));
  for (const b of list.querySelectorAll<HTMLElement>(".escolher")) {
    if (b.dataset.key === selected) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  }
  get("anterior").parentElement!.hidden = results.length < 2;
}

function remember(push = false) {
  // O fragmento não é enviado ao servidor. Nunca inclui as coordenadas da pessoa.
  const state = new URLSearchParams();
  const local = dialog.open || (!narrow.matches && !origin) ? selected : "";
  for (const [k,v] of Object.entries({ ilha: island.value, tipo: filters.kind, filtro: filters.options.join(","), q: search.value, ordem: filters.alphabetical ? "az" : "", favoritos: savedOnly ? "1" : "", local }))
    if (v) state.set(k,v);
  const hash = state.size ? "#" + state.toString() : "";
  const entry = dialog.open ? { ficha: selected } : { lista: true };
  if (push) history.pushState(entry, "", location.pathname + hash);
  else history.replaceState(entry, "", location.pathname + hash);
  (get("idioma") as HTMLAnchorElement).hash = hash;
  updateDestinations(island.value);
}
let listScroll = 0;
function choose(key: string, push = true, thumb?: HTMLElement) {
  selected = key;
  const opening = narrow.matches && !dialog.open;
  if (opening) {
    listScroll = window.scrollY;
    removed.hidden = true;
    dialog.append(card);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  showPlace();
  remember(opening && push);
  if (opening && thumb && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
    const from = thumb.getBoundingClientRect(), to = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    dialog.animate([
      { transform: `translate(${x}px,${from.top - to.top}px) scale(${from.width / to.width})`, opacity: .6 },
      { transform: "none", opacity: 1 },
    ], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
}
function rowFor({ p, km }: typeof results[number]) {
  const { nome, lat, lon } = p.item, box = boxes[p.island];
  const map = () => el("span", { class: "mini", "aria-hidden": "true" }, el("img", { src: `/ilhas/${p.island}-320.avif`, alt: "" }),
    el("i", { style: `left:${100 * (lon-box.w)/(box.e-box.w)}%;top:${100 * (box.n-lat)/(box.n-box.s)}%` }));
  const thumb = el("span", { class: "amostra" });
  const photo = byPlace[p.key];
  if (photo) {
    const img = new Image();
    img.alt = "";
    img.loading = "lazy";
    img.onerror = () => thumb.replaceChildren(map());
    img.src = photoPath(photo.id, true);
    thumb.append(img);
    if (typeof photo.id === "string") thumb.append(el("small", {class:"aerea"}, aerialLabel));
  } else thumb.append(map());
  const detail = info(p).filter(Boolean).slice(0, p.kind === "trilho" ? 3 : 1).join(" · ");
  const button = el("button", { type: "button", class: "escolher", "data-key": p.key },
    thumb,
    el("span", { class: "descr" }, el("span", { class: "especie" }, icon(p.kind), types[p.kind], " · ", el("span", named(), p.islandName)),
      el("strong", named(), nome), el("span", { class: "extra" }, km !== null && el("b", {}, distanceText(km)), detail),
      p.kind === "trilho" && trailNotice(p.item.codigo)));
  button.addEventListener("click", () => choose(p.key, true, thumb));
  return el("li", { "data-kind": p.kind }, button, heart(p));
}
function draw(restart = true) {
  if (restart) { get("repor-pesquisa")?.remove(); limit = pageSize; selected = ""; removed.hidden = true; }
  results = findPlaces(current());
  const n = results.length, index = results.findIndex(r => r.p.key === selected);
  if (index < 0) selected = results[0]?.p.key ?? "";
  else limit = Math.max(limit, index + 1);
  list.replaceChildren(...results.slice(0, limit).map(rowFor));
  more.hidden = limit >= n;
  get("quantidade").replaceChildren(String(n), el("span", {}, quantity(n).slice(String(n).length)));
  reset.hidden = !(search.value || filters.kind || island.value || savedOnly || origin || pending || filters.alphabetical);
  const number = filters.options.length + Number(!!filters.radius) + Number(!origin && filters.alphabetical);
  get("filtros").querySelector("span")!.textContent = number ? String(number) : "";
  get("filtros").classList.toggle("ativo", number > 0);
  get("quantos").textContent = String(saved.size);
  pressed(favs, savedOnly); pressed(near, !!origin || pending);
  for (const b of get("categorias").querySelectorAll("button")) pressed(b, b.dataset.tipo === filters.kind);
  if (origin) {
    const message = get("aviso-geo");
    message.textContent = tr("Distância em linha reta. Nos trilhos, até ao início.", "Straight-line distance. For trails, to the start.");
    if (island.value) {
      const name = island.selectedOptions[0]!.text;
      message.append(el("span", {}, tr(` Ilha selecionada · ${name}. `, ` Only on ${name}. `)), action(tr("Ver todas as ilhas", "Show all islands"), () => { island.value = ""; draw(); }));
    }
  }
  const empty = get("vazio");
  empty.hidden = !!n;
  empty.textContent = savedOnly && !saved.size ? tr("Ainda não tens favoritos. Toca no coração junto de um local para o guardares.", "You have no favourites yet. Tap the heart beside a place to save it.") :
    tr("Não encontrámos locais. Experimenta outro nome ou limpa os filtros.", "No places found. Try a different name or clear the filters.");
  if (!n && savedOnly && saved.size) {
    const count = findPlaces({saved, island:island.value}).length;
    const label = island.selectedOptions[0]?.text;
    empty.textContent = island.value && !count
      ? tr(`${label} · Não tens favoritos nesta ilha. `, `You have no favourites on ${label}. `)
      : tr("Os teus favoritos estão fora destes filtros. ", "Your favourites are outside these filters. ");
    empty.append(action(tr(`Ver favoritos (${saved.size})`, `Show favourites (${saved.size})`), () => {
      const previous = {filters: { ...filters }, island:island.value, query:search.value, origin};
      stopNear(); search.value = island.value = ""; filters = defaults(); draw();
      const back = action(tr("Repor pesquisa", "Restore search"), () => {
        filters = previous.filters; search.value = previous.query; island.value = previous.island;
        origin = previous.origin; draw();
      });
      list.before(back); back.id = "repor-pesquisa";
    }));
  } else if (!n && !savedOnly) {
    const suggestion = relax(current());
    if (suggestion) empty.append(action(suggestion.text, () => { filters.options = suggestion.options; draw(); }));
  }
  showPlace(); remember();
}

function action(label: string, run: () => void) {
  const b = el("button", {type:"button",class:"resolver"}, label);
  b.onclick = () => { run(); get("quantidade").focus({preventScroll:true}); };
  return b;
}
function setKind(value: Kind | "") {
  filters.kind = value;
  filters.options = [];
}
function stopNear() {
  request++; origin = null; pending = false; filters.radius = 0; get("aviso-geo").textContent = "";
}
near.addEventListener("click", () => {
  if (pending || origin) { stopNear(); draw(); return; }
  const message = get("aviso-geo"), token = ++request;
  function failed(reason?: GeolocationPositionError) {
    if (token !== request) return;
    stopNear();
    message.textContent = reason?.code === 1 ? tr("A localização está bloqueada. Permite o acesso no navegador ou escolhe uma ilha.", "Location is blocked. Allow access in your browser or choose an island.") :
      tr("Não conseguimos obter a tua localização. Tenta novamente ou escolhe uma ilha.", "Location unavailable. Try again or choose an island.");
    draw(false);
  }
  if (!navigator.geolocation) { failed(); return; }
  pending = true;
  pressed(near, true);
  message.textContent = tr("A localizar… A posição fica só neste dispositivo. Toca de novo para cancelar.", "Locating… Your position stays on this device. Tap again to cancel.");
  navigator.geolocation.getCurrentPosition(({coords}) => {
    if (token !== request) return;
    origin = { lat: coords.latitude, lon: coords.longitude };
    pending = false;
    draw();
  }, failed, { timeout: 12000, maximumAge: 60000 });
});
for (const k of ["", ...kinds] as const) {
  const b = el("button", { type: "button", "data-tipo": k }, icon(k || "todos"), k ? categories[k] : tr("Tudo","All"));
  b.addEventListener("click", () => { setKind(k); draw(); });
  get("categorias").append(b);
}
function restore() {
  const params = new URLSearchParams(location.hash.slice(1));
  stopNear(); viewer.close(); dialog.close(); filterSheet.close();
  limit = pageSize;
  const target = params.get("local") ?? "";
  const alreadyOpen = !!history.state?.ficha;
  selected = target;
  savedOnly = params.has("favoritos");
  search.value = (params.get("q") ?? "").slice(0,120);
  island.value = "";
  setOption(island, params.get("ilha"));
  filters = defaults();
  const kind = kinds.find(k => k === params.get("tipo"));
  if (kind) {
    setKind(kind);
    for (const key of new Set(params.get("filtro")?.split(","))) filters.options = toggleOption(kind, filters.options, key);
  }
  filters.alphabetical = params.get("ordem") === "az";
  if (target && catalog.some(p => p.key === target) && !findPlaces(current()).some(r => r.p.key === target)) {
    // Uma ficha enviada por outra pessoa pode não pertencer aos favoritos locais.
    savedOnly = false; filters = defaults(); search.value = ""; island.value = target.split("/")[0]!;
  }
  draw(false);
  if (target && target === selected && narrow.matches) choose(target, !alreadyOpen);
}
search.addEventListener("input", () => draw());
island.addEventListener("change", () => draw());
favs.addEventListener("click", () => { savedOnly = !savedOnly; draw(); });
reset.addEventListener("click", () => {
  stopNear(); search.value = island.value = ""; filters = defaults(); savedOnly = false; draw(); search.focus();
});
more.addEventListener("click", () => {
  const start = limit;
  limit += pageSize;
  list.append(...results.slice(start, limit).map(rowFor));
  more.hidden = limit >= results.length;
  list.children[start]?.querySelector("button")?.focus({ preventScroll: true });
});
for (const [id,delta] of [["anterior",-1],["seguinte",1]] as const) get(id).addEventListener("click", () => {
  const i = results.findIndex(r => r.p.key === selected);
  const next = (i + delta + results.length) % results.length;
  selected = results[next]!.p.key;
  draw(false);
  if (!dialog.open) list.querySelector("[aria-current]")?.scrollIntoView({ block:"nearest" });
});
function dismiss() {
  if (history.state?.ficha) history.back();
  else { dialog.close(); remember(); }
}
get("fechar").addEventListener("click", dismiss);
dialog.addEventListener("click", e => {
  if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dismiss();
});
dialog.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  panel.append(card);
  if (dialog.contains(removed)) panel.parentElement!.append(removed);
  const row = list.querySelector<HTMLElement>("[aria-current]");
  if (narrow.matches) {
    window.scrollTo(0, listScroll);
    (row ?? favs).focus({ preventScroll:true });
    row?.scrollIntoView({block:"nearest"});
  }
});
narrow.addEventListener("change", () => {
  if (!narrow.matches) { dialog.close(); showPlace(); }
  remember();
});
window.addEventListener("storage", (e) => {
  if (e.key === storageKey || e.key === null) { removed.hidden = true; saved = readSaved(); draw(false); }
});
window.addEventListener("popstate", event => {
  if (event.state?.lista && dialog.open) {
    viewer.close(); dialog.close(); remember();
  } else if (event.state?.ficha && results.some(r => r.p.key === event.state.ficha)) {
    choose(event.state.ficha, false);
  } else restore();
});
watchTrails(document.querySelector<HTMLElement>(".explorar")!.dataset.url!);
restore();
