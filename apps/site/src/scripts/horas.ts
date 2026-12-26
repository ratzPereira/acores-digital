/** Régua das horas: temperatura, chuva e vento das próximas 24 horas, com um cursor que manda no site todo. */
import type { Hours } from "@acores/core";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { skyText, windName } from "@acores/core/view";
import { decimal, el } from "./dom.ts";

export const SPAN = 24;
const H = 3_600_000;
const dayOf = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ }).format(new Date(t));
/** "Agora", "hoje às 21:00" ou "amanhã às 04:00". */
export function hourLabel(t: number, offset: number, now: number): string {
  if (!offset) return "agora";
  return `${dayOf(t) === dayOf(now) ? "hoje" : "amanhã"} às ${azoresTime(new Date(t).toISOString())}`;
}
export const hourStart = (now: number) => Math.floor(now / H) * H;
/** As horas seguidas a partir da atual; vazio se a previsão já não chegar para uma régua útil. */
export function upcoming(hours: Hours[] | null, id: string, now: number) {
  const from = hourStart(now);
  const list = hours?.find((x) => x.island === id)?.hours.filter((h) => Date.parse(h.time) >= from).slice(0, SPAN + 1) ?? [];
  return list.length > 6 && Date.parse(list[0]!.time) === from ? list : [];
}
/** Dia e noite ao longo da régua, como fundo. */
export function daylight(sun: Hours["sun"], from: number, hours: number, dark: string, light: string): string {
  const at = (iso: string, d = 0) => `${(((Date.parse(iso) + d - from) / (hours * H)) * 100).toFixed(2)}%`;
  return `linear-gradient(90deg, ${dark} -999%, ${sun.map((s) => `${dark} ${at(s.sunrise, -H)}, ${light} ${at(s.sunrise, H / 2)}, ${light} ${at(s.sunset, -H)}, ${dark} ${at(s.sunset, H / 2)}`).join(", ")})`;
}

export function createRuler(hours: Hours, now: number, onHour: (offset: number) => void) {
  const list = upcoming([hours], hours.island, now), last = list.length - 1, from = hourStart(now);
  const x = (i: number) => (i / last) * 100;
  const temps = list.map((h) => h.temp), min = Math.min(...temps), max = Math.max(...temps);
  const y = (v: number) => 90 - ((v - min) / Math.max(3, max - min)) * 78;
  const line = list.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(h.temp).toFixed(1)}`).join("");
  const wettest = Math.max(...list.map((h) => h.rain));
  const first = list.findIndex((h) => h.rain > 0);
  const svg = (inner: string, cls: string) => {
    const t = document.createElement("template");
    t.innerHTML = `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;
    return t.content.firstChild as SVGElement;
  };
  const bars = el("div", { class: "barras", "aria-hidden": "true" }, ...list.map((h, i) =>
    h.rain > 0 ? el("i", { style: `left:${x(i)}%;height:${Math.max(6, (h.rain / Math.max(1, wettest)) * 100)}%` }) : null));
  const winds = el("div", { class: "ventos", "aria-hidden": "true" }, ...list.map((h, i) => {
    if (i % 4 || i === last && last % 4) return null;
    const arrow = svg('<path d="M50 12v76M22 60l28 28 28-28" vector-effect="non-scaling-stroke"/>', "seta");
    arrow.style.transform = `rotate(${h.windDirDeg}deg)`;
    return el("span", { style: `left:${x(i)}%` }, arrow, String(Math.round(h.wind)));
  }));
  const ticks = el("div", { class: "marcas", "aria-hidden": "true" }, ...list.map((h, i) =>
    i % 4 || i === last && last % 4 ? null : el("span", { style: `left:${x(i)}%` }, i ? azoresTime(h.time).slice(0, 2) : "agora")));
  const dot = el("i", { class: "bola" });
  const input = el("input", { type: "range", min: "0", max: String(last), step: "1", value: "0", "aria-label": "Hora a mostrar" }) as HTMLInputElement;
  input.addEventListener("input", () => onHour(Number(input.value)));
  const strip = (name: string, value: string, body: Node) => el("div", { class: "faixa" }, el("p", {}, el("b", {}, name), ` ${value}`), body);
  const plot = el("div", { class: "grafico" },
    strip("Temperatura", `${Math.round(min)}° a ${Math.round(max)}°`, el("div", { class: "linha" }, svg(`<path class="area" d="${line}L100 100L0 100Z"/><path class="traco" d="${line}" vector-effect="non-scaling-stroke"/>`, "curva"), dot)),
    strip("Chuva", first < 0 ? "não prevista" : `${first ? `a partir das ${azoresTime(list[first]!.time)}` : "já a começar"}, até ${decimal(wettest)} mm por hora`, bars),
    strip("Vento", "em km/h, a seta mostra para onde vai", winds), ticks, el("div", { class: "cursor", "aria-hidden": "true" }), input);
  plot.style.setProperty("--sol-e-noite", daylight(hours.sun, from, last, "transparent", "#F6F3EC1A"));
  const table = el("details", { class: "tabela" }, el("summary", {}, "Ver as horas em tabela"),
    el("table", {}, el("thead", {}, el("tr", {}, ...["Hora", "Céu", "Temp.", "Chuva", "Vento"].map((h) => el("th", { scope: "col" }, h)))),
      el("tbody", {}, ...list.map((h) => el("tr", {}, el("th", { scope: "row" }, azoresTime(h.time)), el("td", {}, skyText(h)), el("td", {}, `${Math.round(h.temp)}°`),
        el("td", {}, `${decimal(h.rain)} mm`), el("td", {}, `${windName(h.windDirDeg)}, ${Math.round(h.wind)}`))))));
  return {
    nodes: [el("p", { class: "dica" }, "Arrasta no gráfico para veres outra hora."), plot, table], input, last,
    set(offset: number) {
      const i = Math.min(offset, last), h = list[i]!;
      input.value = String(i);
      plot.style.setProperty("--h", `${x(i)}%`);
      dot.style.top = `${y(h.temp)}%`;
      input.setAttribute("aria-valuetext", `${hourLabel(Date.parse(h.time), i, now)}: ${Math.round(h.temp)} graus, ${skyText(h)}`);
    },
  };
}
