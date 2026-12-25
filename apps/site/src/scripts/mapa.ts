import type { DailyForecast, Hours, Now, Quake, Sea, Warning } from "@acores/core";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { skyText, warningsFor, worstSea } from "@acores/core/view";
import boxes from "../data/ilhas.json";
import { ROUTE } from "../data/mapa";
import { createCamera, type View } from "./camara.ts";
import { createScene, type Item } from "./cena.ts";
import type { Slice } from "./corte.ts";
import { decimal, el } from "./dom.ts";
import { SPAN, daylight, hourLabel, hourStart, upcoming } from "./horas.ts";
import { LEVEL, NIGHT, createPanel, warningIcon, weatherAt, type Data, type File } from "./painel.ts";

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const app = $(".app"), map = $(".mapa"), world = $(".mundo"), canvas = $<HTMLCanvasElement>(".mapa canvas"), content = $(".conteudo");
const isIsland = (v: string | undefined): v is IslandId => (ROUTE as string[]).includes(v ?? "");
const nameOf = (id: IslandId) => ISLANDS.find((i) => i.id === id)!.name;
const nodes = new Map(ROUTE.map((id) => [id, $(`.ilha[data-id="${id}"]`)]));

let data: Data = { now: null, hours: null, sea: null, warnings: null, forecast: null, quakes: null };
let loaded = false;
let open: IslandId | null = null;
/** Horas a partir de agora que o site está a mostrar. */
let offset = 0;
let slices: Record<string, Slice> | null = null;
let board: ReturnType<typeof createPanel> | null = null;
let scene: Awaited<ReturnType<typeof createScene>> = null;
const items = ROUTE.map((id): Item => ({ coastUrl: `/ilhas/${id}-costa.webp`, weather: null, rect: { x: 0, y: 0, w: 0, h: 0 } }));

const camera = createCamera({
  map, world,
  onMove() {
    ROUTE.forEach((id, i) => {
      const n = nodes.get(id)!;
      const c = camera.toScreen(n.offsetLeft, n.offsetTop);
      const w = n.offsetWidth * camera.z, h = n.offsetHeight * camera.z;
      items[i]!.rect = { x: c.x - w / 2, y: c.y - h / 2, w, h };
    });
    if (open) sharpen(open);
    // ao aproximar, o tempo afasta-se para se ver o terreno
    canvas.style.opacity = open ? String(Math.min(1, Math.max(0.25, 1.75 - 0.6 * (camera.z / framing(open).z)))) : "1";
    scene?.refresh();
  },
  // para lá do detalhe da fotografia só se veriam borrões
  limit: () => (open ? Math.max(framing(open).z, (boxes[open].width * 1.3) / nodes.get(open)!.offsetWidth) : 60),
  onGesture(direction) {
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
  if (n.offsetWidth * camera.z * devicePixelRatio < 1400 || n.querySelector(".detalhe")) return;
  const img = el("img", { class: "detalhe", alt: "", draggable: "false", src: `/ilhas/${id}-detalhe.avif` }) as HTMLImageElement;
  img.addEventListener("load", () => img.classList.add("pronta"), { once: true });
  n.querySelector("picture")!.after(img);
}
const tall = () => map.clientWidth <= map.clientHeight;
/** Onde a câmara para em cada ilha: ao lado do texto ou por cima dele. */
function framing(id: IslandId): View {
  const n = nodes.get(id)!, W = map.clientWidth, H = map.clientHeight;
  const free = tall() ? { x: 0, y: H * 0.09, w: W, h: H * 0.35 } : { x: W * 0.4, y: H * 0.07, w: W * 0.6, h: H * 0.84 };
  const z = Math.min((free.w * 0.8) / n.offsetWidth, (free.h * 0.84) / n.offsetHeight);
  return camera.looking(n.offsetLeft, n.offsetTop, free.x + free.w / 2, free.y + free.h / 2, z);
}

function show(id: IslandId | null, ms: number) {
  const hop = open !== null && id !== null;
  open = id;
  app.classList.toggle("perto", id !== null);
  $(".painel").hidden = id === null;
  if (!id) { board?.stop(); board = null; }
  for (const [k, n] of nodes) {
    n.classList.toggle("aberta", k === id);
    n.querySelector("a")!.tabIndex = id === null ? 0 : -1;
  }
  document.title = id ? `${nameOf(id)} · Na Ilha` : "Na Ilha · As nove ilhas dos Açores, agora";
  $("h1").textContent = id ? nameOf(id) : "As nove ilhas dos Açores, agora";
  const to = id ? framing(id) : { cx: 0, cy: 0, z: 1 };
  if (id) for (const x of nodes.get(id)!.querySelectorAll<HTMLImageElement | HTMLSourceElement>("source, img"))
    x.sizes = `${Math.ceil(nodes.get(id)!.offsetWidth * to.z)}px`;
  content.scrollTop = 0;
  render();
  camera.fly(to, hop && ms ? 800 : ms);
}
function go(id: IslandId | null) {
  if (id === open) return camera.fly(id ? framing(id) : { cx: 0, cy: 0, z: 1 }, 400);
  const from = open;
  history.pushState(null, "", id ? `/${id}` : "/");
  show(id, 500);
  if (id) content.focus({ preventScroll: true });
  else if (from) nodes.get(from)!.querySelector("a")!.focus({ preventScroll: true });
}
const fromUrl = () => { const s = location.pathname.split("/")[1]; return isIsland(s) ? s : null; };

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
    const spoken = [n && skyText(n), view.kind === "ilegivel" ? "avisos por ler" : top && `aviso ${LEVEL[top.level][0]} de ${top.type.toLowerCase()}`].filter(Boolean);
    label.replaceChildren(...[top && warningIcon(top.level), n ? `${Math.round(n.temp)}°` : "sem dados",
      spoken.length ? el("span", { class: "so-leitor" }, `, ${spoken.join(", ")}`) : null].filter((x) => x !== null));

    const seaFresh = data.sea && now < Date.parse(data.sea.staleAfter) ? data.sea.data : null;
    for (const point of node.querySelectorAll<HTMLElement>(".ponto")) {
      const c = seaFresh && coasts.find((x) => x.coast === point.dataset.costa);
      point.firstElementChild!.replaceChildren(...(c && c.height !== null
        ? [el("em", {}, `Mar a ${c.coast}`), `${decimal(c.height)} m${c.seaTemp === null ? "" : ` · ${Math.round(c.seaTemp)}°`}`] : []));
    }
    node.querySelectorAll(".sismo").forEach((x) => x.remove());
    const b = boxes[id];
    for (const q of data.quakes?.data ?? []) {
      if (q.nearest !== id || (q.magnitude ?? 0) < 3 || now - Date.parse(q.time) > 86_400_000) continue;
      const within = (v: number) => Math.min(1.35, Math.max(-0.35, v)) * 100;
      node.append(el("span", { class: "sismo", "aria-hidden": "true", style: `left:${within((q.lon - b.w) / (b.e - b.w))}%;top:${within((b.n - q.lat) / (b.n - b.s))}%` }));
    }
    items[i]!.weather = n && (!open || open === id) ? { cloud: n.cloud, rain: n.rain, wind: n.wind, windFromDeg: n.windDirDeg, wave: seaFresh && worstSea(seaFresh, id, t), night: NIGHT[light] } : null;
  });
  const any = warningsFor(data.warnings, "terceira", now, offset ? hourStart(now) + offset * 3_600_000 : now);
  const worst = (["red", "orange", "yellow"] as const).find((l) => [...active.values()].includes(l));
  $("#resumo").textContent = any.kind === "ilegivel" ? "Não conseguimos ler os avisos do IPMA."
    : (worst ? `Aviso ${LEVEL[worst][0]} em ${[...active.values()].filter((l) => l === worst).length === 1 ? nameOf([...active].find(([, l]) => l === worst)![0]) : `${[...active.values()].filter((l) => l === worst).length} ilhas`}.` : offset ? "Sem avisos emitidos para esta hora." : "Sem avisos nas nove ilhas.")
      + (any.stale ? " Dados antigos, pode ter mudado." : "");
  scene?.refresh();
}
const time = $<HTMLInputElement>("#hora"), timeText = $("#hora-texto"), timeBox = $(".tempo");
function setupTime(now: number) {
  const list = upcoming(data.hours?.data ?? null, "terceira", now);
  timeBox.hidden = !list.length;
  if (!list.length) { offset = 0; return; }
  const last = Math.min(SPAN, list.length - 1), sun = data.hours!.data.find((x) => x.island === "terceira")!.sun;
  offset = Math.min(offset, last);
  time.max = String(last);
  time.style.setProperty("--dia", daylight(sun, hourStart(now), last, "#0A1E28", "#8FC3CB"));
  label(now);
}
function label(now: number) {
  const s = hourLabel(hourStart(now) + offset * 3_600_000, offset, now);
  time.value = String(offset);
  time.setAttribute("aria-valuetext", s);
  timeText.textContent = s;
}
let queued = 0;
function setHour(h: number) {
  offset = h;
  queued ||= requestAnimationFrame(() => { queued = 0; const now = Date.now(); paint(now); label(now); if (open) board?.set(offset); });
}
time.addEventListener("input", () => setHour(Number(time.value)));

function render() {
  const now = Date.now();
  if (loaded) { paint(now); setupTime(now); }
  const home = mine.get();
  const link = $<HTMLAnchorElement>("#minha");
  link.hidden = !home || home === open;
  if (home) { link.href = `/${home}`; link.dataset.ir = home; link.textContent = `A minha ilha: ${nameOf(home)}`; }
  if (loaded && open) {
    const id = open, k = ROUTE.indexOf(id);
    const save = el("button", { type: "button", "aria-pressed": String(home === id) }, home === id ? "É a minha ilha" : "Guardar como a minha ilha");
    save.addEventListener("click", () => { mine.set(mine.get() === id ? null : id); render(); content.querySelector<HTMLElement>(".acoes button")!.focus(); });
    const next = (d: number) => { const t = ROUTE[(k + d + ROUTE.length) % ROUTE.length]!; return el("a", { href: `/${t}`, "data-ir": t }, d < 0 ? `← ${nameOf(t)}` : `${nameOf(t)} →`); };
    board?.stop();
    board = createPanel(data, id, slices?.[id] ?? null, now, setHour);
    content.replaceChildren(...board.nodes, el("div", { class: "acoes" }, save, next(-1), next(1)));
    board.set(offset);
  }
}

async function load() {
  const read = async <T>(file: string): Promise<File<T> | null> => {
    try {
      const res = await fetch(`${app.dataset.url}/${file}`, { cache: "no-cache" });
      const body = await res.json();
      return res.ok && Array.isArray(body?.data) ? body : null;
    } catch { return null; }
  };
  const [now, hours, sea, warnings, forecast, quakes] = await Promise.all([
    read<Now>("now.json"), read<Hours>("hours.json"), read<Sea>("sea.json"), read<Warning>("warnings.json"), read<DailyForecast>("forecast.json"), read<Quake>("quakes.json")]);
  // Se uma leitura falhar, fica a anterior: a hora continua à vista e passa sozinha a "pode ter mudado".
  data = { now: now ?? data.now, hours: hours ?? data.hours, sea: sea ?? data.sea, warnings: warnings ?? data.warnings, forecast: forecast ?? data.forecast, quakes: quakes ?? data.quakes };
  slices ??= await import("../data/cortes.json").then((m) => m.default, () => null);
  loaded = true;
  render();
}

document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-ir]");
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(isIsland(a.dataset.ir) ? a.dataset.ir : null);
});
addEventListener("popstate", () => show(fromUrl(), 500));
addEventListener("keydown", (e) => { if (e.key === "Escape" && open) go(null); });
$("#todas").addEventListener("click", () => go(null));
for (const b of document.querySelectorAll<HTMLElement>("[data-zoom]")) b.addEventListener("click", () => camera.zoom(Number(b.dataset.zoom)));
new ResizeObserver(() => camera.fly(open ? framing(open) : { cx: 0, cy: 0, z: 1 }, 0)).observe(map);

show(fromUrl(), 0);
void load();
setInterval(() => { if (!document.hidden) void load(); }, 5 * 60_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void load(); });
scene = await createScene(canvas, items).catch(() => null);
scene?.refresh();
