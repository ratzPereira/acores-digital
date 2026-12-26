/** Festas e feriados: o calendário de uma ilha e o arraial de luzes por cima dela. */
import { TOWNS, azoresDay, daysBetween, feastsFor, feastsToday, inTown, isHoliday, type Dated } from "@acores/core/calendar";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import boxes from "../data/ilhas.json";
import { el } from "./dom.ts";
import { capital } from "./painel.ts";

const svg = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild as SVGElement; };
const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", ...o }); return (day: string) => f.format(new Date(`${day}T12:00:00Z`)); };
const weekday = fmt({ weekday: "long" }), dayNumber = fmt({ day: "numeric" }), monthYear = fmt({ month: "long", year: "numeric" }), monthName = fmt({ month: "long" }), long = fmt({ weekday: "long", day: "numeric", month: "long" });
const short = (day: string) => `${dayNumber(day)} ${monthName(day).slice(0, 3)}`;
const kind = (f: Dated) => (f.tipo === "nacional" ? "Feriado nacional" : f.tipo === "regional" ? "Feriado em todas as ilhas" : f.tipo === "municipal" ? `Feriado ${inTown(f.concelho!)}` : f.concelho ?? "Festa");
const wait = (n: number) => (n === 0 ? "É hoje" : n === 1 ? "É amanhã" : `Faltam ${n} dias`);

/** Uma linha por cima dos separadores, só nos dias de festa. */
export function todayLine(id: IslandId, now: number): HTMLElement | null {
  const list = feastsToday(id, now);
  if (!list.length) return null;
  return el("p", { class: "hoje" }, "Hoje: ", list.map((f) => (isHoliday(f) ? `${f.nome}, ${kind(f).replace("Feriado", "feriado")}` : f.nome)).join("; "), ".");
}

/** Um cordão de lâmpadas preso em pontos, com a folga de um arraial. */
const cord = (points: [number, number][], sag: number) => points.map(([x, y], i) => {
  if (!i) return `M${x.toFixed(0)} ${y.toFixed(0)}`;
  const [px, py] = points[i - 1]!;
  return `Q${((px + x) / 2).toFixed(0)} ${((py + y) / 2 + Math.hypot(x - px, y - py) * sag).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`;
}).join("");
const BULBS = ["#FFD36B", "#FF8A6B", "#9BDCF5", "#F6F3EC"];
const lights = (d: string) => `<path class="fio" d="${d}"/>${BULBS.map((c, i) => `<path class="lampadas" style="--i:${i};stroke:${c}" d="${d}"/>`).join("")}`;

export function drawFeast(node: HTMLElement, id: IslandId, now: number) {
  if (node.querySelector(".arraial")) return;
  const b = boxes[id], towns = TOWNS.filter((t) => t.ilha === id), H = (10_000 * b.height) / b.width;
  const at = (lat: number, lon: number): [number, number] => [((lon - b.w) / (b.e - b.w)) * 10_000, ((b.n - lat) / (b.n - b.s)) * H];
  const pins = towns.map((t) => at(t.lat, t.lon)).sort((p, q) => p[0] - q[0]);
  // de ponta a ponta da ilha, preso em cada vila
  const edge = (x: number, p: [number, number]): [number, number] => [x, (p[1] + H * 0.5) / 2];
  const points = [...(pins[0]![0] > 2500 ? [edge(900, pins[0]!)] : []), ...pins, ...(pins.at(-1)![0] < 7500 ? [edge(9100, pins.at(-1)!)] : [])];
  const box = svg(`<svg class="arraial" viewBox="0 0 10000 ${H.toFixed(0)}" aria-hidden="true">${lights(cord(points, 0.16))}</svg>`);
  box.style.setProperty("--u", String(10_000 / node.offsetWidth));
  node.prepend(box);
  const next = feastsFor(id, now).filter((f) => f.tipo === "municipal");
  for (const t of towns) {
    const f = next.find((x) => x.concelho === t.nome)!;
    node.append(el("span", { class: "vila", "aria-hidden": "true", style: `left:${((t.lon - b.w) / (b.e - b.w)) * 100}%;top:${((b.n - t.lat) / (b.n - b.s)) * 100}%` }, el("b", {}, t.nome, el("small", {}, short(f.dia)))));
  }
}
export const clearFeast = (node: HTMLElement) => node.querySelectorAll(".arraial, .vila").forEach((x) => x.remove());

export function feastList(id: IslandId, now: number): HTMLElement[] {
  const all = feastsFor(id, now), today = azoresDay(now), name = ISLANDS.find((i) => i.id === id)!.name;
  const next = all.find((f) => !f.costuma)!, same = all.filter((f) => !f.costuma && f.dia === next.dia);
  const row = (f: Dated) => el("li", { class: isHoliday(f) ? "feriado" : "" },
    f.costuma ? el("span", { class: "data vaga" }, "data por marcar") : el("span", { class: "data" }, el("b", {}, dayNumber(f.dia)), el("small", {}, weekday(f.dia).replace("-feira", ""))),
    el("div", {}, el("strong", {}, f.nome), el("span", {}, kind(f)), (f.costuma || f.nota) && el("small", {}, [f.costuma && `Costuma ser ${f.costuma}.`, f.nota].filter(Boolean).join(" "))));
  const months = [...new Set(all.map((f) => monthYear(f.dia)))];
  return [
    el("div", { class: "proxima" },
      svg(`<svg class="cordao" viewBox="0 0 600 60" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${lights(cord([[0, 6], [200, 6], [400, 6], [600, 6]], 0.22))}</svg>`),
      el("p", { class: "conta" }, wait(daysBetween(today, next.dia))), el("h3", {}, same.map((f) => f.nome).join(" e ")),
      el("p", {}, `${capital(long(next.dia))}. ${[...new Set(same.map(kind))].join(". ")}.`)),
    ...months.flatMap((m) => [el("h4", { class: "mes" }, capital(m)), el("ul", { class: "festas" }, ...all.filter((f) => monthYear(f.dia) === m).map(row))]),
    el("p", { class: "ligacoes" }, el("a", { href: `/calendario/${id}.ics`, download: `na-ilha-${id}.ics` }, "Guardar as datas certas no meu calendário"), el("a", { href: "https://www.viralagenda.com/pt/acores" }, "Concertos, teatro e cinema, na Viral Agenda")),
    el("p", { class: "nota" }, `Feriados e festas com data fixa ou contada a partir da Páscoa, para ${name}. As câmaras marcam as outras todos os anos: vê o programa no site da câmara. O feriado municipal pode não se aplicar a todas as empresas.`),
  ];
}
