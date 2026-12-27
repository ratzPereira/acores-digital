/** Viajar: as linhas de barco no mapa, a lista de uma ilha e a ficha de cada travessia. */
import { ROOT, tr } from "@acores/core/lang";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { lasts } from "@acores/core/trails";
import { deckName, inSeason, metres, roughly } from "@acores/core/travel";
import { windForce, windName, worstSea } from "@acores/core/view";
import { TALL, WIDE } from "../data/mapa";
import boxes from "../data/ilhas.json";
import raw from "../data/viagens.json";
import { decimal, named, el } from "./dom.ts";
import { createRuler, hourLabel, upcoming } from "./horas.ts";
import { capital, warningBlocks, weatherAt, type Data } from "./painel.ts";
import { collected } from "./sentidos.ts";

type Points = [x: number, y: number][];
export type Crossing = { id: string; de: string; para: string; ilhas: [IslandId, IslandId]; escalas: string[]; minutos: number; km: number; verao: boolean; wide: Points; tall: Points };
const CROSSINGS = raw.travessias as unknown as Crossing[];
/** Na barra de endereço: /ilha/viajar/porto-porto. */
export const TRAVEL = "viajar/";
const FERRY = "https://www.atlanticoline.pt/", PORTAL = "https://transportes.azores.gov.pt/index.php/mobilidade/land-travel";
const nameOf = (id: IslandId) => ISLANDS.find((i) => i.id === id)!.name;
const svg = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild as SVGElement; };

export const crossingOf = (id: IslandId, b: string | null) => CROSSINGS.find((c) => TRAVEL + c.id === b && c.ilhas.includes(id)) ?? null;
/** A travessia contada a partir da ilha aberta. */
export function from(c: Crossing, id: IslandId) {
  const back = c.ilhas[0] !== id;
  return { start: back ? c.para : c.de, end: back ? c.de : c.para, to: c.ilhas[back ? 0 : 1], stops: back ? [...c.escalas].reverse() : c.escalas, back };
}
/** As que fazem sentido mostrar: as desta época ou, se não houver, as de verão. */
export function shown(id: IslandId, b: string | null, now: number): Crossing[] {
  const one = crossingOf(id, b);
  if (one) return [one];
  const all = CROSSINGS.filter((c) => c.ilhas.includes(id)), live = all.filter((c) => inSeason(c.verao, now));
  return live.length ? live : all;
}
export const islandsOf = (list: Crossing[]) => new Set(list.flatMap((c) => [...c.ilhas, ...CROSSINGS.filter((x) => !x.escalas.length && c.escalas.includes(x.de)).map((x) => x.ilhas[0])]));

/** O retângulo de uma travessia, em frações do mapa. */
export function boundsOf(c: Crossing, tall: boolean) {
  const { w, h } = tall ? TALL : WIDE, p = tall ? c.tall : c.wide, xs = p.map((q) => q[0] / w), ys = p.map((q) => q[1] / h);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** As linhas no mar. A escolhida ganha um barco e o nome dos portos. */
export function drawCrossings(layer: HTMLElement, id: IslandId | null, b: string | null, tall: boolean, now: number) {
  const list = id ? shown(id, b, now) : [], key = `${list.map((c) => c.id)}|${tall}|${layer.offsetWidth}|${id}`;
  if (layer.dataset.rotas === key) return;
  layer.dataset.rotas = key;
  layer.querySelectorAll(".rotas, .porto").forEach((x) => x.remove());
  if (!id || !list.length) return;
  const { w, h } = tall ? TALL : WIDE, one = crossingOf(id, b);
  const d = (c: Crossing) => { const p = tall ? c.tall : c.wide; return (from(c, id).back ? [...p].reverse() : p).map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(""); };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const box = svg(`<svg class="rotas" viewBox="0 0 ${w} ${h}" aria-hidden="true">${list.map((c) => `<path class="fundo" d="${d(c)}"/><path class="rota${inSeason(c.verao, now) ? "" : " parada"}" d="${d(c)}"/>`).join("")}
    ${one && !still ? `<g><g class="barco"><path class="esteira" d="M-9-3-40-9V9L-9 3Z"/><path d="M13 0 6-5H-10V5H6Z"/><path class="ponte" d="M4-3H-6V3H4Z"/></g><animateMotion dur="${Math.max(9, Math.min(24, one.minutos / 6))}s" repeatCount="indefinite" rotate="auto" path="${d(one)}"/></g>` : ""}</svg>`);
  box.style.setProperty("--u", String(w / layer.offsetWidth));
  const names: HTMLElement[] = [], put = (text: string, [x, y]: [number, number]) => names.push(el("span", { class: "porto", "aria-hidden": "true", style: `left:${(x / w) * 100}%;top:${(y / h) * 100}%` }, el("b", {}, text)));
  const seen = new Set<string>();
  for (const c of list) for (const [text, p] of [[c.de, (tall ? c.tall : c.wide)[0]!], [c.para, (tall ? c.tall : c.wide).at(-1)!]] as const) if (!seen.has(text)) { seen.add(text); put(text, p); }
  layer.prepend(box);
  layer.append(...names);
}

const stops = new Map<IslandId, Promise<[number, number][]>>();
const stopsOf = (id: IslandId) => {
  if (!stops.has(id)) stops.set(id, fetch(`/paragens/${id}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .catch(() => { stops.delete(id); return []; }));
  return stops.get(id)!;
};
/** O aeroporto e as paragens, por cima da fotografia da ilha. */
export async function drawPlaces(node: HTMLElement, id: IslandId, wanted: () => boolean) {
  const b = boxes[id], air = raw.aeroportos[id];
  if (!node.querySelector(".aeroporto")) node.append(el("span", { class: "aeroporto", "aria-hidden": "true", style: `left:${((air.lon - b.w) / (b.e - b.w)) * 100}%;top:${((b.n - air.lat) / (b.n - b.s)) * 100}%` },
    svg('<svg viewBox="0 0 24 24"><path d="M21 15v-2l-7.5-5V3.5a1.5 1.5 0 0 0-3 0V8L3 13v2l7.5-2.3V18l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-5.3Z"/></svg>')));
  const list = await stopsOf(id);
  if (!wanted() || node.querySelector(".paragens") || !list.length) return;
  const H = Math.round((10_000 * b.height) / b.width);
  const dots = svg(`<svg class="paragens" viewBox="0 0 10000 ${H}" aria-hidden="true"><path d="${list.map(([lat, lon]) => `M${Math.round(((lon - b.w) / (b.e - b.w)) * 10_000)} ${Math.round(((b.n - lat) / (b.n - b.s)) * H)}h0`).join("")}"/></svg>`);
  dots.style.setProperty("--u", String(10_000 / node.offsetWidth));
  node.prepend(dots);
}
export const clearPlaces = (node: HTMLElement) => node.querySelectorAll(".aeroporto, .paragens").forEach((x) => x.remove());

/** "Há uma paragem a cerca de 300 m." Só aparece quando há uma perto. */
export function nearStop(id: IslandId, lat: number, lon: number): HTMLElement {
  const p = el("p", { class: "paragem", hidden: "" });
  void stopsOf(id).then((list) => {
    const m = Math.min(...list.map(([a, o]) => metres(lat, lon, a, o)));
    if (m > 1500) return;
    p.textContent = tr(`Há uma paragem de autocarro a cerca de ${roughly(m)}, em linha reta.`, `There is a bus stop about ${roughly(m)} away, in a straight line.`);
    p.hidden = false;
  });
  return p;
}

const picture = (id: IslandId) => el("img", { src: `/ilhas/${id}-320.webp`, alt: "", loading: "lazy", draggable: "false" });
/** As duas ilhas da viagem, com o barco pelo meio. É um desenho: não diz onde o barco está. */
const voyage = (a: IslandId, b: IslandId) => el("div", { class: "travessia", "aria-hidden": "true" }, picture(a),
  svg('<svg viewBox="0 0 200 60"><path class="linha" d="M4 34Q100 6 196 34"/><g class="barquinho"><path d="M-15 0H15L10 8H-10Z" fill="#F6F3EC"/><path d="M-8 -7H6V0H-8Z" fill="#FFB547"/><path d="M-3 -12H1V-7H-3Z" fill="#F6F3EC"/></g></svg>'), picture(b));
const link = (href: string, text: string) => el("a", { href }, text);
const and = (list: string[]) => list.join(", ").replace(/, ([^,]*)$/, tr(" e $1", " and $1"));
const summer = tr("Só de junho a setembro", "June to September only");
function buses(id: IslandId): HTMLElement[] {
  const n = raw.paragens[id];
  if (id === "corvo") return [el("p", {}, tr("O Corvo não tem carreiras de autocarro.", "Corvo has no bus service."))];
  const site = id === "sao-miguel" ? link("https://azoresbus.pt/", tr("Linhas e horários, na AzoresBus", "Lines and timetables, on AzoresBus")) : id === "terceira" ? link("https://www.mobiazores.pt/", tr("Linhas e horários, na MobiAzores", "Lines and timetables, on MobiAzores")) : link(PORTAL, tr("Empresas e percursos, no Portal dos Transportes", "Companies and routes, on the Transport Portal (in Portuguese)"));
  return [n >= 20 ? el("p", {}, tr(`O mapa mostra ${n} paragens. Pode haver mais: foram marcadas por voluntários.`, `The map shows ${n} stops. There may be more: volunteers marked them.`)) : el("p", {}, tr("Ainda há poucas paragens desta ilha no mapa.", "Few stops on this island are on the map yet.")), el("p", { class: "ligacoes" }, site)];
}

export function travelList(id: IslandId): HTMLElement[] {
  const all = CROSSINGS.filter((c) => c.ilhas.includes(id)).sort((a, b) => a.minutos - b.minutos), air = raw.aeroportos[id];
  const item = (c: Crossing) => { const f = from(c, id); return el("li", { class: "destino" }, el("a", { href: `${ROOT}/${id}/${TRAVEL}${c.id}`, "data-ir": id, "data-praia": TRAVEL + c.id }, picture(f.to), el("strong", {}, nameOf(f.to)), el("span", {}, lasts(c.minutos)), el("small", { class: "dito" }, `${f.start} → ${f.end}${f.stops.length ? tr(`, passa por ${and(f.stops)}`, `, via ${and(f.stops)}`) : ""}`))); };
  const group = (title: string, list: Crossing[]) => (list.length ? [el("h4", {}, title), el("ul", { class: "praias" }, ...list.map(item))] : []);
  const flights = (mode: "departure" | "arrival") => `https://www.azoresairlines.pt/pt-pt/flight-status?mode=${mode}&${mode}=${air.iata}&date=TD`;
  return [
    el("div", { class: "bloco" }, el("h3", {}, tr("De barco", "By ferry")),
      ...(all.length ? [...group(tr("Todo o ano", "All year"), all.filter((c) => !c.verao)), ...group(summer, all.filter((c) => c.verao)),
        el("p", { class: "ligacoes" }, link(FERRY, tr("Horários, bilhetes e cancelamentos, na Atlânticoline", "Timetables, tickets and cancellations, on Atlânticoline")))]
        : [el("p", {}, tr(`Não encontrámos barcos regulares de passageiros entre ${nameOf(id)} e outra ilha.`, `We found no regular passenger ferries between ${nameOf(id)} and another island.`))])),
    el("div", { class: "bloco" }, el("h3", {}, tr("De avião", "By plane")), el("p", named(), `${air.nome} (${air.iata}).`),
      el("p", { class: "ligacoes" }, link(flights("departure"), tr("Partidas de hoje, na SATA", "Today's departures, on SATA")), link(flights("arrival"), tr("Chegadas de hoje, na SATA", "Today's arrivals, on SATA")),
        id === "sao-miguel" && link("https://www.aeroportopontadelgada.pt/pt/pdl/voos-e-destinos/encontrar-voos/partidas-em-tempo-real", tr("Partidas de todas as companhias, no aeroporto", "Departures of all airlines, at the airport"))),
      el("p", { class: "nota" }, tr("As páginas da SATA dizem se o voo está atrasado ou cancelado. Ainda não temos autorização para mostrar os voos aqui.", "The SATA pages say whether a flight is delayed or cancelled. We do not have permission to show flights here yet."))),
    el("div", { class: "bloco" }, el("h3", {}, tr("De autocarro", "By bus")), ...buses(id)),
    el("p", { class: "nota" }, tr("Linhas de barco, durações, aeroportos e paragens: © contribuidores do OpenStreetMap. Podem mudar: confirma sempre em quem faz a viagem.", "Ferry lines, durations, airports and stops: © OpenStreetMap contributors. They may change: always check with the operator.")),
  ];
}

export function createCrossing(data: Data, id: IslandId, c: Crossing, now: number, onHour: (offset: number) => void) {
  const f = from(c, id), hours = data.hours?.data.find((h) => h.island === id);
  const verdict = el("p", { class: "veredito" }), wind = el("p", { class: "porque" }), sea = el("dl", { class: "factos dois" }), alerts = el("div", { class: "avisos" }), source = el("p", { class: "nota" });
  const when = el("h3", { class: "quando" }), back = el("button", { type: "button", class: "voltar" }, tr("Voltar a agora", "Back to now"));
  back.addEventListener("click", () => { onHour(0); ruler?.input.focus(); });
  const ruler = hours && upcoming([hours], id, now).length ? createRuler(hours, now, onHour) : null;
  const fact = (k: string, v: string, note: string) => el("div", {}, el("dt", {}, k), el("dd", {}, v, el("small", {}, note)));
  const nodes = [
    el("p", { class: "caminho" }, el("a", { href: `${ROOT}/${id}`, "data-ir": id }, `← ${nameOf(id)}`)),
    el("h2", { class: "praia" }, `${f.start} → ${f.end}`),
    el("p", { class: "tipo" }, tr(`De barco, ${nameOf(id)} → ${nameOf(f.to)}${f.stops.length ? tr(`, passa por ${and(f.stops)}`, `, via ${and(f.stops)}`) : ", sem paragens"}.`, `By ferry, ${nameOf(id)} → ${nameOf(f.to)}${f.stops.length ? `, via ${and(f.stops)}` : ", non-stop"}.`)),
    voyage(id, f.to),
    inSeason(c.verao, now) ? null : el("p", { class: "aviso trilho-fechado" }, svg('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#0B2530"/><path d="M6.5 12h11" stroke="#F6F3EC" stroke-width="3.4" stroke-linecap="round"/></svg>'),
      el("span", {}, el("strong", {}, tr("Fora de época", "Out of season")), tr(`${summer}, segundo o OpenStreetMap. Confirma na Atlânticoline.`, `${summer}, according to OpenStreetMap. Check with Atlânticoline.`))),
    el("dl", { class: "factos" }, fact(tr("Duração", "Duration"), lasts(c.minutos), tr("aproximada", "approximate")), fact(tr("Distância", "Distance"), `${c.km}`, tr("quilómetros", "kilometres")), fact(tr("Época", "Season"), c.verao ? tr("Verão", "Summer") : tr("Anual", "All year"), c.verao ? tr("junho a setembro", "June to September") : tr("todo o ano", "every month"))),
    el("div", { class: "bloco" }, el("h3", {}, tr("Como está o mar", "How the sea is")), verdict, wind, sea),
    alerts,
    el("div", { class: "horas" }, el("div", { class: "cabeca" }, when, ruler && back), ...(ruler ? ruler.nodes : [el("p", {}, tr("Não conseguimos ler a previsão das próximas horas.", "We could not read the forecast for the next hours."))])),
    el("div", { class: "bloco" }, el("h3", {}, tr("O barco sai?", "Will the ferry sail?")),
      el("p", {}, tr("Não sabemos. Com mau tempo, as viagens podem ser canceladas. Confirma com a Atlânticoline antes de ires para o porto.", "We don't know. Trips may be cancelled in bad weather. Check with Atlânticoline before going to the harbour.")),
      el("p", { class: "ligacoes" }, link(FERRY, tr("Horários, bilhetes e cancelamentos, na Atlânticoline", "Timetables, tickets and cancellations, on Atlânticoline")))),
    source,
  ].filter((n): n is HTMLElement => !!n);

  function set(offset: number) {
    const { t: at, w } = weatherAt(data, id, offset, now), waves = c.ilhas.map((i) => ({ i, s: data.sea && worstSea(data.sea.data, i, at) }));
    if (f.back) waves.reverse();
    const known = waves.flatMap((x) => (x.s ? [x.s.height] : []));
    verdict.textContent = known.length ? `${deckName(Math.max(...known))}.` : tr("Não conseguimos ler o estado do mar.", "We could not read the sea conditions.");
    wind.textContent = w ? tr(`Vento ${windForce(w.wind)} de ${windName(w.windDirDeg)}, a ${Math.round(w.wind)}\u00a0km/h, com rajadas até ${Math.round(w.gust)}\u00a0km/h.`, `${capital(windForce(w.wind))} wind from the ${windName(w.windDirDeg)} at ${Math.round(w.wind)}\u00a0km/h, gusts up to ${Math.round(w.gust)}\u00a0km/h.`) : tr("Sem previsão de vento para esta hora.", "No wind forecast for this hour.");
    sea.replaceChildren(...waves.map(({ i, s }) => fact(nameOf(i), s ? `${decimal(s.height)} m` : tr("sem dados", "no data"), s ? (s.fromDeg === null ? tr("ondas ao largo", "waves offshore") : tr(`ondas de ${windName(s.fromDeg)}`, `waves from the ${windName(s.fromDeg)}`)) : tr("não conseguimos ler", "could not be read"))));
    alerts.replaceChildren(...warningBlocks(data.warnings, id, at, offset, now));
    when.textContent = offset ? capital(hourLabel(at, offset, now)) : tr("Próximas 24 horas", "Next 24 hours");
    back.hidden = !offset;
    ruler?.set(offset);
    source.textContent = [data.sea && tr(`Mar e vento: Open-Meteo, estimativa do mar aberto de cada ilha, ${collected(data.sea, now)}. Entre ilhas pode ser diferente. Não usar para navegação.`, `Sea and wind: Open-Meteo, estimate for the open sea off each island, ${collected(data.sea, now)}. It may be different between islands. Not for navigation.`),
      tr("Linha e duração: © contribuidores do OpenStreetMap. O barco no mapa é só um desenho, não a posição real.", "Line and duration: © OpenStreetMap contributors. The boat on the map is only a drawing, not its real position.")].filter(Boolean).join(" ");
  }
  return { nodes, set, stop() {} };
}
