/** Touradas à corda, na Terceira: a época, os sinais e, com autorização das câmaras, as ruas e as horas. */
import { features } from "@acores/core/features";
import { LOCALE, tr } from "@acores/core/lang";
import { azoresDay } from "@acores/core/calendar";
import { LONGEST_HOURS, comingUp, season, type Bullfight } from "@acores/core/touradas";
import { el } from "./dom.ts";
import { collected, type File } from "./sentidos.ts";

const long = (day: string) => new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00Z`));
const rocket = (n: number) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const x = n === 1 ? 20 : 11 + i * 18; return `<path d="M${x} 38V19" stroke="#F6F3EC" stroke-width="2" stroke-linecap="round"/><g stroke="#FFD36B" stroke-width="2.4" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M${x} 7.5V3" transform="rotate(${a} ${x} 11.5)"/>`).join("")}</g>`; }).join("")}</svg>`; return t.content.firstChild as SVGElement; };
const line = () => { const t = document.createElement("template"); t.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32 14 8M18 32l3-24M28 32 28 8" stroke="#F6F3EC" stroke-width="4" stroke-linecap="round"/></svg>'; return t.content.firstChild as SVGElement; };

function agenda(file: File<Bullfight> | null, now: number): HTMLElement[] {
  if (!features.touradas) return [];
  if (!file) return [el("p", {}, tr("Não conseguimos ler a agenda. Vê nas ligações em baixo.", "We could not read the calendar. See the links below."))];
  const list = comingUp(file.data, now), today = azoresDay(now), until = (t: string) => `${String((Number(t.slice(0, 2)) + LONGEST_HOURS) % 24).padStart(2, "0")}${t.slice(2)}`;
  return [list.length ? el("ul", { class: "festas touradas" }, ...list.map((b) => el("li", {}, el("span", { class: "data" }, el("b", {}, b.time ?? "?")), el("div", {},
      el("strong", {}, [b.parish, b.place].filter(Boolean).join(", ") || tr("Local por confirmar", "Place to be confirmed")), el("span", {}, `${b.date === today ? tr("Hoje", "Today") : long(b.date)}. ${b.kind}.`),
      b.time && el("small", {}, tr(`A rua pode estar cortada até às ${until(b.time)}.`, `The street may be closed until ${until(b.time)}.`)))))) : el("p", {}, tr("Não há touradas marcadas no concelho da Praia nos próximos 7 dias.", "No bullfights listed in Praia da Vitória in the next 7 days.")),
    el("p", { class: "nota" }, tr(`Agenda da Câmara da Praia da Vitória, ${collected(file, now)}. As datas podem mudar com o tempo.`, `Praia da Vitória council calendar, ${collected(file, now)}. Dates may change with the weather.`))];
}

export function bullfights(file: File<Bullfight> | null, now: number): HTMLElement {
  const s = season(now), sign = (icon: SVGElement, name: string, text: string) => el("li", {}, icon, el("div", {}, el("strong", {}, name), el("span", {}, text)));
  return el("div", { class: "bloco touros", id: "touradas" }, el("h3", {}, tr("Touradas à corda", "Street bullfights (touradas à corda)")),
    el("p", {}, s.open ? tr(`A época está aberta, até ${long(s.ends)}.`, `The season is open until ${long(s.ends)}.`)
      : tr(`A época vai de 1 de maio a 15 de outubro. ${s.wait === 1 ? "Começa amanhã." : `Faltam ${s.wait} dias.`}`, `The season runs from 1 May to 15 October. ${s.wait === 1 ? "It starts tomorrow." : `${s.wait} days to go.`}`)),
    ...agenda(file, now),
    el("ul", { class: "sinais-rua" },
      sign(rocket(1), tr("Um foguete", "One rocket"), tr("O toiro saiu para a rua.", "The bull is out on the street.")),
      sign(rocket(2), tr("Dois foguetes", "Two rockets"), tr("O toiro já foi recolhido.", "The bull is back in its pen.")),
      sign(line(), tr("Três riscos brancos no chão", "Three white lines on the ground"), tr("Marcam onde acaba o percurso. Fica para lá do último.", "They mark the end of the bull's run. Stay beyond the last one."))),
    el("p", {}, tr(`Cada tourada dura até ${LONGEST_HOURS} horas e a rua fica cortada. O toiro sai várias vezes: espera sempre pelos dois foguetes antes de atravessar.`, `Each one lasts up to ${LONGEST_HOURS} hours and the street is closed. The bull comes out several times: always wait for the two rockets before crossing.`)),
    el("p", { class: "ligacoes" }, el("a", { href: "https://www.cmpv.pt/index.php?op=agenda&ano=0&mes=0&catid=1" }, tr("Datas no concelho da Praia da Vitória", "Dates in Praia da Vitória (in Portuguese)")), el("a", { href: "https://angradoheroismo.pt/eventos/categoria/festas-populares/" }, tr("Datas no concelho de Angra do Heroísmo", "Dates in Angra do Heroísmo (in Portuguese)"))),
    el("p", { class: "nota" }, tr("Regras: ", "Rules: "), el("a", { href: "https://files.diariodarepublica.pt/gratuitos/1s/2018/05/09100.pdf" }, tr("Decreto Legislativo Regional n.º 5/2018/A", "Regional Decree 5/2018/A")), "."));
}
