/** O que se lê quando uma ilha está aberta. Um bloco sem conteúdo não aparece; um bloco ilegível di-lo. */
import type { DailyForecast, Now, Quake, Sea, Warning } from "@acores/core";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { WEATHER_TYPES } from "@acores/core/tables";
import { seaNow, skyText, warningsFor } from "@acores/core/view";

export type File<T> = { fetchedAt: string; staleAfter: string; data: T[] };
export type Data = { now: File<Now> | null; sea: File<Sea> | null; warnings: File<Warning> | null; forecast: File<DailyForecast> | null; quakes: File<Quake> | null };
export const LEVEL = { yellow: ["amarelo", "#F7D038"], orange: ["laranja", "#FF9A3C"], red: ["vermelho", "#FF6B5E"] } as const;

type Child = Node | string | null | false | undefined;
export function el(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children.filter((c): c is Node | string => !!c));
  return e;
}
export function warningIcon(level: keyof typeof LEVEL): SVGElement {
  const t = document.createElement("template");
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 23 21H1Z" fill="${LEVEL[level][1]}"/><path d="M12 9v6m0 2.2v1.6" stroke="#0B2530" stroke-width="2.2"/></svg>`;
  return t.content.firstChild as SVGElement;
}
const ipma = () => el("a", { href: "https://www.ipma.pt/" }, "ipma.pt");
export const decimal = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const collected = (f: File<unknown>, now: number) =>
  now > Date.parse(f.staleAfter) ? `dados das ${azoresTime(f.fetchedAt)}, pode ter mudado` : `recolhido às ${azoresTime(f.fetchedAt)}`;
const day = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ }).format(d);

export function warningBlocks(file: Data["warnings"], island: IslandId, name: string, now: number): HTMLElement[] {
  const view = warningsFor(file, island, now);
  if (view.kind === "ilegivel") return [el("p", { class: "aviso" }, el("span", {}, "Não conseguimos ler os avisos do IPMA. Vê em ", ipma(), "."))];
  const out = view.active.map((w) => el("p", { class: "aviso" }, warningIcon(w.level),
    el("strong", {}, `Aviso ${LEVEL[w.level][0]}: ${w.type.toLowerCase()}`),
    el("span", {}, [w.text, `Até às ${azoresTime(w.end)} de ${new Intl.DateTimeFormat("pt-PT", { timeZone: AZORES_TZ, day: "numeric", month: "long" }).format(new Date(w.end))}.`].filter(Boolean).join(" "))));
  if (!out.length) out.push(el("p", {}, `Sem avisos para ${name}.`));
  if (view.stale) out.push(el("p", { class: "nota" }, `Avisos das ${azoresTime(view.fetchedAt)}, pode ter mudado.`));
  return out;
}

export function panel(data: Data, id: IslandId, now: number): HTMLElement[] {
  const island = ISLANDS.find((i) => i.id === id)!;
  const out: HTMLElement[] = [el("p", { class: "lugar" }, `Grupo ${island.group}`), el("h2", {}, island.name)];

  const n = data.now?.data.find((x) => x.island === id);
  if (data.now && n) {
    out.push(el("p", { class: "hoje" }, el("b", {}, `${Math.round(n.temp)}°`), ` ${skyText(n)}, vento a ${Math.round(n.wind)} km/h com rajadas de ${Math.round(n.gust)}`),
      el("p", { class: "nota" }, `Estimativa para ${island.ipmaPlace}, ${collected(data.now, now)}. Sol das ${azoresTime(n.sunrise)} às ${azoresTime(n.sunset)}, hora dos Açores.`));
  } else out.push(el("p", { class: "hoje" }, "Não conseguimos ler o tempo. Vê em ", ipma(), "."));
  out.push(...warningBlocks(data.warnings, id, island.name, now));

  out.push(el("h3", {}, "Mar"));
  const coasts = data.sea ? seaNow(data.sea.data, id, now) : [];
  if (data.sea && coasts.length) {
    out.push(el("table", {}, el("tbody", {}, ...coasts.map((c) => el("tr", {},
      el("th", { scope: "row" }, `Costa ${c.coast}`),
      el("td", {}, c.height === null ? "sem valor de ondulação" : `ondas de ${decimal(c.height)} m`),
      el("td", { class: "n" }, c.seaTemp === null ? "" : `água a ${Math.round(c.seaTemp)}°`))))),
      el("p", { class: "nota" }, `Estimativa ao largo, ${collected(data.sea, now)}. Não usar para navegação.`));
  } else out.push(el("p", {}, "Não conseguimos ler o estado do mar. Vê em ", ipma(), "."));

  out.push(el("h3", {}, "Próximos dias"));
  const today = day(new Date(now)), tomorrow = day(new Date(now + 86_400_000));
  const days = data.forecast?.data.filter((d) => d.island === id && d.date >= today) ?? [];
  if (data.forecast && days.length) {
    const weekday = new Intl.DateTimeFormat("pt-PT", { weekday: "long", timeZone: "UTC" });
    const label = (d: string) => (d === today ? "hoje" : d === tomorrow ? "amanhã" : weekday.format(new Date(`${d}T12:00:00Z`)).replace("-feira", ""));
    out.push(el("table", {}, el("tbody", {}, ...days.map((d) => el("tr", {},
      el("th", { scope: "row" }, label(d.date)),
      el("td", {}, (d.weatherType !== null && WEATHER_TYPES[d.weatherType]) || "sem informação"),
      el("td", { class: "n" }, d.rainProb === null ? "" : `chuva ${Math.round(d.rainProb)}%`),
      el("td", { class: "n" }, d.tMin === null || d.tMax === null ? "" : `${Math.round(d.tMin)}° a ${Math.round(d.tMax)}°`))))),
      el("p", { class: "nota" }, `IPMA, para ${island.ipmaPlace}, ${collected(data.forecast, now)}.`));
  } else out.push(el("p", {}, "Não conseguimos ler a previsão. Vê em ", ipma(), "."));

  const quakes = data.quakes?.data.filter((q) => q.nearest === id && (q.distanceKm ?? 999) <= 100 && now - Date.parse(q.time) < 7 * 86_400_000).slice(0, 4) ?? [];
  if (!data.quakes || quakes.length) out.push(el("h3", {}, "Sismos perto, últimos 7 dias"));
  if (!data.quakes) out.push(el("p", {}, "Não conseguimos ler os sismos. Vê em ", ipma(), "."));
  else if (quakes.length) {
    const when = new Intl.DateTimeFormat("pt-PT", { timeZone: AZORES_TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    out.push(el("table", {}, el("tbody", {}, ...quakes.map((q) => el("tr", {},
      el("th", { scope: "row" }, q.magnitude === null ? "sem valor" : decimal(q.magnitude)),
      el("td", {}, `a ${q.distanceKm} km${q.felt ? `, ${q.felt}` : ""}`),
      el("td", { class: "n" }, when.format(new Date(q.time))))))),
      el("p", { class: "nota" }, `IPMA, ${collected(data.quakes, now)}. O IPMA não lista todos os microssismos. Para a vigilância sismovulcânica, consulta o CIVISA.`));
  }
  return out;
}
