/** A ilha aberta: o corte vivo, a régua das horas, os próximos dias e os sismos. Um bloco ilegível di-lo; nunca desaparece calado. */
import { EN, LOCALE, ROOT, tr } from "@acores/core/lang";
import type { DailyForecast, Felt, Hours, Now, Quake, Sea, TrailStatus, Warning } from "@acores/core";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import type { Bullfight } from "@acores/core/touradas";
import { weatherName } from "@acores/core/tables";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { hourAt, lightAt, seaNow, skyText, sunAt, uvName, warningType, warningsFor, windName } from "@acores/core/view";
import { createSection, type Slice } from "./corte.ts";
import { decimal, el } from "./dom.ts";
import { createRuler, hourLabel, hourStart, upcoming } from "./horas.ts";
import { icon, iconFor } from "./icones.ts";
import { clock, collected, feltItem, type File } from "./sentidos.ts";

export type Data = { now: File<Now> | null; hours: File<Hours> | null; sea: File<Sea> | null; warnings: File<Warning> | null; forecast: File<DailyForecast> | null; quakes: File<Quake> | null; felt: File<Felt> | null; trails: File<TrailStatus> | null; bullfights?: File<Bullfight> | null };
export const LEVEL = { yellow: [tr("amarelo", "yellow"), "#F7D038"], orange: [tr("laranja", "orange"), "#FF9A3C"], red: [tr("vermelho", "red"), "#FF6B5E"] } as const;
export const NIGHT = { dia: 0, crepusculo: 0.35, noite: 1 } as const;

export function warningIcon(level: keyof typeof LEVEL, fill: string = LEVEL[level][1], mark = "#0B2530"): SVGElement {
  const t = document.createElement("template");
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 23 21H1Z" fill="${fill}"/><path d="M12 9v6m0 2.2v1.6" stroke="${mark}" stroke-width="2.2"/></svg>`;
  return t.content.firstChild as SVGElement;
}
const dayMonth = (at: string) => new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, day: "numeric", month: "long" }).format(new Date(at));
const ipma = () => el("a", { href: "https://www.ipma.pt/" }, "ipma.pt");
const day = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ }).format(d);
export const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** O estado do tempo na hora escolhida. Na hora atual conta o valor de agora; nas outras, a previsão. */
export function weatherAt(data: Data, id: IslandId, offset: number, now: number) {
  const t = offset ? hourStart(now) + offset * 3_600_000 : now;
  // sem rede, o "agora" envelhece: passa a valer a previsão feita para esta hora; seis horas depois de recolhido já não diz nada
  const got = data.now?.data.find((x) => x.island === id) ?? null, planned = hourAt(data.hours?.data ?? [], id, t), old = data.now ? now - Date.parse(data.now.fetchedAt) : 0;
  const live = data.now && now <= Date.parse(data.now.staleAfter) ? got : planned ?? (old < 6 * 3_600_000 ? got : null);
  const w = offset ? planned : live;
  const sun = sunAt(data.hours?.data ?? [], id, t) ?? got;
  return { t, w, sun, light: sun ? lightAt(sun, t) : ("noite" as const), sea: data.sea ? seaNow(data.sea.data, id, t) : [] };
}

/** Onde vai o sol, de 0 ao nascer a 1 ao pôr; null de noite. */
export function sunSpan(sun: { sunrise: string; sunset: string } | null, t: number): number | null {
  const k = sun ? (t - Date.parse(sun.sunrise)) / (Date.parse(sun.sunset) - Date.parse(sun.sunrise)) : -1;
  return k >= 0 && k <= 1 ? k : null;
}

export function warningBlocks(file: Data["warnings"], id: IslandId, t: number, offset: number, now: number): HTMLElement[] {
  const view = warningsFor(file, id, now, t);
  if (view.kind === "ilegivel") return [el("p", { class: "aviso ilegivel" }, el("span", {}, tr("Não conseguimos ler os avisos do IPMA. Vê em ", "We could not read the weather warnings. See "), ipma(), "."))];
  const stale = view.stale ? tr(` Avisos das ${clock(view.fetchedAt, now)}, pode ter mudado.`, ` Warnings from ${clock(view.fetchedAt, now)}, may have changed.`) : "";
  if (!view.active.length) return [el("p", { class: "calmo" }, tr(`Sem avisos ${offset ? "emitidos para esta hora" : "para esta ilha"}.${stale}`, `No warnings ${offset ? "issued for this hour" : "for this island"}.${stale}`))];
  return view.active.map((w) => el("p", { class: "aviso", "data-nivel": w.level }, warningIcon(w.level, "#0B2530", LEVEL[w.level][1]),
    el("span", {}, el("strong", {}, tr(`Aviso ${LEVEL[w.level][0]}: ${warningType(w.type)}`, `${capital(LEVEL[w.level][0])} warning: ${warningType(w.type)}`)),
      w.text && el("span", EN ? { lang: "pt" } : {}, `${w.text} `), tr(`Até às ${azoresTime(w.end)} de ${dayMonth(w.end)}.`, `Until ${azoresTime(w.end)} on ${dayMonth(w.end)}.`) + stale)));
}

function days(data: Data, id: IslandId, place: string, now: number): HTMLElement[] {
  const today = day(new Date(now)), tomorrow = day(new Date(now + 86_400_000));
  const list = data.forecast?.data.filter((d) => d.island === id && d.date >= today) ?? [];
  if (!data.forecast || !list.length) return [el("h3", {}, tr("Próximos dias", "Next days")), el("p", {}, tr("Não conseguimos ler a previsão. Vê em ", "We could not read the forecast. See "), ipma(), ".")];
  const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: "long", timeZone: "UTC" });
  const label = (d: string) => capital(d === today ? tr("hoje", "today") : d === tomorrow ? tr("amanhã", "tomorrow") : weekday.format(new Date(`${d}T12:00:00Z`)).replace("-feira", ""));
  const temps = list.flatMap((d) => (d.tMin === null || d.tMax === null ? [] : [d.tMin, d.tMax]));
  const lo = Math.min(...temps), span = Math.max(4, Math.max(...temps) - lo);
  return [el("h3", {}, tr("Próximos dias", "Next days")),
    el("ol", { class: "dias" }, ...list.map((d) => el("li", {},
      el("strong", {}, label(d.date)), icon(iconFor(d.weatherType)),
      el("span", { class: "ceu" }, weatherName(d.weatherType) || tr("Sem informação", "No information"),
        d.rainProb !== null && el("small", {}, tr(`${Math.round(d.rainProb)}% de chuva`, `${Math.round(d.rainProb)}% chance of rain`))),
      d.tMin === null || d.tMax === null ? el("span", { class: "amplitude" }, tr("sem valor", "no value")) : el("span", { class: "amplitude", style: `--a:${((d.tMin - lo) / span) * 100}%;--b:${((d.tMax - lo) / span) * 100}%` },
        el("span", { class: "so-leitor" }, tr("de ", "from ")), `${Math.round(d.tMin)}°`, el("span", { class: "so-leitor" }, tr(" a ", " to ")), el("i", { "aria-hidden": "true" }), `${Math.round(d.tMax)}°`)))),
    el("p", { class: "nota" }, tr(`IPMA, para ${place}, ${collected(data.forecast, now)}.`, `IPMA, for ${place}, ${collected(data.forecast, now)}.`))];
}

function felt(data: Data, id: IslandId, now: number): HTMLElement[] {
  const link = el("a", { href: `${ROOT}/sismos#${id}` }, tr("Ver onde se sentiram", "See where they were felt"));
  if (!data.felt) return [el("h3", {}, tr("Sismos sentidos", "Felt earthquakes")), el("p", {}, tr("Não conseguimos ler os comunicados do CIVISA. Vê na ", "We could not read the CIVISA statements. See "), el("a", { href: "https://www.prociv.azores.gov.pt/alertas" }, tr("Proteção Civil", "Civil Protection")), ".")];
  const list = data.felt.data.filter((f) => f.islands.includes(id) && now - Date.parse(f.time) < 30 * 86_400_000).slice(0, 3);
  if (!list.length) return [];
  return [el("h3", {}, tr("Sismos sentidos na ilha, últimos 30 dias", "Earthquakes felt on the island, last 30 days")), el("ul", { class: "sentidos" }, ...list.map(feltItem)),
    el("p", { class: "nota" }, link, tr(`. Comunicados do CIVISA pela Proteção Civil, ${collected(data.felt, now)}.`, `. CIVISA statements via Civil Protection, ${collected(data.felt, now)}.`))];
}

function quakes(data: Data, id: IslandId, now: number): HTMLElement[] {
  if (!data.quakes) return [el("h3", {}, tr("Sismos perto", "Earthquakes nearby")), el("p", {}, tr("Não conseguimos ler os sismos. Vê em ", "We could not read the earthquakes. See "), ipma(), ".")];
  const list = data.quakes.data.filter((q) => q.nearest === id && (q.distanceKm ?? 999) <= 100 && now - Date.parse(q.time) < 7 * 86_400_000).slice(0, 4);
  if (!list.length) return [];
  const when = new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  return [el("h3", {}, tr("Sismos perto, últimos 7 dias", "Earthquakes nearby, last 7 days")),
    el("ul", { class: "sismos" }, ...list.map((q) => el("li", {},
      el("i", { "aria-hidden": "true", style: `--r:${(0.5 + 0.42 * (q.magnitude ?? 1)).toFixed(2)}rem` }),
      el("strong", {}, q.magnitude === null ? tr("sem valor", "no value") : decimal(q.magnitude)),
      el("span", {}, tr(`a ${q.distanceKm} km`, `${q.distanceKm} km away`), el("small", {}, `${when.format(new Date(q.time))}${q.felt ? `, ${q.felt}` : ""}`))))),
    el("p", { class: "nota" }, tr(`Magnitude. IPMA, ${collected(data.quakes, now)}. O IPMA não lista todos os microssismos. Para a vigilância sismovulcânica, consulta o CIVISA.`, `Magnitude. IPMA, ${collected(data.quakes, now)}. IPMA does not list every microquake. For volcano monitoring, see CIVISA.`))];
}

export function createPanel(data: Data, id: IslandId, slice: Slice | null, now: number, onHour: (offset: number) => void) {
  const island = ISLANDS.find((i) => i.id === id)!;
  const temp = el("p", { class: "temp" }), phrase = el("p", { class: "frase" }), alerts = el("div", { class: "avisos" });
  const canvas = el("canvas", { "aria-hidden": "true" }) as HTMLCanvasElement;
  const north = el("p", { class: "lado norte" }), south = el("p", { class: "lado sul" }), wind = el("p", { class: "lado vento" });
  const when = el("h3", { class: "quando", "aria-live": "off" });
  const back = el("button", { type: "button", class: "voltar" }, tr("Voltar a agora", "Back to now"));
  back.addEventListener("click", () => { onHour(0); ruler?.input.focus(); });
  const hours = data.hours?.data.find((h) => h.island === id);
  const ruler = hours && upcoming([hours], id, now).length ? createRuler(hours, now, onHour) : null;
  const section = slice && canvas.getContext("2d") ? createSection(canvas, slice) : null;
  const facts = el("p", { class: "nota" });

  const nodes = [
    el("div", { class: "titulo" }, el("h2", {}, island.name), temp), phrase, alerts,
    el("div", { class: "corte" }, section && canvas, el("div", { class: "legenda" }, north, wind, south)),
    el("p", { class: "nota" }, data.sea ? tr(`A ilha vista de oeste, com altura e ondas exageradas. Mar: estimativa ao largo, ${collected(data.sea, now)}. Não usar para navegação.`, `The island seen from the west, with height and waves exaggerated. Sea: offshore estimate, ${collected(data.sea, now)}. Not for navigation.`) : tr("A ilha vista de oeste, com a altura exagerada.", "The island seen from the west, with height exaggerated.")),
    el("div", { class: "horas" }, el("div", { class: "cabeca" }, when, ruler && back), ...(ruler ? ruler.nodes : [el("p", {}, tr("Não conseguimos ler a previsão das próximas horas.", "We could not read the forecast for the next hours."))]), facts),
    el("div", { class: "bloco" }, ...days(data, id, island.ipmaPlace, now)),
    el("div", { class: "bloco" }, ...felt(data, id, now)),
    el("div", { class: "bloco" }, ...quakes(data, id, now)),
  ];

  function set(offset: number) {
    const { t, w, sun, light, sea } = weatherAt(data, id, offset, now);
    temp.textContent = w ? `${Math.round(w.temp)}°` : "";
    phrase.replaceChildren(...(w ? [tr(`${capital(skyText(w))}, com vento de ${windName(w.windDirDeg)} a ${Math.round(w.wind)}\u00a0km/h.`, `${capital(skyText(w))}, wind from the ${windName(w.windDirDeg)} at ${Math.round(w.wind)}\u00a0km/h.`)] : offset ? [tr("Sem previsão para esta hora.", "No forecast for this hour.")] : [tr("Não conseguimos ler o tempo. Vê em ", "We could not read the weather. See "), ipma(), "."]));
    alerts.replaceChildren(...warningBlocks(data.warnings, id, t, offset, now));
    const coast = (side: "norte" | "sul") => sea.find((c) => c.coast === side);
    for (const [node, side] of [[north, "norte"], [south, "sul"]] as const) {
      const c = coast(side);
      node.replaceChildren(el("span", {}, tr(`Mar a ${side}`, side === "norte" ? "Sea, north" : "Sea, south")), el("strong", {}, c && c.height !== null ? `${decimal(c.height)} m` : tr("sem dados", "no data")),
        el("small", {}, c && c.seaTemp !== null ? tr(`água a ${Math.round(c.seaTemp)}°`, `water at ${Math.round(c.seaTemp)}°`) : data.sea ? "" : tr("não conseguimos ler", "could not be read")));
    }
    wind.replaceChildren(el("span", {}, tr("Rajadas", "Gusts")), el("strong", {}, w ? `${Math.round(w.gust)} km/h` : tr("sem dados", "no data")), el("small", {}, w ? tr(`de ${windName(w.windDirDeg)}`, `from the ${windName(w.windDirDeg)}`) : ""));
    when.textContent = offset ? capital(hourLabel(t, offset, now)) : tr("Próximas 24 horas", "Next 24 hours");
    back.hidden = !offset;
    ruler?.set(offset);
    const uv = Math.max(...(hours && ruler ? upcoming([hours], id, now).map((h) => h.uv ?? 0) : [0]));
    const source = offset ? data.hours : data.now;
    facts.textContent = [sun && tr(`Sol das ${azoresTime(sun.sunrise)} às ${azoresTime(sun.sunset)}, hora dos Açores.`, `Sun from ${azoresTime(sun.sunrise)} to ${azoresTime(sun.sunset)}, Azores time.`), ruler && tr(`UV até ${Math.round(uv)}, ${uvName(uv)}.`, `UV up to ${Math.round(uv)}, ${uvName(uv)}.`),
      source && tr(`Open-Meteo, estimativa para ${island.ipmaPlace}, ${collected(source, now)}.`, `Open-Meteo, estimate for ${island.ipmaPlace}, ${collected(source, now)}.`)].filter(Boolean).join(" ");
    section?.set({ cloud: w?.cloud ?? 0, rain: w?.rain ?? 0, wind: w?.wind ?? 0, windFromDeg: w?.windDirDeg ?? 0,
      north: coast("norte")?.height ?? null, south: coast("sul")?.height ?? null, night: NIGHT[light], sun: sunSpan(sun, t) });
  }
  return { nodes, set, stop: () => section?.stop() };
}
