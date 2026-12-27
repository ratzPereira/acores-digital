/** Festas e feriados: o calendário de uma ilha e o arraial de luzes por cima dela. */
import { LOCALE, tr } from "@acores/core/lang";
import { TOWNS, azoresDay, daysBetween, feastText, feastsFor, feastsToday, inTown, isHoliday, type Dated } from "@acores/core/calendar";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import boxes from "../data/ilhas.json";
import { createFair } from "./arraial.ts";
import { el } from "./dom.ts";
import { capital } from "./painel.ts";
import { bullfights } from "./touradas.ts";
import type { Bullfight } from "@acores/core/touradas";
import type { File } from "./sentidos.ts";

const svg = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild as SVGElement; };
const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...o }); return (day: string) => f.format(new Date(`${day}T12:00:00Z`)); };
const weekday = fmt({ weekday: "long" }), dayNumber = fmt({ day: "numeric" }), monthYear = fmt({ month: "long", year: "numeric" }), monthName = fmt({ month: "long" }), long = fmt({ weekday: "long", day: "numeric", month: "long" });
const short = (day: string) => `${dayNumber(day)} ${monthName(day).slice(0, 3)}`;
const kind = (f: Dated) => (f.tipo === "nacional" ? tr("Feriado nacional", "National holiday") : f.tipo === "regional" ? tr("Feriado em todas as ilhas", "Holiday on all the islands") : f.tipo === "municipal" ? tr(`Feriado ${inTown(f.concelho!)}`, `Holiday ${inTown(f.concelho!)}`) : f.concelho ?? tr("Festa", "Festival"));
const wait = (n: number) => (n === 0 ? tr("É hoje", "It is today") : n === 1 ? tr("É amanhã", "It is tomorrow") : tr(`Faltam ${n} dias`, `${n} days to go`));

/** Uma linha por cima dos separadores, só nos dias de festa. */
export function todayLine(id: IslandId, now: number): HTMLElement | null {
  const list = feastsToday(id, now);
  if (!list.length) return null;
  return el("p", { class: "hoje" }, tr("Hoje: ", "Today: "), list.map((f) => (isHoliday(f) ? `${feastText(f.nome)}, ${kind(f).replace(/^./, (c) => c.toLowerCase())}` : feastText(f.nome))).join("; "), ".");
}

/** Um cordão de lâmpadas preso em pontos, com a folga de um arraial. */
const cord = (points: [number, number][], sag: number) => points.map(([x, y], i) => {
  if (!i) return `M${x.toFixed(0)} ${y.toFixed(0)}`;
  const [px, py] = points[i - 1]!;
  return `Q${((px + x) / 2).toFixed(0)} ${((py + y) / 2 + Math.hypot(x - px, y - py) * sag).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`;
}).join("");
const BULBS = ["#FFD36B", "#FF8A6B", "#9BDCF5", "#F6F3EC"];
const lights = (d: string) => `<path class="fio" d="${d}"/>${BULBS.map((c, i) => `<path class="lampadas" style="--i:${i};stroke:${c}" d="${d}"/>`).join("")}`;

/** `across`: largura da ilha no ecrã, em píxeis, para arrumar os nomes sem se taparem. */
export function drawFeast(node: HTMLElement, id: IslandId, now: number, across: number) {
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
  // os nomes ficam do lado do mar; quando dois se tapavam, o segundo desce (ou sobe) só o preciso
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), down = (across * b.height) / b.width;
  const taken: { x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const t of towns) {
    const f = next.find((x) => x.concelho === t.nome)!, x = (t.lon - b.w) / (b.e - b.w), y = (b.n - t.lat) / (b.n - b.s), north = y < 0.45;
    const label = el("b", {}, t.nome, el("small", {}, short(f.dia))), pin = el("span", { class: north ? "vila norte" : "vila", "aria-hidden": "true", style: `left:${x * 100}%;top:${y * 100}%` }, label);
    node.append(pin);
    const half = label.offsetWidth / 2 + 3, tall = label.offsetHeight + 4;
    const place = (row: number) => { const far = (0.55 + row * 2.75) * rem - 2, y0 = y * down + (north ? -far - tall : far); return { x0: x * across - half, x1: x * across + half, y0, y1: y0 + tall }; };
    let row = 0;
    while (row < 5 && taken.some((o) => { const m = place(row); return o.x0 < m.x1 && o.x1 > m.x0 && o.y0 < m.y1 && o.y1 > m.y0; })) row = Math.round(row * 10 + 1) / 10;
    taken.push(place(row));
    pin.style.setProperty("--fila", String(row));
  }
}
export const clearFeast = (node: HTMLElement) => node.querySelectorAll(".arraial, .vila").forEach((x) => x.remove());

export function feastList(id: IslandId, now: number, fights: File<Bullfight> | null = null): HTMLElement[] {
  const all = feastsFor(id, now), today = azoresDay(now), name = ISLANDS.find((i) => i.id === id)!.name;
  const next = all.find((f) => !f.costuma)!, same = all.filter((f) => !f.costuma && f.dia === next.dia);
  const row = (f: Dated) => el("li", { class: isHoliday(f) ? "feriado" : "" },
    f.costuma ? el("span", { class: "data vaga" }, tr("data por marcar", "date to be set")) : el("span", { class: "data" }, el("b", {}, dayNumber(f.dia)), el("small", {}, weekday(f.dia).replace("-feira", ""))),
    el("div", {}, el("strong", {}, feastText(f.nome)), el("span", {}, kind(f)), (f.costuma || f.nota) && el("small", {}, [f.costuma && tr(`Costuma ser ${f.costuma}.`, `Usually ${feastText(f.costuma)}.`), f.nota && feastText(f.nota)].filter(Boolean).join(" "))));
  const months = [...new Set(all.map((f) => monthYear(f.dia)))];
  const fair = el("canvas", { "aria-hidden": "true" }) as HTMLCanvasElement;
  if (fair.getContext("2d")) createFair(fair);
  return [
    el("div", { class: "postal" }, fair),
    el("div", { class: "proxima" },
      el("p", { class: "conta" }, wait(daysBetween(today, next.dia))), el("h3", {}, same.map((f) => feastText(f.nome)).join(tr(" e ", " and "))),
      el("p", {}, `${capital(long(next.dia))}. ${[...new Set(same.map(kind))].join(". ")}.`)),
    id === "terceira" && bullfights(fights, now),
    ...months.flatMap((m) => [el("h4", { class: "mes" }, capital(m)), el("ul", { class: "festas" }, ...all.filter((f) => monthYear(f.dia) === m).map(row))]),
    el("p", { class: "ligacoes" }, el("a", { href: `/calendario/${id}.ics`, download: `na-ilha-${id}.ics` }, tr("Guardar as datas certas no meu calendário", "Save the fixed dates to my calendar (in Portuguese)")), el("a", { href: "https://www.viralagenda.com/pt/acores" }, tr("Concertos, teatro e cinema, na Viral Agenda", "Concerts, theatre and cinema, on Viral Agenda (in Portuguese)"))),
    el("p", { class: "nota" }, tr(`Feriados e festas com data fixa ou contada a partir da Páscoa, para ${name}. As câmaras marcam as outras todos os anos: vê o programa no site da câmara. O feriado municipal pode não se aplicar a todas as empresas.`, `Holidays and festivals with a fixed date, or counted from Easter, for ${name}. Councils set the others every year: see the programme on the council website. Municipal holidays may not apply to every business.`)),
  ].filter((n): n is HTMLElement => !!n);
}
