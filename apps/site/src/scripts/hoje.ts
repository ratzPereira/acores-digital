/** "Hoje na minha ilha": tudo numa página, em letra grande. Um bloco que não se consegue ler di-lo; nunca desaparece calado. */
import { LOCALE, ROOT, tr } from "@acores/core/lang";
import type { Airport, DailyForecast, Felt, Hours, Now, Quake, Sea, TrailStatus, Warning } from "@acores/core";
import { addDays, azoresDay, feastText, feastsFor, feastsToday, inTown, isHoliday, type Dated } from "@acores/core/calendar";
import { features } from "@acores/core/features";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { HAS, NATURE, VIEW, airportNow, cloudHeight, natureIn, openOn, viewFrom, type Opening, type View } from "@acores/core/outings";
import { moonAt, nextShower, nightClouds } from "@acores/core/sky";
import { weatherName } from "@acores/core/tables";
import { azoresTime } from "@acores/core/time";
import type { Bullfight } from "@acores/core/touradas";
import { trailState } from "@acores/core/trails";
import { euros, fuelAt, fuelChange, fuelIsCurrent, monthName } from "@acores/core/useful";
import { skyText, windForce } from "@acores/core/view";
import type { FuelPrice } from "@acores/core";
import places from "../data/passeios.json";
import { decimal, el, named } from "./dom.ts";
import { hourStart } from "./horas.ts";
import { nextChange } from "./mudanca.ts";
import { createWhere, type Answer } from "./onde.ts";
import { canVisit, chooseStory } from "./descoberta.ts";
import { skyIcon } from "./icones";
import { airDetails, capital, NIGHT, sunSpan, waveDetails, weatherNote, warningBlocks, weatherAt, type Data } from "./painel.ts";
import { createSection, type Slice } from "./corte.ts";
import { moonDrawing } from "./lua.ts";
import { createShare } from "./partilha.ts";
import type { Beach } from "./praia.ts";
import { clock, collected, type File } from "./sentidos.ts";
import { TRAIL, type Trail } from "./trilho.ts";

export type Today = Data & { clouds: File<Airport> | null };
type Spot = { id: string; nome: string; lat: number; lon: number };
type ViewPoint = Spot & { alt: number };
type Park = Spot & { tem: string[]; horas?: Opening };
const H = 3_600_000;
const box = document.querySelector<HTMLElement>("#hoje")!, id = box.dataset.ilha as IslandId;
const { miradouros, parques } = places[id] as unknown as { miradouros: ViewPoint[]; parques: Park[] };
const longDay = (day: string) => new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00Z`));
const metres = (m: number) => `${m.toLocaleString(LOCALE)}\u00a0m`;
const map = (s: Spot) => `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=16/${s.lat}/${s.lon}`;
const fresh = <T>(f: File<T> | null, now: number) => (f && Date.parse(f.fetchedAt) <= now && now < Date.parse(f.staleAfter) ? f : null);
const marks: Record<string, string> = {
  natureza: "M5 18C-1 6 13 7 20 3C22 14 17 22 5 18ZM3 21L15 10",
  miradouros: "M2 19L10 5L18 19ZM14 12L17 8L23 19H18M7 11L10 13L13 11",
  merendas: "M4 9H20V6H4ZM2 15H22M10 9L5 21M14 9L19 21",
  trilhos: "M5 4H16L20 7L16 10H5ZM12 2V4M12 10V21M8 21H16",
  festas: "M2 4Q12 11 22 4M4 5L6 12L10 8M14 8L18 12L20 5M6 17V20M4.5 18.5H7.5M14 15L16 19",
};
function section(key: string, title: string, ...children: (Node | string | null | false | undefined)[]) {
  const heading = el("h2", { id: `t-${key}` }, title);
  if (marks[key]) heading.prepend(symbol(marks[key]));
  return el("section", { id: key, "aria-labelledby": heading.id }, heading, ...children);
}

/** As primeiras à vista e as outras a um toque: no telemóvel, dezasseis seguidas escondiam o resto da página. */
function shortList(items: HTMLElement[], more: string): HTMLElement[] {
  if (items.length <= 3) return [el("ul", { class: "sitios" }, ...items)];
  return [el("ul", { class: "sitios" }, ...items.slice(0, 2)), el("details", {}, el("summary", {}, more), el("ul", { class: "sitios" }, ...items.slice(2)))];
}

/** A chuva prevista para o resto do dia, numa frase. */
export function dayAhead(hours: Hours["hours"] | null, now: number): string | null {
  const day = azoresDay(now), left = (hours ?? []).filter((h) => Date.parse(h.time) + H > now && azoresDay(Date.parse(h.time)) === day);
  if (left.length < 2) return null;
  if (Date.parse(left[0]!.time) > now || left.some((h,i) => Date.parse(h.time) !== Date.parse(left[0]!.time) + i * H)) return null;
  const fullDay = azoresDay(Date.parse(left.at(-1)!.time) + H) !== day;
  const wet = left.filter((h) => h.rain > 0.1), first = wet[0];
  if (!first) return fullDay ? tr("Não se espera chuva até ao fim do dia.", "No rain expected for the rest of the day.") : null;
  if (fullDay && wet.length > left.length * 0.7) return tr("Deve chover quase todo o resto do dia.", "Rain is likely for most of the day.");
  const start = Date.parse(first.time);
  if (start <= now) return tr("Há previsão de chuva para esta hora.", "Rain is forecast this hour.");
  const a = azoresTime(first.time), b = azoresTime(new Date(start + H).toISOString());
  return a === b ? null : tr(`Prevê-se chuva entre as ${a} e as ${b}.`, `Rain is forecast between ${a} and ${b}.`);
}

const symbols: Record<string, string> = {
  dia: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2",
  vento: "M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-3 3M5 16h4a2.5 2.5 0 1 1-2.5 2.5",
  sol: "M2 16h20M6 20h12M6 16a6 6 0 0 1 12 0M3 7l2 2m16-2-2 2m-7-6v4",
  sensacao: "M9 14V5a3 3 0 0 1 6 0v9a4.5 4.5 0 1 1-6 0ZM12 10v8M18 5h2m-2 4h2",
  humidade: "M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13ZM9 15q0 3 3 3",
  vista: "M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0Z",
  onda: "M2 7q2.5-2 5 0t5 0 5 0 5 0M2 12q2.5-2 5 0t5 0 5 0 5 0M2 17q2.5-2 5 0t5 0 5 0 5 0",
};
function labelMetric(dt: HTMLElement) {
  const d = symbols[dt.parentElement!.dataset.medida!];
  if (d) dt.prepend(symbol(d));
}
function symbol(d: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
const slice: Slice = JSON.parse(box.dataset.corte!);
let landscape: ReturnType<typeof createSection> | null = null;
function weather(data: Today, now: number) {
  const at = weatherAt(data, id, 0, now), { w } = at, today = data.forecast?.data.find((d) => d.island === id && d.date === azoresDay(now)), hours = fresh(data.hours, now)?.data.find((h) => h.island === id);
  const sea = fresh(data.sea, now) ? at.sea.filter((s) => s.height !== null) : [];
  const ahead = nextChange(hours?.hours ?? [], hourStart(now)) ?? dayAhead(hours?.hours ?? null, now);
  const place = ISLANDS.find((i) => i.id === id)!.ipmaPlace;
  const fact = (metric: string, name: string, value: string, more = "") => el("div", { "data-medida": metric }, el("dt", {}, name), el("dd", {}, value, more && el("small", {}, more)));
  const sun = hours?.sun.find((s) => azoresDay(Date.parse(s.sunset)) === azoresDay(now));
  const coast = (side: "norte" | "sul") => {
    const wave = sea.find(s => s.coast === side);
    return fact("onda", side === "norte" ? tr("Mar a norte", "North coast") : tr("Mar a sul", "South coast"),
      wave ? `${decimal(wave.height!)} m` : tr("sem dados", "no data"));
  };
  const details = [
    today && today.tMin !== null && today.tMax !== null && fact("dia", tr("Hoje", "Today"), tr(`${Math.round(today.tMin)}° a ${Math.round(today.tMax)}°`, `${Math.round(today.tMin)}° to ${Math.round(today.tMax)}°`)),
    sun && fact("sol", tr("Pôr do sol", "Sunset"), azoresTime(sun.sunset), tr(`nasceu às ${azoresTime(sun.sunrise)}`, `rose at ${azoresTime(sun.sunrise)}`)),
    ...airDetails(w),
    ...sea.map(s => fact("onda", s.coast === "norte" ? tr("Ao largo · norte", "Offshore, north") : tr("Ao largo · sul", "Offshore, south"),
      s.seaTemp !== null ? tr(`Água a ${Math.round(s.seaTemp)}°`, `Water ${Math.round(s.seaTemp)}°`) : `${decimal(s.height!)} m`, waveDetails(s))),
  ];
  landscape?.stop();
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  landscape = w && canvas.getContext("2d") ? createSection(canvas, slice) : null;
  if (w) landscape?.set({ cloud: w.cloud, rain: w.rain, wind: w.wind, windFromDeg: w.windDirDeg,
    north: sea.find(s => s.coast === "norte")?.height ?? null, south: sea.find(s => s.coast === "sul")?.height ?? null,
    night: NIGHT[at.light], sun: sunSpan(at.sun, now) });
  const report = el("div", { class: "tempo-hoje", id: "resumo-hoje" },
    w ? el("div", { class: "panorama" }, landscape && canvas,
      el("p", { class: "grande" }, el("b", {}, `${Math.round(w.temp)}°`), el("span", {}, skyIcon(w, at.light === "noite"), capital(skyText(w)))))
      : el("p", {}, tr("Não temos dados recentes do tempo.", "We have no recent weather data.")),
    ahead && el("p", { class: "frase" }, ahead),
    el("dl", { class: "factos essenciais" },
      fact("vento", tr("Vento", "Wind"), w ? `${Math.round(w.wind)} km/h` : tr("sem dados", "no data")),
      coast("norte"), coast("sul")),
    at.source && el("p", { class: "nota origem" }, `Open-Meteo · ${weatherNote(at, place, now)}.`),
    (w || details.some(Boolean)) && el("details", { class: "tecnica" },
      el("summary", {}, tr("Detalhes do tempo e do mar", "Weather and sea details")),
      el("dl", { class: "factos" }, w && fact("vento", tr("Vento", "Wind"), capital(windForce(w.wind)), tr(`rajadas de ${Math.round(w.gust)} km/h`, `gusts of ${Math.round(w.gust)} km/h`)), ...details),
      sea.length > 0 && data.sea && el("p", { class: "nota" }, tr(`Mar ao largo · Open-Meteo, ${collected(data.sea, now)}.`, `Offshore sea · Open-Meteo, ${collected(data.sea, now)}.`)),
      today && data.forecast && el("p", { class: "nota" }, tr(`Mínima e máxima · IPMA, ${collected(data.forecast, now)}.`, `Low and high · IPMA, ${collected(data.forecast, now)}.`))),
    el("div", { class: "atalhos" },
      el("a", { class: "toque previsao-ilha", href: `${ROOT}/${id}#previsao` }, tr("Perfil e previsão", "Profile and forecast")),
      el("a", { class: "toque postal", href: "#cartao", "aria-controls": "cartao" }, tr("Ver postal", "Preview card"))));
  report.querySelectorAll<HTMLElement>(".factos dt").forEach(labelMetric);
  return report;
}

/** As serras à escala, com as nuvens à altura medida: vê-se logo quem está dentro delas. */
function hills(list: readonly (ViewPoint & { view: View })[], cloud: ReturnType<typeof cloudHeight>): SVGElement {
  const W = 1000, floor = 330, top = Math.max(600, list[0]!.alt * 1.18, Math.min(1300, (cloud?.baseM ?? 0) * 1.25)), y = (m: number) => floor - (m / top) * 290;
  // a mais alta ao meio, as outras a descer para os lados
  const order = list.slice(0, 9).reduce<typeof list[number][]>((a, v, i) => (i % 2 ? [...a, v] : [v, ...a]), []), step = W / (order.length + 1);
  const hill = (v: typeof list[number], i: number) => { const x = step * (i + 1), h = y(v.alt), r = Math.max(step * 1.15, 120); return `<path d="M${x - r} ${floor}C${x - r * 0.45} ${floor} ${x - r * 0.3} ${h} ${x} ${h}S${x + r * 0.45} ${floor} ${x + r} ${floor}Z" fill="url(#serra)" stroke="#0B2530" stroke-opacity=".35"/>`; };
  const flag = (v: typeof list[number], i: number) => `<circle cx="${step * (i + 1)}" cy="${y(v.alt) - 9}" r="9" fill="${v.view === "destapado" ? "#FFD36B" : "#F6F3EC"}" stroke="#0B2530" stroke-width="3"/>`;
  const base = cloud && cloud.baseM < top ? y(cloud.baseM) : null, puffs = base === null ? "" : Array.from({ length: cloud!.thick ? 15 : 6 }, (_, i, a = cloud!.thick ? 15 : 6) => { const x = (W / (a - 0.6)) * (i + 0.2), r = cloud!.thick ? 62 : 44 + (i % 3) * 9; return `<ellipse cx="${x}" cy="${base - r * 0.55 - (i % 3) * 9}" rx="${r * 1.35}" ry="${r * 0.62}"/>`; }).join("");
  const t = document.createElement("template");
  t.innerHTML = `<svg class="serras" viewBox="0 0 ${W} 372" aria-hidden="true"><defs><linearGradient id="serra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FBF6B"/><stop offset="1" stop-color="#2F6B57"/></linearGradient><linearGradient id="ceu-serras" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2F86A8"/><stop offset="1" stop-color="#BFE1E2"/></linearGradient></defs>
    <rect width="${W}" height="372" fill="url(#ceu-serras)"/>${order.map(hill).join("")}${order.map((v, i) => (v.view === "tapado" ? flag(v, i) : "")).join("")}${base === null ? "" : `<g fill="#F2F6F6" fill-opacity="${cloud!.thick ? 0.8 : 0.72}">${cloud!.thick ? `<rect x="0" y="0" width="${W}" height="${Math.max(0, base - 34)}"/>` : ""}${puffs}</g>`}${order.map((v, i) => (v.view === "tapado" ? "" : flag(v, i))).join("")}<path d="M0 ${floor - 4}q25-9 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0V372H0Z" fill="#14586F"/></svg>`;
  return t.content.firstChild as SVGElement;
}
function views(data: Today, now: number) {
  const title = tr("Miradouros: está destapado?", "Viewpoints: is it clear?"), a = airportNow(data.clouds as never, id, now);
  const link = (v: ViewPoint, said: string | null, kind = "") => el("li", { id: `miradouro-${v.id}`, ...(kind && { "data-vista": kind }) }, el("a", { href: map(v) }, el("strong", named(), v.nome), el("small", {}, metres(v.alt)), said && el("span", {}, said)));
  if (!a) return section("miradouros", title, el("p", {}, data.clouds ? tr("O aeroporto não mediu as nuvens nas últimas duas horas, por isso não sabemos.", "The airport has not measured the clouds in the last two hours, so we cannot tell.") : tr("Não conseguimos ler as medições das nuvens.", "We could not read the cloud measurements.")),
    ...shortList(miradouros.map((v) => link(v, null)), tr(`Ver os ${miradouros.length} miradouros`, `See all ${miradouros.length} viewpoints`)));
  const list = miradouros.map((v) => ({ ...v, view: viewFrom(v.alt, a) })), cloud = cloudHeight(a), night = weatherAt(data, id, 0, now).light === "noite", when = clock(a.time, now);
  const clear = list.filter((v) => v.view === "destapado").length, maybe = list.filter((v) => v.view === "nuvens").length;
  const answer = clear === list.length ? tr("Devem estar todos destapados.", "They are all probably clear.") : clear ? tr(`${clear} ${clear === 1 ? "deve estar destapado" : "devem estar destapados"}${maybe ? ` e ${maybe} ${maybe === 1 ? "pode" : "podem"} ter nuvens` : ""}, em ${list.length}.`, `${clear} ${clear === 1 ? "is" : "are"} probably clear${maybe ? ` and ${maybe} may have some cloud` : ""}, out of ${list.length}.`)
    : maybe ? tr("Podem ter nuvens: vai com tempo para esperar por uma aberta.", "They may have some cloud: allow time to wait for a gap.") : tr("Agora não contes com boa vista.", "Do not count on a good view right now.");
  const why = cloud ? (cloud.thick ? tr(`Às ${when}, as nuvens tapavam o céu a partir dos ${metres(cloud.baseM)} de altitude.`, `At ${when}, clouds covered the sky from ${metres(cloud.baseM)} up.`) : tr(`Às ${when}, havia algumas nuvens a partir dos ${metres(cloud.baseM)} de altitude.`, `At ${when}, there were some clouds from ${metres(cloud.baseM)} up.`)) : tr(`Às ${when}, não havia nuvens baixas.`, `At ${when}, there were no low clouds.`);
  const order: View[] = ["destapado", "nuvens", "nevoeiro", "tapado"];
  return section("miradouros", title, el("p", { class: "resposta" }, night ? tr("É de noite. ", "It is night. ") : "", answer), el("p", {}, why), hills(list, cloud),
    ...shortList(list.sort((x, y) => order.indexOf(x.view) - order.indexOf(y.view) || y.alt - x.alt).map((v) => link(v, VIEW[v.view], v.view)), tr(`Ver os ${list.length} miradouros`, `See all ${list.length} viewpoints`)),
    el("p", { class: "nota" }, tr("É uma estimativa para a próxima hora: comparamos a altura das nuvens medida no aeroporto com a altitude de cada miradouro. As serras costumam ter mais nuvens do que o aeroporto. Para mais tarde não dizemos nada, porque experimentámos a previsão e falhava demasiado.", "This is an estimate for the next hour: we compare the cloud height measured at the airport with the altitude of each viewpoint. The hills often have more cloud than the airport. We say nothing about later on, because we tested the forecast and it was wrong too often.")));
}

function trailsToday(data: Today, trails: Trail[] | null, now: number) {
  const title = tr("Trilhos fechados", "Closed trails"), all = el("p", {}, el("a", { class: "toque", href: `${ROOT}/${id}` }, tr("Ver os trilhos no mapa", "See the trails on the map")));
  if (!data.trails || !trails) return section("trilhos", title, el("p", {}, tr("Não conseguimos ler a lista de trilhos fechados. Vê em ", "We could not read the list of closed trails. See "), el("a", { href: "https://trails.visitazores.com/pt-pt/alertas" }, "trails.visitazores.com"), "."), all);
  const stale = !fresh(data.trails, now);
  const bad = trails.map((t) => ({ t, s: trailState(data.trails, t.codigo, now) })).filter(({ s }) => s.kind !== "livre" && s.kind !== "ilegivel");
  const word: Record<string, string> = { fechado: tr("Fechado", "Closed"), parcial: tr("Fechado em parte", "Partly closed"), manutencao: tr("Em manutenção", "Under maintenance") };
  return section("trilhos", stale ? tr("Trilhos na última leitura", "Trails at last check") : title, stale && el("p", {}, tr("Estado por confirmar. ", "Status unconfirmed. "), el("a", { href: "https://trails.visitazores.com/pt-pt/alertas" }, tr("Ver alertas oficiais", "Check official alerts"))), bad.length ? el("ul", { class: "sitios" }, ...bad.map(({ t, s }) => el("li", { "data-vista": "tapado" }, el("a", { href: `${ROOT}/${id}/${TRAIL}${t.id}` }, el("strong", named(), t.nome), el("span", {}, word[s.kind] ?? "")))))
    : !stale && el("p", {}, tr("Nenhum trilho desta ilha está na lista de fechados.", "No trail on this island is on the closed list.")), all, el("p", { class: "nota" }, tr(`Turismo dos Açores, ${collected(data.trails, now)}.`, `Visit Azores, ${collected(data.trails, now)}.`)));
}

function events(data: Today, now: number) {
  const today = feastsToday(id, now), day = azoresDay(now), name = (f: Dated) => `${feastText(f.nome)}${f.concelho ? `, ${inTown(f.concelho)}` : ""}`;
  const next = feastsFor(id, now).filter((f) => f.dia > day && !f.costuma)[0], bulls = features.touradas ? data.bullfights?.data.filter((b) => b.date === day) ?? [] : [];
  return section("festas", tr("Festas e feriados", "Festivals and holidays"),
    today.length || bulls.length ? el("ul", { class: "linhas" }, ...today.map((f) => el("li", {}, el("strong", {}, name(f)), isHoliday(f) && el("span", {}, tr("Feriado", "Holiday")))), ...bulls.map((b) => el("li", {}, el("strong", {}, tr("Tourada à corda", "Rope bullfight")), el("span", { lang: "pt" }, [b.parish, b.time].filter(Boolean).join(", ")))))
      : el("p", {}, tr("Hoje não há festas nem feriados no nosso calendário.", "There are no festivals or holidays on our calendar today.")),
    next && el("p", {}, tr("A seguir: ", "Next: "), el("strong", {}, name(next)), `, ${longDay(next.dia)}.`));
}

/** O próximo almoço: hoje até às duas da tarde, depois disso amanhã. */
function lunch(data: Today, now: number) {
  const today = azoresDay(now), hour = Number(azoresTime(new Date(now).toISOString()).slice(0, 2)), day = hour < 14 ? today : addDays(today, 1), name = day === today ? tr("hoje", "today") : tr("amanhã", "tomorrow");
  const hours = fresh(data.hours, now)?.data.find((h) => h.island === id)?.hours.filter((h) => azoresDay(Date.parse(h.time)) === day && ["12", "13", "14"].includes(azoresTime(h.time).slice(0, 2))) ?? [];
  const rain = hours.reduce((s, h) => s + h.rain, 0), gust = Math.max(0, ...hours.map((h) => h.gust)), storm = hours.some((h) => h.code >= 95);
  const verdict = !hours.length ? tr("Não temos previsão para a hora do almoço.", "We have no forecast for lunchtime.")
    : storm ? tr(`Ao almoço ${name} pode haver trovoada.`, `There may be thunder at lunchtime ${name}.`)
    : rain >= 0.3 ? tr(`Ao almoço ${name} deve chover.`, `Rain is likely at lunchtime ${name}.`)
    : gust >= 50 ? tr(`Ao almoço ${name} não deve chover, mas há vento forte.`, `It should be dry at lunchtime ${name}, but very windy.`)
    : tr(`Ao almoço ${name} preveem-se ${Math.round(hours[Math.floor(hours.length / 2)]!.temp)}° e tempo seco.`, `Lunchtime ${name} should be dry and ${Math.round(hours[Math.floor(hours.length / 2)]!.temp)}°.`);
  const sunday = data.forecast?.data.find((d) => d.island === id && d.date > day && new Date(`${d.date}T12:00:00Z`).getUTCDay() === 0), sky = sunday && weatherName(sunday.weatherType);
  const holiday = feastsFor(id, now, 2).some((f) => f.dia === day && !f.costuma && (f.tipo === "nacional" || f.tipo === "regional"));
  const rank = (k: string) => ["horas", "sempre", "militar", "sem-dados", "encerrado"].indexOf(k);
  const rows = parques.map((p) => ({ p, s: openOn(p.horas, day, holiday) })).sort((a, b) => rank(a.s.kind) - rank(b.s.kind));
  const said = (s: (typeof rows)[number]["s"]) => s.kind === "sempre" ? tr("Sempre aberto", "Always open") : s.kind === "horas" ? tr(`Aberto ${name}, das ${s.from} às ${s.to}`, `Open ${name}, ${s.from} to ${s.to}`) : s.kind === "encerrado" ? tr(`Encerrado ${name}`, `Closed ${name}`) : s.kind === "militar" ? tr("Horário marcado pelo quartel", "Hours set by the army barracks") : tr("Horário por confirmar", "Opening hours not confirmed");
  return section("merendas", tr("Almoço ao ar livre", "Lunch outdoors"), el("p", { class: "resposta" }, verdict),
    sky && el("p", {}, tr(`Domingo: ${sky.toLowerCase()}${sunday.rainProb === null ? "" : `, ${Math.round(sunday.rainProb)}% de hipótese de chuva`}.`, `Sunday: ${sky.toLowerCase()}${sunday.rainProb === null ? "" : `, ${Math.round(sunday.rainProb)}% chance of rain`}.`)),
    rows.length ? el("div", {}, ...shortList(rows.map(({ p, s }) => el("li", { id: `parque-${p.id}`, ...(s.kind === "encerrado" && { "data-vista": "tapado" }) }, el("a", { href: map(p) }, el("strong", named(), p.nome), el("small", {}, p.tem.map((k) => HAS[k]).join(", ")), el("span", {}, said(s))))), tr(`Ver os ${rows.length} parques`, `See all ${rows.length} parks`)))
      : el("p", {}, tr("Ainda não confirmámos nenhum parque de merendas no Corvo.", "We have not confirmed any picnic area on Corvo yet.")),
    rows.length > 0 && el("p", { class: "nota" }, tr("Parques, horários e equipamentos: Recursos Florestais e Governo dos Açores, dezembro de 2026. Em feriados o horário pode mudar.", "Parks, hours and facilities: Azores Forestry Services and Government, December 2026. Hours may change on public holidays.")));
}

function tonight(data: Today, now: number) {
  const hours = fresh(data.hours, now)?.data.find(h => h.island === id), today = azoresDay(now);
  const sun = hours?.sun.find(s => azoresDay(Date.parse(s.sunset)) === today);
  const moon = moonAt(sun ? Date.parse(sun.sunset) + 3 * H : now);
  const sky = sun && hours ? nightClouds(hours.hours, sun.sunset) : null;
  const clouds = sky === "limpo" ? tr("O céu deve estar limpo.", "The sky should be clear.") : sky === "abertas" ? tr("Deve haver nuvens, com abertas.", "Expect cloud with some gaps.") : sky === "tapado" ? tr("O céu deve estar tapado.", "The sky will probably be overcast.") : tr("Não temos previsão das nuvens para esta noite.", "We have no cloud forecast for tonight.");
  const shower = nextShower(today), light = Math.round(moon.lit * 100);
  return section("ceu", tr("O céu esta noite", "Tonight's sky"),
    el("div", { class: "noite" }, moonDrawing(moon.angle), el("div", {},
      el("strong", {}, moon.name), el("span", {}, tr(`${light}% iluminada`, `${light}% lit`)),
      sun && el("span", { class: "ocaso" }, tr("Pôr do sol", "Sunset"), " · ", azoresTime(sun.sunset)))),
    el("p", { class: "resposta" }, clouds),
    shower && el("div", { class: "meteoros" },
      el("span", {}, tr("Estrelas cadentes", "Shooting stars")),
      el("strong", {}, shower.name),
      el("p", {}, tr(`Pico por volta de ${longDay(shower.peak)}.`, `Peak around ${longDay(shower.peak)}.`),
        moonAt(Date.parse(shower.peak)).lit > 0.6 ? tr(" A luz da Lua pode dificultar a observação.", " Moonlight may make viewing harder.") : tr(" A luz da Lua não deve atrapalhar.", " Moonlight is unlikely to interfere."))),
    el("p", { class: "nota" }, "Open-Meteo · International Meteor Organization"));
}

const pair = Array.from(document.querySelectorAll<HTMLTemplateElement>("template[data-descoberta]"), template => ({
  template, key: template.dataset.descoberta!, months: template.dataset.meses ? template.dataset.meses.split(",").map(Number) : [],
}));

function discovery(month: number, now: number, data: Today, conditions: Answer, trails: Trail[]) {
  const repeated = new Set(conditions.choices.map(({ to }) =>
    to.startsWith(TRAIL) ? `${id}/trilho/${to.slice(TRAIL.length)}` : `${id}/praia/${to}`));
  const story = chooseStory(pair, month, repeated);
  if (!story) return null;
  const [, kind, slug] = story.key.split("/");
  const trail = kind === "trilho" ? trails.find(t => t.id === slug) : undefined;
  const article = story.template.content.cloneNode(true) as DocumentFragment;
  const suitable = () => {
    if (conditions.mood !== "bem" || (kind === "trilho" && !trail)) return false;
    if (!canVisit(data, id, now, trail)) return false;
    if (kind === "miradouro") {
      const airport = airportNow(fresh(data.clouds, now), id, now), point = miradouros.find(v => v.id === slug);
      return airport && point && viewFrom(point.alt, airport) === "destapado";
    }
    // A praia só ganha ligação se a avaliação local do mar também a escolheu.
    if (kind === "praia") return repeated.has(story.key);
    return true;
  };
  if (!suitable()) article.querySelector(".ver-local")?.remove();
  return { article, topics: story.template.dataset.temas?.split(",") ?? [] };
}

function nature(now: number, data: Today, conditions: Answer, trails: Trail[]) {
  const month = Number(azoresDay(now).slice(5, 7)), name = new Intl.DateTimeFormat(LOCALE, { month: "long", timeZone: "UTC" }), m = (n: number) => name.format(Date.UTC(2027, n - 1, 15));
  const ahead = Array.from({ length: 11 }, (_, i) => ((month + i) % 12) + 1), here = NATURE.filter((n) => n.islands === "todas" || n.islands.includes(id));
  const next = ahead.map((k) => ({ k, n: here.find((n) => n.months.includes(k) && !n.months.includes(((k + 10) % 12) + 1)) })).find((x) => x.n);
  const local = discovery(month, now, data, conditions, trails);
  const topics = natureIn(month, id).filter(n => !local?.topics.includes(n.id));
  const lines = topics.map(n => el("li", {}, el("strong", {}, tr(...n.name)), el("span", {}, tr(...n.text))));
  return section("natureza", tr(`A natureza em ${m(month)}`, `Nature in ${m(month)}`), local?.article,
    el("ul", { class: "linhas" }, ...lines.slice(0, 1)),
    lines.length > 1 && el("details", {}, el("summary", {}, tr(`Mais em ${m(month)}`, `More in ${m(month)}`)), el("ul", { class: "linhas" }, ...lines.slice(1))),
    next && el("p", {}, tr("A seguir: ", "Next: "), el("strong", {}, tr(...next.n!.name)), tr(`, em ${m(next.k)}.`, `, in ${m(next.k)}.`)), el("p", {}, el("a", { class: "toque", href: `${ROOT}/natureza` }, tr("Ver o ano inteiro", "See the whole year"))));
}


const fuel: FuelPrice[] = JSON.parse(box.dataset.precos!);
function handy(now: number) {
  const prices = fuelAt(fuel, now);
  const road = ["Gasolina 95", "Gasóleo"].flatMap(product => prices.filter(p => p.now.product === product));
  const day = azoresDay(now), month = road[0]?.now.validFrom;
  const current = month && fuelIsCurrent(month, now);
  const pending = current && day.slice(5, 7) !== addDays(day, 4).slice(5, 7) && !road.some(p => p.next);
  const label = !month ? tr("Sem preços para esta data", "No prices for this date")
    : current ? tr(`Máximos por litro · ${monthName(month)}`, `Maximum per litre · ${monthName(month)}`)
    : tr(`Preços de ${monthName(month)}. Falta confirmar os novos.`, `Prices from ${monthName(month)}. New prices not confirmed yet.`);
  const heading = el("div", { class: "abastecer" },
    el("h3", {}, tr("Combustíveis", "Fuel")),
    el("p", { class: current ? "periodo" : "periodo antigo" }, label),
    el("dl", {}, ...road.map(({ now: f, next }) => el("div", {},
      el("dt", {}, f.product === "Gasolina 95" ? tr("Gasolina 95", "Petrol 95") : tr("Gasóleo", "Diesel")),
      el("dd", {}, euros(f.priceEur), next && el("small", {},
        tr(`A 1 de ${monthName(next.validFrom).split(" ")[0]}`, `On 1 ${monthName(next.validFrom).split(" ")[0]}`),
        el("b", {}, euros(next.priceEur)), fuelChange(f.priceEur, next.priceEur)))))),
    pending && el("p", { class: "pendente" }, tr("Os preços mudam no dia 1. Ainda não confirmámos os do próximo mês no Jornal Oficial.", "Prices change on the 1st. We haven't confirmed next month's prices in the Official Journal yet.")),
    el("a", { href: `${ROOT}/util/${id}#combustiveis` }, tr("Todos os preços e fonte oficial", "All prices and official source")));
  return section("util", tr("Serviços na ilha", "Island services"), heading, el("ul", { class: "linhas" },
    el("li", {}, el("a", { href: `${ROOT}/util/${id}#servico` }, el("strong", {}, tr("Farmácia de serviço", "Pharmacy on duty")), el("span", {}, tr("Qual está aberta agora no teu concelho", "Which one is open now in your town")))),
    el("li", {}, el("a", { href: `${ROOT}/util/${id}` }, el("strong", {}, tr("Telefones úteis", "Useful phone numbers")), el("span", {}, tr("Saúde, bombeiros e polícia", "Health, fire and police"))))));
}

// O destino pode chegar depois da navegação, quando o browser já procurou a âncora.
function markPlace() {
  box.querySelector('[aria-current="location"]')?.removeAttribute("aria-current");
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".sitios li")) {
    target.setAttribute("aria-current", "location");
    const details = target.closest("details");
    if (details) details.open = true;
  }
  return target;
}
const share = createShare(id);
function followAnchor() {
  const target = markPlace();
  const open = target === share.node;
  share.show(open);
  if (open) share.node.focus({ preventScroll: true });
  if (target?.id === "resumo-hoje") box.querySelector<HTMLAnchorElement>(".postal")?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: target.matches(".sitios li") ? "center" : "start" });
}
addEventListener("hashchange", () => { if (box.getAttribute("aria-busy") === "false") followAnchor(); });

let latest: Today | undefined, beaches: Beach[] = [], paths: Trail[] | null = null;
let refresh: number, sequence = 0, last = 0;
const announcements = el("div", { class: "avisos", "aria-live": "polite" });
const summary = el("div");
const rest = el("div");

// Manter os detalhes abertos e o foco quando uma leitura envelhece.
function replaceContent(parent: HTMLElement, ...nodes: HTMLElement[]) {
  const old = [...parent.querySelectorAll("details")];
  const focus = document.activeElement;
  const selector = "a, button, summary";
  const index = [...parent.querySelectorAll(selector)].findIndex(n => n === focus);
  parent.replaceChildren(...nodes);
  parent.querySelectorAll("details").forEach((d, i) => { d.open = !!old[i]?.open; });
  if (index >= 0) {
    const next = parent.querySelectorAll<HTMLElement>(selector)[index];
    if (next && next.textContent === focus?.textContent) next.focus({ preventScroll: true });
  }
}

function render() {
  if (!latest) return;
  const t = Date.now(), first = box.getAttribute("aria-busy") === "true";
  const data = latest, warnings = data.warnings;
  const where = createWhere(data, id, beaches, paths ?? [], "h2");
  const seasonal = pair.find(s => s.months.includes(Number(azoresDay(t).slice(5, 7))));
  const conditions = where.set(0, t, seasonal?.key.split("/trilho/")[1]);
  const story = nature(t, data, conditions, paths ?? []);
  const alerts = warningBlocks(warnings, id, t, 0, t);
  if (announcements.textContent !== alerts.map(n => n.textContent).join("")) announcements.replaceChildren(...alerts);
  const report = weather(data, t);
  if (conditions.when && conditions.when === report.querySelector(".frase")?.textContent) {
    where.node.querySelector("p")!.textContent = conditions.text;
  }
  replaceContent(summary, report);
  // O aviso e a próxima mudança já estão no resumo. Só repetir o painel se trouxer locais.
  replaceContent(rest, story, ...(conditions.choices.length ? [where.node] : []),
    views(data, t), lunch(data, t), tonight(data, t), trailsToday(data, paths, t), events(data, t), handy(t));
  share.update(data, story);
  document.querySelector("#dia")!.textContent = capital(longDay(azoresDay(t)));
  if (first) {
    box.replaceChildren(announcements, summary, share.node, rest);
    box.setAttribute("aria-busy", "false");
    if (location.hash) followAnchor();
  } else markPlace();

  // As horas de início e fim dos avisos não têm de coincidir com a hora inteira.
  const deadlines = [hourStart(t) + H,
    ...[warnings, data.now, data.hours, data.sea, data.trails, data.clouds].map(f => f ? Date.parse(f.staleAfter) : 0),
    ...(warnings?.data ?? []).flatMap(w => [Date.parse(w.start), Date.parse(w.end)]),
    ...(data.hours?.data.find(h => h.island === id)?.sun ?? []).flatMap(s => [Date.parse(s.sunrise), Date.parse(s.sunset)]),
  ].filter(time => time > t);
  clearTimeout(refresh);
  refresh = window.setTimeout(() => {
    render();
    if (navigator.onLine && Date.now() - last >= 600_000) void load();
  }, Math.min(600_000, Math.min(...deadlines) - t + 1));
}

async function load() {
  const request = ++sequence;
  const read = async <T>(file: string): Promise<File<T> | null> => {
    try {
      const r = await fetch(`${box.dataset.url}/${file}`, { cache: "no-cache", signal: AbortSignal.timeout(10_000) });
      const b = await r.json();
      if (file === "warnings.json" && (r.headers.get("x-guardado") || r.headers.get("x-dados-antigos"))) b.staleAfter = new Date(0).toISOString();
      return r.ok && Array.isArray(b?.data) && Number.isFinite(Date.parse(b.fetchedAt)) && Number.isFinite(Date.parse(b.staleAfter)) ? b : null;
    } catch { return null; }
  };
  const [now, hours, sea, warnings, forecast, trails, clouds, bullfights, shores, routes] = await Promise.all([read<Now>("now.json"), read<Hours>("hours.json"), read<Sea>("sea.json"), read<Warning>("warnings.json"), read<DailyForecast>("forecast.json"), read<TrailStatus>("trails.json"), read<Airport>("clouds.json"),
    features.touradas && id === "terceira" ? read<Bullfight>("bullfights.json") : null, import("../data/praias.json").then((m) => m.default as unknown as Record<string, Beach[]>, () => null), import("../data/trilhos.json").then((m) => m.default as unknown as Record<string, Trail[]>, () => null)]);
  if (request !== sequence) return;
  beaches = shores?.[id] ?? [];
  paths = routes?.[id] ?? null;
  const previous = latest?.warnings;
  latest = { now, hours, sea, warnings: warnings ?? (previous && { ...previous, staleAfter: new Date(0).toISOString() }) ?? null,
    forecast, trails, clouds, bullfights, quakes: null as File<Quake> | null, felt: null as File<Felt> | null };
  last = Date.now();
  if (navigator.onLine) render();
  else offline();
}

function offline() {
  if (!latest) return;
  ++sequence;
  // Conservar o último aviso lido, sem o confirmar de novo ao recuperar a ligação.
  if (latest.warnings) latest.warnings = { ...latest.warnings, staleAfter: new Date(0).toISOString() };
  render();
}
document.querySelector("#dia")!.textContent = capital(longDay(azoresDay(Date.now())));
void load();
addEventListener("offline", offline);
addEventListener("online", () => void load());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  render();
  if (navigator.onLine && Date.now() - last >= 600_000) void load();
});
