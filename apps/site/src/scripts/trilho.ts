/** Os trilhos: os traçados acesos no mapa, a lista de uma ilha e a ficha de cada um. */
import { EN, ROOT, tr } from "@acores/core/lang";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { azoresTime } from "@acores/core/time";
import { EFFORT, RISK, daylightFor, lasts, trailState, walkWeather, type TrailState } from "@acores/core/trails";
import { decimal, named, el } from "./dom.ts";
import { createRuler, hourLabel, upcoming } from "./horas.ts";
import { nearStop } from "./viagem.ts";
import { capital, warningBlocks, weatherAt, type Data } from "./painel.ts";
import { clock, collected } from "./sentidos.ts";
import { alertsForTrail } from "./avisar.ts";

export type Trail = { id: string; codigo: string; nome: string; km: number; minutos?: number; forma: string; grau?: "fácil" | "moderado" | "difícil"; esforco?: 1 | 2 | 3; risco?: 1 | 2 | 3; etapas?: number;
  lat: number; lon: number; url: string; baixo?: number; alto?: number; caixa?: [w: number, s: number, e: number, n: number] };
export type Trails = Record<string, Trail[]>;
export type Lines = { alto: number; trilhos: Record<string, { d: string; perfil: number[] }> };
/** Na barra de endereço e nos pontos do mapa: /ilha/trilhos/codigo. */
export const TRAIL = "trilhos/";
const SOURCE = "https://trails.visitazores.com/pt-pt/alertas", SPAN = 10_000;
const svg = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild as SVGElement; };
const stateOf = (data: Data, t: Trail, now: number) => trailState(data.trails, t.codigo, now);
const shut = (s: TrailState) => s.kind === "fechado";

/** Desenha na ilha todos os traçados. O escolhido desenha-se do princípio ao fim. */
export function drawTrails(node: HTMLElement, data: Data, trails: Trail[], lines: Lines, chosen: string | null, now: number) {
  let box = node.querySelector<SVGElement>(".tracados");
  if (!box) {
    box = svg(`<svg class="tracados" viewBox="0 0 ${SPAN} ${lines.alto}" aria-hidden="true"><g></g><g class="andante" visibility="hidden"><circle class="halo" r="13"/><circle r="6.5"/></g></svg>`);
    node.prepend(box);
  }
  box.style.setProperty("--u", String(SPAN / node.offsetWidth));
  const key = `${chosen ?? ""}|${data.trails?.fetchedAt ?? ""}`;
  if (box.dataset.estado === key) return;
  box.dataset.estado = key;
  box.classList.toggle("com-escolha", chosen !== null);
  box.querySelector(".andante")!.setAttribute("visibility", "hidden");
  box.firstElementChild!.innerHTML = trails.flatMap((t) => {
    const line = lines.trilhos[t.id];
    if (!line) return [];
    const cls = `traco${t.id === chosen ? " escolhido" : ""}${shut(stateOf(data, t, now)) ? " fechado" : ""}`;
    return [`${t.id === chosen ? `<path class="sombra" d="${line.d}"/>` : ""}<path class="${cls}" data-trilho="${t.id}" d="${line.d}"${t.id === chosen ? ' pathLength="1"' : ""}/>`];
  }).join("");
  // o escolhido fica por cima dos outros
  box.firstElementChild!.append(...box.querySelectorAll(".sombra, .escolhido"));
}
export const clearTrails = (node: HTMLElement) => node.querySelector(".tracados")?.remove();
/** Põe o caminhante num ponto do trilho, de 0 a 1. */
function walkTo(k: number) {
  const box = document.querySelector<SVGElement>(".aberta .tracados"), path = box?.querySelector<SVGPathElement>(".sombra");
  if (!box || !path) return;
  const p = path.getPointAtLength(k * path.getTotalLength()), dot = box.querySelector<SVGElement>(".andante")!;
  dot.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  dot.setAttribute("visibility", "visible");
}

const GROUPS = [["fácil", tr("Fáceis", "Easy")], ["moderado", tr("Moderados", "Moderate")], ["difícil", tr("Difíceis", "Hard")], [undefined, tr("Sem avaliação oficial", "No official rating")]] as const;
export function trailList(data: Data, id: IslandId, trails: Trail[], now: number): HTMLElement[] {
  const rows = trails.map((t) => ({ t, s: stateOf(data, t, now) }));
  const item = ({ t, s }: (typeof rows)[number]) => el("li", {}, el("a", { href: `${ROOT}/${id}/${TRAIL}${t.id}`, "data-ir": id, "data-praia": TRAIL + t.id },
    el("strong", named(), t.nome), el("span", {}, [`${decimal(t.km)}\u00a0km`, t.minutos && lasts(t.minutos)].filter(Boolean).join(", ")),
    s.kind === "parcial" ? el("small", { class: "dito", ...(EN && { lang: "pt" }) }, s.note) : s.kind === "manutencao" ? el("small", { class: "dito" }, tr("Em manutenção", "Under maintenance")) : null, t.caixa ? el("i", { class: "mini", "data-mini": t.id, "aria-hidden": "true" }) : null));
  const group = (title: string, list: typeof rows) => (list.length ? [el("h3", {}, title), el("ul", { class: "praias locais-ilha" }, ...list.map(item))] : []);
  const closed = rows.filter((r) => shut(r.s)), open = rows.filter((r) => !shut(r.s));
  return [
    data.trails && now > Date.parse(data.trails.staleAfter)
      ? el("p", { class: "resumo-trilhos" }, tr(`Estado por confirmar. Lista das ${clock(data.trails.fetchedAt, now)}. `, `Status unconfirmed. List from ${clock(data.trails.fetchedAt, now)}. `), el("a", { href: SOURCE }, tr("Ver atualizações", "Check for updates")))
      : data.trails ? el("p", { class: "resumo-trilhos" }, closed.length ? tr(`${closed.length === 1 ? "Um trilho está fechado" : `${closed.length} trilhos estão fechados`} nesta ilha.`, `${closed.length === 1 ? "One trail is closed" : `${closed.length} trails are closed`} on this island.`) : tr("Nenhum trilho desta ilha está na lista oficial de fechados.", "No trail on this island is on the official closed list."))
      : el("p", { class: "aviso ilegivel" }, el("span", {}, tr("Não conseguimos ler que trilhos estão fechados. ", "We could not read which trails are closed. "), el("a", { href: SOURCE }, tr("Vê na página oficial", "Check the official page")), tr(" antes de sair.", " before you go."))),
    trails.some((t) => t.caixa) && el("p", { class: "dica" }, tr("O desenho de cada trilho mostra as subidas. Quanto mais comprido e mais alto, mais custa.", "The drawing of each trail shows the climbs. The longer and higher, the harder it is.")),
    el("div", { class: "grupos" }, ...GROUPS.flatMap(([g, title]) => group(title, open.filter((r) => r.t.grau === g))), ...group(data.trails && now > Date.parse(data.trails.staleAfter) ? tr("Fechados na última leitura", "Closed at last check") : tr("Fechados", "Closed"), closed)),
    el("p", { class: "nota" }, tr(`Percursos homologados, com o tempo médio oficial. ${data.trails ? `Trilhos fechados: Turismo dos Açores, ${collected(data.trails, now)}. ` : ""}Traçados: Direção Regional do Turismo.${trails.some((t) => !t.caixa) ? " O traçado destes trilhos ainda não está nos dados abertos: o mapa mostra só onde começam." : ""}`, `Official trails, with the official average time. ${data.trails ? `Closed trails: Visit Azores, ${collected(data.trails, now)}. ` : ""}Routes: Regional Directorate for Tourism.${trails.some((t) => !t.caixa) ? " The routes of these trails are not in the open data yet: the map only shows where they start." : ""}`)),
  ].filter((n): n is HTMLElement => !!n);
}

/** As subidas de todos os trilhos da lista, na mesma escala, para se compararem à vista. */
export function drawMinis(content: HTMLElement, trails: Trail[], lines: Lines) {
  const some = trails.flatMap((t) => { const z = lines.trilhos[t.id]?.perfil; return z ? [{ t, z, lo: Math.min(...z), hi: Math.max(...z) }] : []; });
  // as Grandes Rotas fazem-se por etapas: não servem de medida para as outras
  const day = some.filter((x) => !x.t.etapas), km = Math.max(1, ...day.map((x) => x.t.km)), climb = Math.max(150, ...day.map((x) => x.hi - x.lo));
  for (const { t, z, lo } of some) {
    const slot = content.querySelector<HTMLElement>(`[data-mini="${t.id}"]`);
    if (!slot || slot.firstChild) continue;
    const line = z.map((v, i) => `${i ? "L" : "M"}${((i / (z.length - 1)) * 100).toFixed(1)} ${(96 - Math.min(1, (v - lo) / climb) * 90).toFixed(1)}`).join("");
    slot.style.width = `${Math.min(100, Math.max(6, (t.km / km) * 100))}%`;
    slot.append(svg(`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="monte" d="${line}L100 100L0 100Z"/><path class="crista" d="${line}" vector-effect="non-scaling-stroke"/></svg>`));
  }
}

/** O perfil de altitude, para percorrer com o dedo. O ponto anda ao mesmo tempo no mapa. */
function createProfile(t: Trail, z: number[]): HTMLElement {
  const lo = Math.min(...z), hi = Math.max(...z), room = Math.max(120, hi - lo), y = (v: number) => 92 - ((v - lo) / room) * 74, x = (i: number) => (i / (z.length - 1)) * 100;
  const line = z.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(v).toFixed(1)}`).join("");
  // onde o terreno sobe ou desce mais de 15 m em cada 100
  const step = (t.km * 1000) / (z.length - 1), steep = z.map((v, i) => i > 0 && Math.abs(v - z[i - 1]!) / step > 0.15);
  const hard = z.map((v, i) => (steep[i] ? `M${x(i - 1).toFixed(2)} ${y(z[i - 1]!).toFixed(1)}L${x(i).toFixed(2)} ${y(v).toFixed(1)}` : "")).join("");
  const dot = el("i", { class: "bola" }), read = el("p", { class: "leitura" });
  const input = el("input", { type: "range", min: "0", max: "200", step: "1", value: "0", "aria-label": tr("Posição no trilho", "Position on the trail") }) as HTMLInputElement;
  const plot = el("div", { class: "perfil" }, svg(`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="monte" d="${line}L100 100L0 100Z"/><path class="crista" d="${line}" vector-effect="non-scaling-stroke"/>${hard && `<path class="ingreme" d="${hard}" vector-effect="non-scaling-stroke"/>`}</svg>`), dot, input);
  const at = (k: number) => {
    const i = Math.min(z.length - 2, Math.floor(k * (z.length - 1))), f = k * (z.length - 1) - i, v = z[i]! + (z[i + 1]! - z[i]!) * f;
    plot.style.setProperty("--h", `${k * 100}%`);
    dot.style.top = `${y(v)}%`;
    const text = tr(`Ao fim de ${decimal(k * t.km)}\u00a0km estás a ${Math.round(v / 10) * 10}\u00a0m de altitude.`, `After ${decimal(k * t.km)}\u00a0km you are at ${Math.round(v / 10) * 10}\u00a0m above sea level.`);
    read.textContent = text;
    input.setAttribute("aria-valuetext", text);
    walkTo(k);
  };
  input.addEventListener("input", () => at(Number(input.value) / 200));
  at(0);
  return el("div", { class: "bloco" }, el("h3", {}, tr("Subidas e descidas", "Ups and downs")), el("p", { class: "dica" }, tr(`Entre os ${t.baixo} e os ${t.alto}\u00a0m de altitude. Arrasta para percorreres o trilho.${hard ? " A cor de laranja, as partes mais inclinadas." : ""}`, `Between ${t.baixo} and ${t.alto}\u00a0m above sea level. Drag to follow the trail.${hard ? " The steepest parts are in orange." : ""}`)), plot, read);
}

export function createTrail(data: Data, id: IslandId, t: Trail, profile: number[] | null, now: number, onHour: (offset: number) => void) {
  const island = ISLANDS.find((i) => i.id === id)!, hours = data.hours?.data.find((h) => h.island === id), s = stateOf(data, t, now);
  const verdict = el("p", { class: "veredito" }), trip = el("p", { class: "porque" }), alerts = el("div", { class: "avisos" }), source = el("p", { class: "nota" });
  const when = el("h3", { class: "quando" }), back = el("button", { type: "button", class: "voltar" }, tr("Voltar a agora", "Back to now"));
  back.addEventListener("click", () => { onHour(0); ruler?.input.focus(); });
  const ruler = hours && upcoming([hours], id, now).length ? createRuler(hours, now, onHour) : null;
  const page = (text: string) => el("a", { href: t.url }, text);
  const old = s.kind !== "ilegivel" && s.stale ? tr(`Estado por confirmar. Última leitura às ${clock(s.fetchedAt, now)}. `, `Status unconfirmed. Last checked at ${clock(s.fetchedAt, now)}. `) : "";
  const status = s.kind === "ilegivel" ? el("p", { class: "aviso ilegivel" }, el("span", {}, tr("Não conseguimos ler se este trilho está fechado. ", "We could not read whether this trail is closed. "), page(tr("Vê na página oficial", "Check the official page")), tr(" antes de sair.", " before you go.")))
    : old ? el("p", { class: "aviso ilegivel" }, el("span", {}, old,
      s.kind === "fechado" ? tr("Constava como fechado. ", "Listed as closed. ") : s.kind === "parcial" ? tr("Havia um fecho parcial. ", "Previously partially closed. ") : s.kind === "manutencao" ? tr("Estava em manutenção. ", "Previously under maintenance. ") : "",
      el("a", { href: SOURCE }, tr("Ver alertas oficiais", "Check official alerts"))))
    : s.kind === "livre" ? el("p", { class: "calmo" }, tr(`Não está na lista oficial de trilhos fechados. Confirma na `, `It is not on the official list of closed trails. Check the `), page(tr("página oficial", "official page")), tr(" antes de sair.", " before you go."))
    : el("p", { class: "aviso trilho-fechado" }, svg('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#0B2530"/><path d="M6.5 12h11" stroke="#F6F3EC" stroke-width="3.4" stroke-linecap="round"/></svg>'),
      el("span", {}, el("strong", {}, s.kind === "fechado" ? tr("Trilho fechado", "Trail closed") : s.kind === "parcial" ? tr("Parte do trilho está fechada", "Part of the trail is closed") : tr("Trilho em manutenção", "Trail under maintenance")),
        tr(`${s.note ? `${s.note}. ` : ""}Segundo o Turismo dos Açores.`, `${s.note ? `${s.note}. ` : ""}According to Visit Azores.`)));
  const fact = (k: string, v: string, note: string) => el("div", {}, el("dt", {}, k), el("dd", {}, v, el("small", {}, note)));
  const nodes = [
    el("p", { class: "caminho" }, el("a", { href: `${ROOT}/${id}`, "data-ir": id }, `← ${island.name}`)),
    el("h2", named({ class: "praia" }), t.nome),
    el("p", { class: "tipo" }, tr(`Percurso ${t.forma === "circular" ? "circular: acaba onde começa" : t.forma}. Código ${t.codigo}, o das placas.`, `${t.forma === "circular" ? "Circular route: it ends where it starts" : "Linear route: it ends somewhere else"}. Code ${t.codigo}, as on the signs.`)),
    status,
    el("dl", { class: "factos" }, fact(tr("Distância", "Distance"), decimal(t.km), tr("quilómetros", "kilometres")), t.minutos ? fact(tr("Tempo médio", "Average time"), lasts(t.minutos), tr("valor oficial", "official figure")) : fact(tr("Etapas", "Stages"), String(t.etapas ?? 1), tr("para fazer por partes", "to walk in parts")), fact(tr("Grau", "Grade"), tr(capital(t.grau ?? "sem dados"), capital(t.grau ? { fácil: "easy", moderado: "moderate", difícil: "hard" }[t.grau] : "no data")), t.grau ? tr("avaliação oficial", "official rating") : tr("vê a página oficial", "see the official page"))),
    (t.esforco || t.risco) && el("p", { class: "porque" }, [t.esforco && EFFORT[t.esforco], t.risco && RISK[t.risco]].filter(Boolean).join(" ")),
    profile && createProfile(t, profile),
    t.minutos && !shut(s) ? el("div", { class: "bloco" }, el("h3", {}, tr("Dá tempo?", "Is there time?")), verdict, trip) : null,
    alerts,
    el("div", { class: "horas" }, el("div", { class: "cabeca" }, when, ruler && back), ...(ruler ? ruler.nodes : [el("p", {}, tr("Não conseguimos ler a previsão das próximas horas.", "We could not read the forecast for the next hours."))])),
    el("div", { class: "bloco" }, el("h3", {}, tr("Antes de ires", "Before you go")),
      el("p", {}, tr("Diz a alguém para onde vais e a que horas contas voltar. Há marcas numeradas de 500 em 500 metros: se precisares de ajuda, liga 112 e diz o número da última.", "Tell someone where you are going and when you expect to be back. There are numbered markers every 500 metres: if you need help, call 112 and give the number of the last one.")),
      el("p", { class: "ligacoes" }, page(tr("Mapa, folheto e GPS na página oficial", "Map, leaflet and GPS on the official page")), el("a", { href: `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}` }, tr("Como chegar, no Google Maps", "Directions, on Google Maps"))), nearStop(id, t.lat, t.lon)),
    alertsForTrail(t.codigo),
    source,
  ].filter((n): n is HTMLElement => !!n);

  function set(offset: number) {
    const { t: at, sun } = weatherAt(data, id, offset, now), start = offset ? tr(`Se saíres às ${azoresTime(new Date(at).toISOString())}`, `If you leave at ${azoresTime(new Date(at).toISOString())}`) : tr("Se saíres agora", "If you leave now");
    if (t.minutos) {
      const light = daylightFor(hours?.sun ?? null, at, t.minutos), w = walkWeather(hours?.hours ?? null, at, t.minutos);
      const clock = (x: number | string) => azoresTime(new Date(x).toISOString());
      verdict.textContent = !light ? tr("Não conseguimos ler a hora do pôr do sol.", "We could not read the sunset time.") : light.kind === "noite" ? tr(`É de noite${offset ? " a essa hora" : ""}.${light.sunrise ? ` O sol nasce às ${clock(light.sunrise)}.` : ""}`, `It is night${offset ? " at that time" : ""}.${light.sunrise ? ` The sun rises at ${clock(light.sunrise)}.` : ""}`)
        : light.kind === "dia" ? tr(`${start}, acabas perto das ${clock(light.end)}, ainda de dia.`, `${start}, you finish around ${clock(light.end)}, still in daylight.`) : tr(`${start}, acabas já de noite.`, `${start}, you finish after dark.`);
      trip.textContent = [light && light.kind !== "noite" && tr(`O sol põe-se às ${clock(light.sunset)}.`, `The sun sets at ${clock(light.sunset)}.`),
        light?.kind === "noite" ? "" : w ? tr(`Pelo caminho, ${w.min === w.max ? `${w.min}°` : `entre ${w.min}° e ${w.max}°`}, ${w.storm ? "com trovoada" : w.rainAt ? (Date.parse(w.rainAt) <= at ? "com chuva" : `com chuva a partir das ${clock(w.rainAt)}`) : "sem chuva prevista"} e rajadas até ${w.gust}\u00a0km/h. Nos pontos altos conta com mais frio e vento.`, `On the way, ${w.min === w.max ? `${w.min}°` : `between ${w.min}° and ${w.max}°`}, ${w.storm ? "with thunder" : w.rainAt ? (Date.parse(w.rainAt) <= at ? "with rain" : `with rain from ${clock(w.rainAt)}`) : "no rain expected"} and gusts up to ${w.gust}\u00a0km/h. Expect it to be colder and windier higher up.`) : tr("Não temos previsão para a caminhada toda.", "We have no forecast for the whole walk.")].filter(Boolean).join(" ");
    }
    alerts.replaceChildren(...warningBlocks(data.warnings, id, at, offset, now));
    when.textContent = offset ? capital(hourLabel(at, offset, now)) : tr("Próximas 24 horas", "Next 24 hours");
    back.hidden = !offset;
    ruler?.set(offset);
    source.textContent = [data.hours && tr(`Tempo: Open-Meteo, para ${island.ipmaPlace}, ${collected(data.hours, now)}.`, `Weather: Open-Meteo, for ${island.ipmaPlace}, ${collected(data.hours, now)}.`), sun && tr(`Sol das ${azoresTime(sun.sunrise)} às ${azoresTime(sun.sunset)}.`, `Sun from ${azoresTime(sun.sunrise)} to ${azoresTime(sun.sunset)}.`),
      data.trails && tr(`Trilhos fechados: Turismo dos Açores, ${collected(data.trails, now)}.`, `Closed trails: Visit Azores, ${collected(data.trails, now)}.`), t.caixa ? tr("Traçado, distância e graus: Direção Regional do Turismo, dados abertos. Altitude: Copernicus.", "Route, distance and grades: Regional Directorate for Tourism, open data. Altitude: Copernicus.") : tr("Distância, tempo e grau: Turismo dos Açores. O traçado do Pico ainda não está nos dados abertos: o mapa mostra só o início.", "Distance, time and grade: Visit Azores. The Pico routes are not in the open data yet: the map only shows the start.")].filter(Boolean).join(" ");
  }
  return { nodes, set, stop() {} };
}
