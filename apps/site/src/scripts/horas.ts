/** Régua das horas: temperatura, chuva e vento das próximas 24 horas, com um cursor que manda no site todo. */
import { tr } from "@acores/core/lang";
import type { Hours } from "@acores/core";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { lightAt, skyText, sunAt, windName } from "@acores/core/view";
import { skyIcon } from "./icones.ts";
import { decimal, el } from "./dom.ts";

export const SPAN = 24;
const H = 3_600_000;
const dayOf = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ }).format(new Date(t));
/** "Agora", "hoje às 21:00" ou "amanhã às 04:00". */
export function hourLabel(t: number, offset: number, now: number): string {
  if (!offset) return tr("agora", "now");
  return tr(`${dayOf(t) === dayOf(now) ? "hoje" : "amanhã"} às ${azoresTime(new Date(t).toISOString())}`, `${dayOf(t) === dayOf(now) ? "today" : "tomorrow"} at ${azoresTime(new Date(t).toISOString())}`);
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

export function createRuler(hours: Hours, now: number, onHour: (offset: number) => void, compact = false) {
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
    i % 4 || i === last && last % 4 ? null : el("span", { style: `left:${x(i)}%` }, i ? azoresTime(h.time).slice(0, 2) : tr("agora", "now"))));
  const dot = el("i", { class: "bola" });
  const input = el("input", { type: "range", min: "0", max: String(last), step: "1", value: "0", "aria-label": tr("Hora a mostrar", "Hour to show") }) as HTMLInputElement;
  input.addEventListener("input", () => onHour(Number(input.value)));
  const strip = (name: string, value: string, body: Node) => el("div", { class: "faixa" }, el("p", {}, el("b", {}, name), ` ${value}`), body);
  const plot = el("div", { class: "grafico" },
    strip(tr("Temperatura", "Temperature"), tr(`${Math.round(min)}° a ${Math.round(max)}°`, `${Math.round(min)}° to ${Math.round(max)}°`), el("div", { class: "linha" }, svg(`<path class="area" d="${line}L100 100L0 100Z"/><path class="traco" d="${line}" vector-effect="non-scaling-stroke"/>`, "curva"), dot)),
    strip(tr("Chuva", "Rain"), first < 0 ? tr("não prevista", "none expected") : `${first ? tr(`a partir das ${azoresTime(list[first]!.time)}`, `from ${azoresTime(list[first]!.time)}`) : tr("já a começar", "starting now")}, ${tr("até", "up to")} ${decimal(wettest)} ${tr("mm por hora", "mm per hour")}`, bars),
    strip(tr("Vento", "Wind"), tr("em km/h, a seta mostra para onde vai", "in km/h, the arrow shows where it blows to"), winds), ticks, el("div", { class: "cursor", "aria-hidden": "true" }), input);
  plot.style.setProperty("--sol-e-noite", daylight(hours.sun, from, last, "transparent", "#F6F3EC1A"));
  const metrics = el("div", { class: "metricas", role: "group", "aria-label": tr("Gráfico por hora", "Hourly chart") });
  if (compact) {
    const strips = [...plot.querySelectorAll<HTMLElement>(".faixa")];
    const controls = strips.map((strip, i) => {
      const b = el("button", { type: "button", "aria-pressed": String(i === 0) }, strip.querySelector("b")!.textContent!);
      strip.hidden = i !== 0;
      b.onclick = () => {
        controls.forEach((c, j) => { c.setAttribute("aria-pressed", String(j === i)); strips[j]!.hidden = j !== i; });
        input.focus({ preventScroll: true });
      };
      return b;
    });
    metrics.append(...controls);
  }
  // Saltos para a previsão. O primeiro ponto é a próxima hora, não uma segunda estimativa de agora.
  const shortcuts = Array.from({ length: 5 }, (_, k) => {
    const index = 1 + Math.round((last - 1) * k / 4);
    const h = list[index]!, time = Date.parse(h.time), sun = sunAt([hours], hours.island, time);
    const label = `${hourLabel(time, index, now)}, ${skyText(h)}, ${Math.round(h.temp)}°`;
    const button = el("button", { type: "button", "aria-label": label, title: label },
      el("span", {}, azoresTime(h.time)), skyIcon(h, !!sun && lightAt(sun, time) === "noite"), el("strong", {}, `${Math.round(h.temp)}°`));
    button.onclick = () => onHour(index);
    return { button, index };
  });
  const selected = el("p", { class: "leitura-hora" });
  const table = el("details", { class: "tabela" }, el("summary", {}, tr("Ver as horas em tabela", "See the hours as a table")),
    el("table", {}, el("thead", {}, el("tr", {}, ...tr(["Hora", "Céu", "Temp.", "Chuva", "Vento"], ["Time", "Sky", "Temp.", "Rain", "Wind"]).map((h) => el("th", { scope: "col" }, h)))),
      el("tbody", {}, ...list.map((h) => el("tr", {}, el("th", { scope: "row" }, azoresTime(h.time)), el("td", {}, skyText(h)), el("td", {}, `${Math.round(h.temp)}°`),
        el("td", {}, `${decimal(h.rain)} mm`), el("td", {}, `${windName(h.windDirDeg)}, ${Math.round(h.wind)}`))))));
  const touch = el("div", { class: "atalhos-hora", role: "group", "aria-label": tr("Escolhe uma hora", "Choose an hour") }, ...shortcuts.map(s => s.button));
  const hint = el("p", { class: "dica" }, tr("Arrasta no gráfico para veres outra hora.", "Drag on the chart to see another hour."));
  return {
    nodes: compact ? [metrics, plot, touch, selected, table] : [touch, selected, plot, hint, table], input, last,
    set(offset: number) {
      const i = Math.min(offset, last), h = list[i]!;
      input.value = String(i);
      shortcuts.forEach(s => s.button.setAttribute("aria-pressed", String(s.index === i)));
      selected.textContent = i ? `${Math.round(h.temp)}° · ${skyText(h)} · ${decimal(h.rain)} mm · ${Math.round(h.wind)} km/h` : "";
      selected.hidden = !i;
      plot.style.setProperty("--h", `${x(i)}%`);
      dot.style.top = `${y(h.temp)}%`;
      input.setAttribute("aria-valuetext", `${hourLabel(Date.parse(h.time), i, now)}: ${Math.round(h.temp)} ${tr("graus", "degrees")}, ${skyText(h)}, ${tr("chuva", "rain")} ${decimal(h.rain)} mm, ${tr("vento", "wind")} ${Math.round(h.wind)} km/h`);
    },
  };
}
