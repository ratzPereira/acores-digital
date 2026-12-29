import { EN, ROOT, tr } from "@acores/core/lang";
import { azoresTime } from "@acores/core/time";
import { updateDestinations } from "./navegacao";
import type { DailyForecast, Felt, Hours, Now, Quake, Sea, TrailStatus, Warning } from "@acores/core";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { skyText, warningType, warningsFor, worstSea } from "@acores/core/view";
import { euros, fuelAt, fuelIsCurrent, monthName } from "@acores/core/useful";
import fuel from "../../../../content/combustiveis.json";
import boxes from "../data/ilhas.json";
import { COLOURS, ROUTE } from "../data/mapa";
import { HOME, WHOLE, createCamera, type View } from "./camara.ts";
import type { createScene, Item } from "./cena.ts";
import { clearMosaic, drawMosaic, metresAcross } from "./mosaico.ts";
import { loadReports } from "./participar.ts";
import { beachAt, beachList, createBeach, signals, type Beaches } from "./praia.ts";
import { TRAIL, clearTrails, createTrail, drawMinis, drawTrails, trailList, type Lines, type Trails } from "./trilho.ts";
import { TRAVEL, boundsOf, clearPlaces, createCrossing, crossingOf, drawCrossings, drawPlaces, from as leaving, islandsOf, shown, travelList } from "./viagem.ts";
import { features } from "@acores/core/features";
import type { Bullfight } from "@acores/core/touradas";
import { createWhere, fillWhere } from "./onde.ts";
import { alertsFor } from "./avisar.ts";
import { clearFeast, drawFeast, feastList, todayLine } from "./festa.ts";
import type { Slice } from "./corte.ts";
import { decimal, el } from "./dom.ts";
import { SPAN, daylight, hourLabel, hourStart, upcoming } from "./horas.ts";
import { LEVEL, NIGHT, capital, createPanel, warningIcon, weatherAt, type Data } from "./painel.ts";
import { clock, type File } from "./sentidos.ts";

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const app = $(".app"), map = $(".mapa"), world = $(".mundo"), sky = $<HTMLCanvasElement>(".ceu"), windy = $<HTMLCanvasElement>(".vento"), content = $(".conteudo");
const isIsland = (v: string | undefined): v is IslandId => (ROUTE as string[]).includes(v ?? "");
const nameOf = (id: IslandId) => ISLANDS.find((i) => i.id === id)!.name;
const nodes = new Map(ROUTE.map((id) => [id, $(`.ilha[data-id="${id}"]`)]));
const photos = new Map(ROUTE.map((id) => [id, $(`.foto[data-foto="${id}"]`)]));

const sheet = $<HTMLDialogElement>("#onde");
let data: Data = { now: null, hours: null, sea: null, warnings: null, forecast: null, quakes: null, felt: null, trails: null };
let loaded = false;
/** Hora dos dados guardados no aparelho, quando não há rede. */
let saved: string | null = null;
let open: IslandId | null = null;
/** Horas a partir de agora que o site está a mostrar. */
let offset = 0;
const memory = "na-ilha:previsao";
let selectedTime = 0;
// Guardar uma hora absoluta apenas durante a navegação no mesmo separador.
try {
  if (location.hash === "#previsao" || document.referrer.startsWith(location.origin + "/") ||
    (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)?.type === "back_forward") {
    const at = Number(sessionStorage.getItem(memory));
    if (at > Date.now() && at <= Date.now() + SPAN * 3_600_000) selectedTime = at;
  } else sessionStorage.removeItem(memory);
} catch { /* armazenamento opcional */ }
let slices: Record<string, Slice> | null = null;
let board: { nodes: HTMLElement[]; set(offset: number): void; stop(): void } | null = null;
let beaches: Beaches | null = null;
let trails: Trails | null = null;
const lines = new Map<IslandId, Lines>();
/** O sítio aberto dentro da ilha aberta: uma praia ("biscoitos"), um trilho ("trilhos/prc01ter") ou uma travessia ("viajar/horta-madalena"). */
let beach: string | null = null;
const TABS = ["tempo", "praias", "trilhos", "viajar", "festas"] as const;
let tab: (typeof TABS)[number] = "tempo";
const trailOf = (id: IslandId, b: string | null) => (b?.startsWith(TRAIL) ? trails?.[id]?.find((t) => TRAIL + t.id === b) ?? null : null);
let scene: Awaited<ReturnType<typeof createScene>> = null;
const items = ROUTE.map((id): Item => ({ coastUrl: `/ilhas/${id}-costa.webp`, weather: null, rect: { x: 0, y: 0, w: 0, h: 0 }, label: null }));
const pinOf = (id: IslandId, b: string) => nodes.get(id)!.querySelector<HTMLElement>(`.praia-ponto[data-praia="${b}"]`);

let settling = 0;
const camera = createCamera({
  map, world,
  onMove() {
    ROUTE.forEach((id, i) => {
      const n = nodes.get(id)!;
      const c = camera.toScreen(n.offsetLeft, n.offsetTop);
      const w = n.offsetWidth * camera.z, h = n.offsetHeight * camera.z;
      items[i]!.rect = { x: c.x - w / 2, y: c.y - h / 2, w, h };
      items[i]!.label = open ? null : { x: c.x, y: c.y + h / 2 + 24 };
    });
    if (open) for (const id of tab === "viajar" ? company(open) : [open]) sharpen(id);
    clearTimeout(settling);
    if (open) settling = window.setTimeout(mosaic, 140);
    // ao aproximar, o tempo afasta-se para se ver o terreno
    const deep = open ? camera.z / framing(open).z : 1;
    sky.style.opacity = String(Math.min(1, Math.max(0.3, 1.75 - 0.6 * deep)));
    app.classList.toggle("de-perto", deep > 2.1);
    scene?.moved();
  },
  // para lá do detalhe da fotografia só se veriam borrões: meio metro por píxel nas praias, pouco mais de um no resto
  limit: () => (open ? Math.max(aim().z, metresAcross(open) / (beach && !beach.includes("/") ? 0.5 : 1.2) / nodes.get(open)!.offsetWidth) : 60 * HOME),
  onGesture(direction) {
    if (open && beach) {
      if (direction === "afastar" && camera.z < diving(open, beach).z * 0.55) go(open);
      return;
    }
    if (open) {
      if (direction === "afastar" && camera.z < framing(open).z * 0.86) go(null);
      return;
    }
    if (direction === "afastar") return;
    // ao mergulhar, abre a ilha que já enche o ecrã
    const cx = map.clientWidth / 2, cy = map.clientHeight / 2;
    const i = items.findIndex(({ rect: r }) => Math.max(r.w / map.clientWidth, r.h / map.clientHeight) > 0.5
      && cx > r.x - r.w * 0.25 && cx < r.x + r.w * 1.25 && cy > r.y - r.h * 0.5 && cy < r.y + r.h * 1.5);
    if (i >= 0) go(ROUTE[i]!);
  },
});

/** Ao aproximar, troca para a fotografia inteira. */
function sharpen(id: IslandId) {
  const n = nodes.get(id)!;
  if (n.offsetWidth * camera.z * devicePixelRatio < 1400 || photos.get(id)!.querySelector(".detalhe")) return;
  const img = el("img", { class: "detalhe", alt: "", draggable: "false", src: `/ilhas/${id}-detalhe.avif` }) as HTMLImageElement;
  img.addEventListener("load", () => img.classList.add("pronta"), { once: true });
  photos.get(id)!.querySelector("picture")!.after(img);
}
/** Quando a câmara para, junta a fotografia aérea do que está à vista. Quem poupa dados fica com a imagem da ilha. */
function mosaic() {
  const id = open;
  if (!id || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const n = nodes.get(id)!, w = n.offsetWidth, h = n.offsetHeight, x = n.offsetLeft - w / 2, y = n.offsetTop - h / 2;
  const a = camera.toWorld(0, 0), b = camera.toWorld(map.clientWidth, map.clientHeight);
  drawMosaic(photos.get(id)!, id, beaches?.[id] ?? [], { x0: (a.x - x) / w, y0: (a.y - y) / h, x1: (b.x - x) / w, y1: (b.y - y) / h },
    (w * camera.z * Math.min(2, devicePixelRatio)) / metresAcross(id));
}
for (const [id, n] of nodes) for (const [on, events] of [[true, ["pointerenter", "focusin"]], [false, ["pointerleave", "focusout"]]] as const)
  for (const e of events) n.querySelector("a")!.addEventListener(e, () => photos.get(id)!.classList.toggle("acesa", on));
const tall = () => map.clientWidth <= map.clientHeight;
/** As ilhas que as linhas de barco à vista tocam, com a que está aberta. */
const company = (id: IslandId) => islandsOf(shown(id, beach, Date.now())).add(id);
/** Onde a câmara para em cada ilha: ao lado do texto ou por cima dele. */
function framing(id: IslandId): View {
  const n = nodes.get(id)!, W = map.clientWidth, H = map.clientHeight;
  const near = tab === "viajar" ? [...company(id)].map((i) => nodes.get(i)!) : [];
  if (near.length > 1) {
    // com barcos, as ilhas vizinhas também cabem
    const x0 = Math.min(...near.map((m) => m.offsetLeft - m.offsetWidth / 2)), x1 = Math.max(...near.map((m) => m.offsetLeft + m.offsetWidth / 2));
    const y0 = Math.min(...near.map((m) => m.offsetTop - m.offsetHeight / 2)), y1 = Math.max(...near.map((m) => m.offsetTop + m.offsetHeight / 2));
    return around(x0, x1, y0, y1, 0.84, 0.76);
  }
  const left = W <= 740 ? .49 : .41;
  const free = tall() ? { x: 0, y: 64, w: W, h: H * .46 - 94 } : { x: W * left, y: 76, w: W * (1-left), h: H - 98 };
  const z = Math.min((free.w * .8) / n.offsetWidth, Math.max(30, Math.min(free.h * .74, free.h - 98)) / n.offsetHeight);
  return camera.looking(n.offsetLeft, n.offsetTop, free.x + free.w / 2, free.y + free.h / 2, z);
}

/** Um retângulo do mapa inteiro na parte livre do ecrã. */
function around(x0: number, x1: number, y0: number, y1: number, kx: number, ky: number): View {
  const W = map.clientWidth, H = map.clientHeight, free = tall() ? { x: 0, y: H * 0.1, w: W, h: H * 0.34 } : { x: W * 0.41, y: H * 0.07, w: W * 0.59, h: H * 0.84 };
  return camera.looking((x0 + x1) / 2, (y0 + y1) / 2, free.x + free.w / 2, free.y + free.h / 2, Math.min((free.w * kx) / (x1 - x0), (free.h * ky) / (y1 - y0)));
}
/** Mergulho numa praia: quilómetro e meio de costa, para se verem o cais, as poças e o areal. */
function diving(id: IslandId, b: string): View {
  const trip = crossingOf(id, b);
  if (trip) {
    const r = boundsOf(trip, tall()), w = world.offsetWidth, h = world.offsetHeight, room = Math.max((r.x1 - r.x0) * w, (r.y1 - r.y0) * h) * 0.12;
    return around(r.x0 * w - room, r.x1 * w + room, r.y0 * h - room, r.y1 * h + room, 0.72, 0.8);
  }
  const n = nodes.get(id)!, pin = pinOf(id, b), W = map.clientWidth, H = map.clientHeight, box = boxes[id];
  if (!pin) return framing(id);
  const free = tall() ? { x: 0, y: 0, w: W, h: H * 0.46 } : { x: W * 0.41, y: 0, w: W * 0.59, h: H };
  const route = trailOf(id, b)?.caixa;
  if (route) {
    // o trilho inteiro à vista, com folga para se perceber onde está
    const [w, s, e, north] = route, across = ((e - w) / (box.e - box.w)) * n.offsetWidth, down = ((north - s) / (box.n - box.s)) * n.offsetHeight;
    const z = Math.min((free.w * 0.68) / across, (free.h * (tall() ? 0.55 : 0.68)) / down, (free.w / 2.2) * (((box.e - box.w) * 88) / n.offsetWidth));
    return camera.looking(n.offsetLeft - n.offsetWidth / 2 + (((w + e) / 2 - box.w) / (box.e - box.w)) * n.offsetWidth, n.offsetTop - n.offsetHeight / 2 + ((box.n - (north + s) / 2) / (box.n - box.s)) * n.offsetHeight,
      free.x + free.w / 2, free.y + free.h * (tall() ? 0.58 : 0.52), z);
  }
  const km = (box.e - box.w) * 111.32 * Math.cos((box.n * Math.PI) / 180);
  const z = (free.w / (tall() ? 1.1 : 1.6)) * (km / n.offsetWidth);
  return camera.looking(n.offsetLeft - n.offsetWidth / 2 + pin.offsetLeft, n.offsetTop - n.offsetHeight / 2 + pin.offsetTop, free.x + free.w / 2, free.y + free.h * 0.52, z);
}
const aim = (): View => (open ? (beach ? diving(open, beach) : framing(open)) : WHOLE);
const tripName = (id: IslandId) => { const c = crossingOf(id, beach), f = c && leaving(c, id); return f && `${f.start} → ${f.end}`; };
const titleOf = () => (beach && open ? tripName(open) ?? `${pinOf(open, beach)?.querySelector("span")?.textContent}, ${nameOf(open)}` : open ? nameOf(open) : null);

/** A mesma página na outra língua. */
function switchTongue() {
  const here = location.pathname.replace(/^\/en(?=\/|$)/, "");
  for (const link of document.querySelectorAll<HTMLAnchorElement>(".topo [hreflang]"))
    link.href = EN ? here || "/" : `/en${here === "/" ? "" : here}`;
}

const expandPanel = $("#alargar"), menu = $("#menu-site");
function coverMap() {
  scene?.cover(tall() && expandPanel.getAttribute("aria-expanded") === "true");
}
function expand(value: boolean) {
  expandPanel.setAttribute("aria-expanded", String(value));
  coverMap();
  expandPanel.setAttribute("aria-label", value ? tr("Recolher painel", "Collapse panel") : tr("Expandir painel", "Expand panel"));
}
expandPanel.addEventListener("click", () => expand(expandPanel.getAttribute("aria-expanded") !== "true"));
function show(id: IslandId | null, ms: number, b: string | null = null) {
  const hop = open !== null && id !== null && open !== id;
  if (b) tab = b.startsWith(TRAIL) ? "trilhos" : b.startsWith(TRAVEL) ? "viajar" : "praias";
  else if (id !== open) tab = "tempo";
  app.dataset.vista = tab;
  open = id;
  app.style.setProperty("--ilha", id ? COLOURS[id] : "#88e3d7");
  beach = id && b && (pinOf(id, b) || crossingOf(id, b)) ? b : null;
  switchTongue();
  expand(!!id && !beach && location.hash === "#previsao");
  updateDestinations(id, id ? nameOf(id) : "");
  app.classList.toggle("na-praia", beach !== null);
  app.classList.toggle("perto", id !== null);
  $(".painel").hidden = id === null;
  if (!id) { board?.stop(); board = null; }
  for (const [k, n] of nodes) {
    n.classList.toggle("aberta", k === id);
    photos.get(k)!.classList.toggle("aberta", k === id);
    if (k !== id) { clearTrails(n); clearPlaces(n); clearFeast(n); clearMosaic(photos.get(k)!); }
    n.querySelector("a")!.tabIndex = id === null ? 0 : -1;
    for (const p of n.querySelectorAll<HTMLElement>(".praia-ponto")) p.classList.toggle("aqui", k === id && p.dataset.praia === beach);
  }
  paintTravel();
  document.title = id ? `${titleOf()} · Na Ilha` : tr("Na Ilha · As nove ilhas dos Açores, agora", "Na Ilha · The nine islands of the Azores, right now");
  $("h1").textContent = id ? titleOf() : tr("As nove ilhas dos Açores, agora", "The nine islands of the Azores, right now");
  const to = aim();
  if (id) for (const x of photos.get(id)!.querySelectorAll<HTMLImageElement | HTMLSourceElement>("source, picture img"))
    x.sizes = `${Math.ceil(nodes.get(id)!.offsetWidth * to.z)}px`;
  content.scrollTop = 0;
  render();
  camera.fly(to, ms && beach ? 1100 : hop && ms ? 800 : ms);
}
function go(id: IslandId | null, b: string | null = null) {
  if (id === open && b === beach) return camera.fly(aim(), 400);
  const from = open, up = id !== null && id === open && beach !== null && !b;
  history.pushState(null, "", ROOT + (id ? (b ? `/${id}/${b}` : `/${id}`) : ROOT ? "" : "/"));
  show(id, up ? 800 : 500, b);
  if (id) content.focus({ preventScroll: true });
  else if (from) nodes.get(from)!.querySelector("a")!.focus({ preventScroll: true });
}
const fromUrl = (): [IslandId | null, string | null] => { const [, s, ...b] = location.pathname.replace(/^\/en(?=\/|$)/, "").replace(/\/$/, "").split("/"); return isIsland(s) ? [s, b.join("/") || null] : [null, null]; };

/* A minha ilha: só um atalho, nunca um redirecionamento. */
const KEY = "minha-ilha";
const mine = { get: () => { try { const v = localStorage.getItem(KEY) ?? ""; return isIsland(v) ? v : null; } catch { return null; } },
  set: (v: IslandId | null) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* sem armazenamento, fica por guardar */ } } };

/** Tudo o que muda com a hora escolhida, no mapa inteiro. */
function paint(now: number) {
  const active = new Map<IslandId, keyof typeof LEVEL>();
  ROUTE.forEach((id, i) => {
    const node = nodes.get(id)!;
    const { t, w: n, light, sea: coasts } = weatherAt(data, id, offset, now);
    if (id === (open ?? "terceira")) app.dataset.luz = light;
    const view = warningsFor(data.warnings, id, now, t);
    const top = view.kind === "ativos" ? view.active[0]! : null;
    if (top) active.set(id, top.level);
    const label = node.querySelector(".agora")!;
    const spoken = [n && skyText(n), view.kind === "ilegivel" ? tr("avisos por ler", "warnings could not be read") : top && tr(`aviso ${LEVEL[top.level][0]} de ${warningType(top.type)}`, `${LEVEL[top.level][0]} ${warningType(top.type)} warning`)].filter(Boolean);
    label.replaceChildren(...[top && warningIcon(top.level), n ? `${Math.round(n.temp)}°` : tr("sem dados", "no data"),
      spoken.length ? el("span", { class: "so-leitor" }, `, ${spoken.join(", ")}`) : null].filter((x) => x !== null));

    const seaFresh = data.sea && now < Date.parse(data.sea.staleAfter) ? data.sea.data : null;
    for (const point of node.querySelectorAll<HTMLElement>(".ponto")) {
      const c = seaFresh && coasts.find((x) => x.coast === point.dataset.costa);
      point.firstElementChild!.replaceChildren(...(c && c.height !== null
        ? [el("em", {}, tr(`Mar a ${c.coast}`, c.coast === "norte" ? "Sea, north" : "Sea, south")), `${decimal(c.height)} m${c.seaTemp === null ? "" : ` · ${Math.round(c.seaTemp)}°`}`] : []));
    }
    node.querySelectorAll(".sismo").forEach((x) => x.remove());
    const b = boxes[id];
    for (const q of data.quakes?.data ?? []) {
      if (q.nearest !== id || (q.magnitude ?? 0) < 3 || now - Date.parse(q.time) > 86_400_000) continue;
      const within = (v: number) => Math.min(1.35, Math.max(-0.35, v)) * 100;
      node.append(el("span", { class: "sismo", "aria-hidden": "true", style: `left:${within((q.lon - b.w) / (b.e - b.w))}%;top:${within((b.n - q.lat) / (b.n - b.s))}%` }));
    }
    items[i]!.weather = n && (!open || open === id) ? { cloud: n.cloud, rain: n.rain, wind: n.wind, windFromDeg: n.windDirDeg, thunder: n.code >= 95, wave: seaFresh && worstSea(seaFresh, id, t), night: NIGHT[light] } : null;
  });
  const any = warningsFor(data.warnings, "terceira", now, offset ? hourStart(now) + offset * 3_600_000 : now);
  const worst = (["red", "orange", "yellow"] as const).find((l) => [...active.values()].includes(l));
  app.classList.toggle("sem-rede", saved !== null);
  const hit = [...active].filter(([, l]) => l === worst), where = hit.length === 1 ? nameOf(hit[0]![0]) : tr(`${hit.length} ilhas`, `${hit.length} islands`);
  const latest = worst ? tr(`Aviso ${LEVEL[worst][0]} em ${where}.`, `${capital(LEVEL[worst][0])} warning on ${where}.`) : "";
  const text = any.kind === "ilegivel" ? tr("Não conseguimos ler os avisos do IPMA.", "We could not read the weather warnings.")
    : any.stale ? (latest
      ? tr(`Dados antigos. Última leitura às ${clock(any.fetchedAt, now)}. `, `Old data. Last checked at ${clock(any.fetchedAt, now)}. `) + latest
      : tr("Dados antigos. Avisos por confirmar.", "Old data. Warnings unconfirmed."))
    : latest || (offset ? tr("Sem avisos emitidos para esta hora.", "No warnings issued for this hour.") : tr("Sem avisos nas nove ilhas.", "No warnings on the nine islands."));
  $("#resumo").textContent = (saved ? tr(`Sem rede. Dados das ${clock(saved, now)}. `, `Offline. Data from ${clock(saved, now)}. `) : "") + text;
  document.documentElement.style.setProperty("--noite", String(items[ROUTE.indexOf(open ?? "terceira")]!.weather?.night === 1 ? 1 : app.dataset.luz === "crepusculo" ? 0.55 : 0));
  if (app.dataset.luz !== "dia") lights();
  if (open) { paintBeaches(open, now); void paintTrails(open); }
  scene?.refresh();
}
/** As luzes das povoações só se descarregam quando anoitece no mapa. */
function lights() {
  for (const [id, n] of photos) if ((!open || id === open) && !n.querySelector(".luzes")) n.querySelector("picture")!.after(el("img", { class: "luzes", alt: "", draggable: "false", src: `/ilhas/${id}-noite.avif` }));
}
function paintBeaches(id: IslandId, now: number) {
  const n = nodes.get(id)!;
  n.querySelectorAll(".sinais").forEach((x) => x.remove());
  for (const b of beaches?.[id] ?? []) {
    const pin = pinOf(id, b.id), at = beachAt(data, id, b, offset, now);
    if (!pin) continue;
    pin.dataset.nivel = String(at.level ?? "");
    if (b.id === beach) pin.append(signals(b, at, Math.min(210, map.clientWidth * (tall() ? 0.27 : 0.17)), Math.min(190, map.clientHeight * (tall() ? 0.1 : 0.24))));
  }
}
/** Os traçados só se descarregam quando alguém abre os trilhos dessa ilha. */
async function paintTrails(id: IslandId) {
  const n = nodes.get(id)!;
  if (tab !== "trilhos") return clearTrails(n);
  if (!lines.has(id)) {
    const got = await fetch(`/trilhos/${id}.json`).then((r) => (r.ok ? r.json() : null), () => null) as Lines | null;
    if (!got) return;
    const first = !lines.has(id);
    lines.set(id, got);
    if (open !== id || tab !== "trilhos") return;
    if (first && trailOf(id, beach)) render(); // a ficha já pode mostrar as subidas
  }
  if (trails?.[id] && !beach) drawMinis(content, trails[id], lines.get(id)!);
  if (trails?.[id]) drawTrails(n, data, trails[id], lines.get(id)!, trailOf(id, beach)?.id ?? null, Date.now());
}
/** As linhas de barco, as ilhas vizinhas e as paragens: só no separador Viajar. */
function paintTravel() {
  const on = tab === "viajar" ? open : null, near = on ? company(on) : null, layer = $(".mundo.nomes");
  drawCrossings(layer, on, beach, tall(), Date.now());
  for (const [id, n] of nodes) for (const x of [n, photos.get(id)!]) x.classList.toggle("vizinha", id !== open && !!near?.has(id));
  if (!open) return;
  if (on) void drawPlaces(nodes.get(on)!, on, () => open === on && tab === "viajar");
  else clearPlaces(nodes.get(open)!);
  if (tab === "festas") drawFeast(nodes.get(open)!, open, Date.now(), nodes.get(open)!.offsetWidth * aim().z);
  else clearFeast(nodes.get(open)!);
}
const time = $<HTMLInputElement>("#hora"), timeText = $("#hora-texto"), timeBox = $(".tempo");
function setupTime(now: number) {
  const list = upcoming(data.hours && now < Date.parse(data.hours.staleAfter) ? data.hours.data : null, "terceira", now);
  timeBox.hidden = !list.length;
  if (!list.length) { offset = 0; return; }
  const last = Math.min(SPAN, list.length - 1), sun = data.hours!.data.find((x) => x.island === "terceira")!.sun;
  offset = selectedTime ? Math.max(0, Math.round((selectedTime - hourStart(now)) / 3_600_000)) : 0;
  if (offset > last) offset = 0;
  time.max = String(last);
  time.style.setProperty("--dia", daylight(sun, hourStart(now), last, "#0A1E28", "#8FC3CB"));
  const jumps = [0, Math.round(last / 3), Math.round(last * 2 / 3), last];
  $("#marcas-mapa").replaceChildren(...Array.from(new Set(jumps), h => {
    const button = el("button", { type: "button", "data-h": String(h),
      "aria-label": h ? `+${h} h, ${hourLabel(Date.parse(list[h]!.time), h, now)}` : tr("Voltar a agora", "Back to now") },
      h ? `+${h} h` : tr("Agora", "Now"));
    button.onclick = () => setHour(h);
    return button;
  }));
  label(now);
}
function label(now: number) {
  const s = hourLabel(hourStart(now) + offset * 3_600_000, offset, now);
  time.value = String(offset);
  for (const jump of timeBox.querySelectorAll<HTMLElement>("[data-h]")) jump.setAttribute("aria-pressed", String(Number(jump.dataset.h) === offset));
  time.setAttribute("aria-valuetext", s);
  timeText.textContent = s;
  $("#abrir-hora span").textContent = offset ? azoresTime(new Date(hourStart(now) + offset * 3_600_000).toISOString()) : tr("Agora", "Now");
  $("#abrir-hora").setAttribute("aria-label", tr(`Hora do mapa, ${s}`, `Map time, ${s}`));
}
let queued = 0;
function setHour(h: number) {
  offset = h;
  selectedTime = h ? hourStart(Date.now()) + h * 3_600_000 : 0;
  try { sessionStorage.setItem(memory, String(selectedTime)); } catch { /* opcional */ }
  queued ||= requestAnimationFrame(() => { queued = 0; const now = Date.now(); paint(now); label(now); if (open) board?.set(offset); });
}
time.addEventListener("input", () => setHour(Number(time.value)));

function render() {
  const now = Date.now();
  if (loaded) { setupTime(now); paint(now); }
  const home = mine.get();
  if (sheet.open) fillWhere($("#onde-lista"), data, beaches ?? {}, trails ?? {}, home, offset, now);
  for (const link of document.querySelectorAll<HTMLAnchorElement>("#minha, #minha-menu")) {
    link.hidden = !home || home === open;
    if (home) {
      link.href = `${ROOT}/${home}`;
      link.dataset.ir = home;
      link.textContent = tr(`A minha ilha: ${nameOf(home)}`, `My island: ${nameOf(home)}`);
    }
  }
  const spot = open && beach ? beaches?.[open]?.find((b) => b.id === beach) : null;
  const trail = open ? trailOf(open, beach) : null, trip = open ? crossingOf(open, beach) : null;
  if (loaded && open && trail) {
    board?.stop();
    board = createTrail(data, open, trail, lines.get(open)?.trilhos[trail.id]?.perfil ?? null, now, setHour);
    content.replaceChildren(...board.nodes);
    board.set(offset);
  } else if (loaded && open && trip) {
    board?.stop();
    board = createCrossing(data, open, trip, now, setHour);
    content.replaceChildren(...board.nodes);
    board.set(offset);
  } else if (loaded && open && spot) {
    board?.stop();
    board = createBeach(data, open, spot, now, setHour);
    content.replaceChildren(...board.nodes);
    board.set(offset);
  } else if (loaded && open) {
    const id = open, k = ROUTE.indexOf(id);
    const save = el("button", { class: "guardar-ilha", type: "button", "aria-pressed": String(home === id),
      "aria-label": home === id ? tr("Retirar de A minha ilha", "Remove my island") : tr("Guardar como a minha ilha", "Save as my island") });
    save.title = save.getAttribute("aria-label")!;
    save.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.4 7 1-5.1 5 .9 7-5.9-3.3-6.2 3.3 1.1-7-5-5 7-1Z"/></svg>';
    const feedback = el("div", { class: "ilha-feedback", role: "status" });
    save.addEventListener("click", () => {
      const before = mine.get(), after = before === id ? null : id;
      mine.set(after);
      if (mine.get() !== after) {
        feedback.textContent = tr("Este navegador não permite guardar a ilha.", "This browser cannot save your island.");
        return;
      }
      render();
      const undo = el("button", { type: "button" }, tr("Desfazer", "Undo"));
      undo.onclick = () => { mine.set(before); render(); $(".guardar-ilha").focus({preventScroll:true}); };
      $(".ilha-feedback").append(after ? tr(`${nameOf(id)} é a tua ilha.`, `${nameOf(id)} is your island.`) : tr("Ilha removida.", "Island removed."), undo);
      $(".guardar-ilha").focus({preventScroll:true});
    });
    const next = (d: number) => { const t = ROUTE[(k + d + ROUTE.length) % ROUTE.length]!; return el("a", { href: `${ROOT}/${t}`, "data-ir": t }, d < 0 ? `← ${nameOf(t)}` : `${nameOf(t)} →`); };
    board?.stop();
    const main = createPanel(data, id, slices?.[id] ?? null, now, setHour), list = beachList(data, id, beaches?.[id] ?? []), where = createWhere(data, id, beaches?.[id] ?? [], trails?.[id] ?? []);
    const illustrate = () => {
      if (tab !== "praias" && tab !== "trilhos") return;
      if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
      const view = views[tab];
      void import("./galeria-ilha").then(({ addPhotos }) => addPhotos(view), () => { /* sem rede */ });
    };
    board = { nodes: main.nodes, stop: main.stop, set(o) {
      main.set(o);
      list.set(o, Date.now());
      where.set(o, Date.now());
      if (tab === "praias") illustrate();
    } };
    // cabeçalho e avisos ficam sempre; por baixo, uma vista de cada vez
    const [title, phrase, alerts, ...rest] = main.nodes as [HTMLElement, HTMLElement, HTMLElement, ...HTMLElement[]];
    const views = { tempo: el("div", { class: "previsao-ilha" }, ...rest, alertsFor(id, nameOf(id))), praias: el("div", {}, ...list.nodes), trilhos: el("div", {}, ...trailList(data, id, trails?.[id] ?? [], now)), viajar: el("div", {}, ...travelList(id)), festas: el("div", {}, ...feastList(id, now, data.bullfights)) };
    views.tempo.querySelector(".horas")!.after(where.node);
    const pick = (t: typeof tab) => {
      tab = t;
      app.dataset.vista = t;
      for (const k of TABS) { views[k].hidden = k !== t; buttons[k].setAttribute("aria-pressed", String(k === t)); }
      illustrate();
      void paintTrails(id);
      paintTravel();
    };
    const buttons = { tempo: el("button", { type: "button" }, tr("Tempo", "Weather")), praias: el("button", { type: "button" }, tr("Praias", "Beaches")), trilhos: el("button", { type: "button" }, tr("Trilhos", "Trails")), viajar: el("button", { type: "button" }, tr("Viajar", "Travel")), festas: el("button", { type: "button" }, tr("Festas", "Events")) };
    const paths = {
      tempo: "M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
      praias: "M2 15q2.5-2 5 0t5 0 5 0 5 0M2 20q2.5-2 5 0t5 0 5 0 5 0M6 11a6 6 0 0 1 12 0M12 1v1M3 4l1 1m17-1-1 1M2 11h20",
      trilhos: "M2 19 10 5l5 8 2-3 5 9H2Zm5-9 3 2 2-3M11 19l4-6",
      viajar: "M5 17 2 11l10-3 10 3-3 6M6 9V5h12v4M12 5V2m0 6v8M2 20q2.5-2 5 0t5 0 5 0 5 0",
      festas: "M2 4q10 6 20 0M4 5l1 7 4-5m1 0 3 7 3-7m0 0 5 5V5M5 16v5m-2.5-2.5h5M18 17v4m-2-2h4",
    };
    for (const t of TABS) {
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(icon.namespaceURI, "path");
      path.setAttribute("d", paths[t]);
      icon.append(path);
      buttons[t].prepend(icon);
    }
    for (const t of TABS) buttons[t].addEventListener("click", () => {
      const wide = (tab === "viajar") !== (t === "viajar");
      pick(t);
      if (wide) camera.fly(aim(), 900);
      if (tall() && (expandPanel.getAttribute("aria-expanded") !== "true" || content.scrollTop > 0)) {
        // Mostrar a primeira opção mesmo no painel pequeno, mantendo os avisos à vista.
        const first = alerts.querySelector(".aviso") ?? buttons[t].parentElement!;
        content.scrollTop = t === "tempo" ? 0 : content.scrollTop + first.getBoundingClientRect().top - content.getBoundingClientRect().top - 24;
      }
    });
    pick(tab);
    const feast = todayLine(id, now);
    title.querySelector("h2")!.after(save);
    content.replaceChildren(title, feedback, phrase, alerts, ...(feast ? [feast] : []), el("div", { class: "modos", role: "group", "aria-label": tr("O que mostrar", "What to show") }, buttons.tempo, buttons.praias, buttons.trilhos, buttons.viajar, buttons.festas), views.tempo, views.praias, views.trilhos, views.viajar, views.festas, usefulLinks(id, now), el("div", { class: "acoes" }, next(-1), next(1)));
    board.set(offset);
  }
}

/** Ao fundo do painel, em todos os separadores. */
function usefulLinks(id: IslandId, now: number) {
  const [petrol, diesel] = fuelAt(fuel, now).map((f) => f.now) as [(typeof fuel)[number], (typeof fuel)[number]], when = fuelIsCurrent(petrol.validFrom, now) ? tr("Preço máximo", "Maximum price") : tr(`Preço máximo de ${monthName(petrol.validFrom)}, já antigo`, `Maximum price from ${monthName(petrol.validFrom)}, out of date`);
  return el("div", { class: "util" },
    el("a", { href: `${ROOT}/hoje/${id}` }, el("strong", {}, tr("Tudo sobre hoje, numa página", "Everything about today, on one page")), el("span", {}, tr("Miradouros destapados, almoço ao ar livre, o céu da noite e um cartão para o WhatsApp", "Clear viewpoints, lunch outdoors, the night sky and a card for WhatsApp"))),
    el("a", { href: `${ROOT}/explorar#ilha=${id}` }, el("strong", {}, tr("Explorar esta ilha", "Explore this island")), el("span", {}, tr("Praias, trilhos, miradouros e parques de merendas", "Beaches, trails, viewpoints and picnic areas"))),
    el("a", { href: `${ROOT}/util/${id}` }, el("strong", {}, tr("Telefones úteis", "Useful phone numbers")), el("span", {}, tr("Saúde, bombeiros, polícia e farmácias", "Health, fire, police and pharmacies"))),
    el("a", { href: `${ROOT}/util/${id}#combustiveis` }, el("strong", {}, tr(`${petrol.product} a ${euros(petrol.priceEur)}, gasóleo a ${euros(diesel.priceEur)}`, `Petrol 95 ${euros(petrol.priceEur)}, diesel ${euros(diesel.priceEur)}`)), el("span", {}, tr(`${when}, por litro`, `${when}, per litre`))),
    !matchMedia("(display-mode: standalone)").matches && el("a", { href: `${ROOT}/instalar` }, el("strong", {}, tr("Pôr o Na Ilha no telemóvel", "Add Na Ilha to your phone")), el("span", {}, tr("Abre com um ícone e funciona sem rede", "Opens from an icon and works offline"))),
    el("a", { class: "so-telemovel", href: `${EN ? "" : "/en"}/${id}`, lang: EN ? "pt" : "en", hreflang: EN ? "pt" : "en" }, el("strong", {}, EN ? "Português" : "English"), el("span", {}, EN ? "Ver esta ilha em português" : "See this island in English")));
}

let generation = 0, expiry = 0;
const unconfirmed = (file: File<Warning> | null) => file && { ...file, staleAfter: new Date(0).toISOString() };

function trackWarnings() {
  clearTimeout(expiry);
  const now = Date.now(), limit = Date.parse(data.warnings?.staleAfter ?? "");
  const deadlines = [hourStart(now) + 3_600_000, limit,
    ...(data.warnings?.data ?? []).flatMap(w => [Date.parse(w.start), Date.parse(w.end)])];
  const next = Math.min(...deadlines.filter(time => time > now));
  expiry = window.setTimeout(() => {
    render();
    trackWarnings();
    if (next === limit && navigator.onLine) void load();
  }, next - now + 10);
}
async function load() {
  const request = ++generation;
  const read = async <T>(file: string): Promise<File<T> | null> => {
    try {
      const res = await fetch(`${app.dataset.url}/${file}`, { cache: "no-cache", signal: AbortSignal.timeout(15000) });
      const body = await res.json();
      if (request !== generation) return null;
      if (file === "now.json") saved = res.headers.get("x-guardado") ? body.fetchedAt : null;
      if (file === "warnings.json" && (res.headers.get("x-guardado") || res.headers.get("x-dados-antigos"))) body.staleAfter = new Date(0).toISOString();
      return res.ok && Array.isArray(body?.data) ? body : null;
    } catch { return null; }
  };
  // Na primeira abertura do mapa, o tempo e os avisos aparecem logo, sem esperar pelo resto.
  const first = [read<Now>("now.json"), read<Warning>("warnings.json")] as const;
  if (!loaded && !open) void Promise.all(first).then(([now, warnings]) => { if (request === generation && !loaded && !open && now && warnings) { data = { ...data, now, warnings }; paint(Date.now()); } });
  const [now, hours, sea, warnings, forecast, quakes, felt, closed] = await Promise.all([
    first[0], read<Hours>("hours.json"), read<Sea>("sea.json"), first[1], read<DailyForecast>("forecast.json"), read<Quake>("quakes.json"), read<Felt>("felt.json"), read<TrailStatus>("trails.json"), loadReports()]);
  const fights = features.touradas ? await read<Bullfight>("bullfights.json") : null;
  if (request !== generation) return;
  // Se uma leitura falhar, fica a anterior: a hora continua à vista e passa sozinha a "pode ter mudado".
  data = { now: now ?? data.now, hours: hours ?? data.hours, sea: sea ?? data.sea, warnings: warnings ?? unconfirmed(data.warnings), forecast: forecast ?? data.forecast, quakes: quakes ?? data.quakes, felt: felt ?? data.felt, trails: closed ?? data.trails, bullfights: fights ?? data.bullfights ?? null };
  const early = trails === null;
  [slices, beaches, trails] = await Promise.all([slices ?? import("../data/cortes.json").then((m) => m.default, () => null),
    beaches ?? import("../data/praias.json").then((m) => m.default as Beaches, () => null), trails ?? import("../data/trilhos.json").then((m) => m.default as unknown as Trails, () => null)]);
  if (request !== generation) return;
  if (!navigator.onLine) data.warnings = unconfirmed(data.warnings);
  loaded = true;
  trackWarnings();
  render();
  if (early) mosaic(); // só agora se sabe onde são as praias
  if (early && open && trailOf(open, beach)) camera.fly(aim(), 600); // só agora se sabe o tamanho do trilho
}

/* "Onde se está bem agora?": abre logo; se os dados ainda vêm a caminho, enche-se quando chegarem. */
$("#onde-abrir").addEventListener("click", () => { sheet.showModal(); if (loaded) fillWhere($("#onde-lista"), data, beaches ?? {}, trails ?? {}, mine.get(), offset, Date.now()); });
sheet.addEventListener("click", (e) => { if (e.target === sheet || (e.target as Element).closest("a, .fechar")) sheet.close(); });

const timeButton = $("#abrir-hora");
function toggleTime(value: boolean) {
  timeButton.setAttribute("aria-expanded", String(value));
}
timeButton.onclick = () => toggleTime(timeButton.getAttribute("aria-expanded") !== "true");
document.addEventListener("pointerdown", e => { if (!timeBox.contains(e.target as Node)) toggleTime(false); });
timeBox.addEventListener("keydown", e => { if (e.key === "Escape") { toggleTime(false); timeButton.focus(); } });
timeBox.addEventListener("focusout", e => { if (e.relatedTarget instanceof Node && !timeBox.contains(e.relatedTarget)) toggleTime(false); });
const credits = $(".app > footer details"), compact = matchMedia("(max-height: 550px), (orientation: portrait), (max-width: 980px)");
const moveCredits = () => (compact.matches ? menu : $(".app > footer")).append(credits);
compact.addEventListener("change", moveCredits);
moveCredits();

// Nos grupos densos, um toque escolhe entre os inícios próximos, sem alterar coordenadas.
const picker = $<HTMLDialogElement>("#escolher-trilho");
picker.addEventListener("click", e => { if (e.target === picker || (e.target as Element).closest("a, .fechar")) picker.close(); });
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-ir]");
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (a.matches(".aberta .trilho-ponto") && e.detail && !beach) {
    const nearby = [...document.querySelectorAll<HTMLAnchorElement>(".aberta .trilho-ponto")].filter(pin => {
      const r = pin.getBoundingClientRect();
      return pin === a || Math.hypot(r.left - e.clientX, r.top - e.clientY) < 23;
    });
    if (nearby.length > 1) {
      $("#vizinhos").replaceChildren(...nearby.map(pin => el("a", { href: pin.href, "data-ir": pin.dataset.ir!, "data-praia": pin.dataset.praia! }, pin.textContent!)));
      picker.showModal();
      return;
    }
  }
  if (menu.contains(a)) menu.hidePopover();
  go(isIsland(a.dataset.ir) ? a.dataset.ir : null, a.dataset.praia ?? null);
});
addEventListener("popstate", () => { const [i, b] = fromUrl(); show(i, 500, b); });
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !open || menu.matches(":popover-open") || document.querySelector("dialog[open]")) return;
  if (expandPanel.getAttribute("aria-expanded") === "true") expand(false);
  else go(beach ? open : null);
});
$("#todas").addEventListener("click", () => go(null));
for (const b of document.querySelectorAll<HTMLElement>("[data-zoom]")) b.addEventListener("click", () => camera.zoom(Number(b.dataset.zoom)));
new ResizeObserver(() => { camera.fly(aim(), 0); if (loaded && open) { paintBeaches(open, Date.now()); void paintTrails(open); paintTravel(); } }).observe(map);

{ const [i, b] = fromUrl(); show(i, 0, b); }
const ready = load();
addEventListener("resize", coverMap);
addEventListener("offline", () => {
  saved = data.now?.fetchedAt ?? null;
  data.warnings = unconfirmed(data.warnings);
  if (loaded) render();
});
addEventListener("online", () => void load());
setInterval(() => { if (!document.hidden) void load(); }, 5 * 60_000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (loaded) { render(); trackWarnings(); }
  void load();
});
// o mar e as nuvens são o mais pesado da página: vêm depois do tempo e dos avisos
await ready;
scene = await import("./cena.ts").then((m) => m.createScene({
  ocean: $<HTMLCanvasElement>(".oceano"), sky, wind: windy, items,
  view: () => { const o = camera.toWorld(0, 0), w = world.offsetWidth; return { x: o.x / w, y: o.y / w, per: 1 / (camera.z * w) }; },
  focus: () => (open ? ROUTE.indexOf(open) : null),
})).catch(() => null);
app.classList.toggle("com-mar", scene !== null);
coverMap();
scene?.refresh();
