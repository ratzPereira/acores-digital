/** "Onde se está bem agora?": a resposta para uma ilha e a comparação das nove. */
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { tr, ROOT } from "@acores/core/lang";
import { calmSide, calmest, moodOf, nextOpening, seaWarning, type Mood } from "@acores/core/onde";
import { azoresTime } from "@acores/core/time";
import { daylightFor, lasts, trailState, walkWeather } from "@acores/core/trails";
import { reachName, warningType, warningsFor } from "@acores/core/view";
import { nextChange } from "./mudanca";
import { ROUTE } from "../data/mapa";
import { decimal, named, el } from "./dom.ts";
import { clock } from "./sentidos.ts";
import { SPAN, hourLabel, hourStart } from "./horas.ts";
import { LEVEL, weatherAt, type Data } from "./painel.ts";
import { beachAt, type Beach } from "./praia.ts";
import { TRAIL, type Trail } from "./trilho.ts";

type Choice = { to: string; name: string; why: string };
export type Answer = { mood: Mood; text: string; when: string | null; choices: Choice[] };
const H = 3_600_000;

/** Uma previsão velha não serve para mandar ninguém sair de casa. */
const fresh = <T extends { staleAfter: string }>(f: T | null, now: number) => (f && now <= Date.parse(f.staleAfter) ? f : null);
const only = (data: Data, now: number): Data => ({ ...data, now: fresh(data.now, now), hours: fresh(data.hours, now), sea: fresh(data.sea, now) });

export function whereNow(all: Data, id: IslandId, beaches: Beach[], trails: Trail[], offset: number, now: number): Answer {
  const data = only(all, now), at = (o: number) => { const x = weatherAt(data, id, o, now); return { ...x, view: warningsFor(data.warnings, id, now, x.t) }; };
  const here = at(offset), { mood, why } = moodOf(here.w, here.light, here.view);
  if (here.view.kind === "ilegivel" || here.view.stale) {
    return { mood: "sem-dados", text: tr("Sugestões suspensas até confirmarmos os avisos.", "Suggestions paused until warnings are confirmed."), when: null, choices: [] };
  }
  const moods = Array.from({ length: SPAN + 1 }, (_, o) => { const x = at(o); return moodOf(x.w, x.light, x.view).mood; });
  const label = (o: number) => hourLabel(hourStart(now) + o * H, o, now), end = (o: number) => azoresTime(new Date(hourStart(now) + o * H).toISOString());
  const opening = mood === "bem" || mood === "sem-dados" ? null : nextOpening(moods, offset + 1);
  const change = mood === "bem" && data.hours ? nextChange(data.hours.data.find(h => h.island === id)?.hours ?? [], hourStart(here.t)) : null;
  const continuous = (last: number) => moods.slice(offset, last).every(m => m !== "sem-dados");
  const when = mood === "bem" ? change : mood === "sem-dados" || !continuous(opening?.to ?? moods.length) ? null : opening ? tr(`Deve melhorar ${label(opening.from)}, pelo menos até às ${end(opening.to)}.`, `It should improve ${label(opening.from)}, at least until ${end(opening.to)}.`)
    : tr("Não vemos melhoras nas próximas 24 horas.", "We see no improvement in the next 24 hours.");
  if (mood !== "bem") {
    const level = here.view.kind === "ativos" ? here.view.active[0]!.level : "orange";
    const text = mood === "sem-dados" ? tr("Não temos dados recentes do tempo, por isso não sugerimos nada.", "We have no recent weather data, so we suggest nothing.")
      : mood === "noite" ? tr("É de noite.", "It is night.") : mood === "chuva" ? tr("Está a chover.", "It is raining.")
      : why === "aviso" ? tr(`Há um aviso ${LEVEL[level][0]}. É melhor ficares abrigado e longe da costa.`, `There is ${level === "red" ? "a red" : "an orange"} warning. Stay sheltered and away from the coast.`)
      : why === "trovoada" ? tr("Há trovoada. É melhor ficares dentro de casa.", "There is thunder. Better to stay indoors.") : tr("O vento está muito forte. É melhor ficares abrigado.", "The wind is very strong. Better to stay sheltered.");
    return { mood, text, when, choices: [] };
  }
  const shores = beaches.map((b) => ({ b, vira: b.vira, reach: data.sea ? beachAt(data, id, b, offset, now).reach : null }));
  const danger = seaWarning(here.view), known = shores.some((s) => s.reach !== null), side = danger ? null : calmSide(shores), calm = danger ? [] : calmest(shores, here.w!);
  const hours = data.hours?.data.find((h) => h.island === id);
  const walks = trails.filter((t) => {
    if (t.grau !== "fácil" || !t.minutos || (t.risco ?? 1) > 1) return false;
    const s = trailState(data.trails, t.codigo, now);
    if (s.kind !== "livre" || s.stale) return false;
    if (data.warnings?.data.some(a => a.islands.includes(id) && Date.parse(a.start) < here.t + t.minutos! * 60_000 && Date.parse(a.end) > here.t)) return false;
    const w = walkWeather(hours?.hours ?? null, here.t, t.minutos);
    return daylightFor(hours?.sun ?? null, here.t, t.minutos)?.kind === "dia" && !!w && !w.rainAt && !w.storm && w.gust < 50;
  }).sort((a, b) => a.minutos! - b.minutos!).slice(0, calm.length ? 1 : 2);
  const text = [tr("Não chove.", "It is dry."),
    danger ? tr("Há um aviso para o mar: fica longe da costa.", "There is a sea warning: stay away from the coast.") : side ? tr(`O mar está mais calmo na costa ${side}.`, `The sea is calmer on the ${side === "norte" ? "north" : "south"} coast.`)
      : known && !calm.length ? tr("O mar está agitado à volta da ilha.", "The sea is rough around the island.") : !known && beaches.length ? tr("Não temos dados recentes do mar.", "We have no recent sea data.") : "",
  ].filter(Boolean).join(" ");
  return { mood, text, when, choices: [
    ...calm.map(({ b, reach }) => ({ to: b.id, name: b.nome, why: reachName(reach!).short })),
    ...walks.map((t) => ({ to: TRAIL + t.id, name: t.nome, why: tr(`Trilho fácil, ${decimal(t.km)}\u00a0km, ${lasts(t.minutos!)}`, `Easy trail, ${decimal(t.km)}\u00a0km, ${lasts(t.minutos!)}`) })),
  ] };
}

const link = (id: IslandId, c: Choice) => el("a", { href: `${ROOT}/${id}/${c.to}`, "data-ir": id, "data-praia": c.to }, el("strong", named(), c.name), el("span", {}, c.why));

/** O bloco no cimo do painel da ilha. Muda com a hora escolhida. */
export function createWhere(data: Data, id: IslandId, beaches: Beach[], trails: Trail[], level: "h2" | "h3" = "h3") {
  const node = el("section", { class: "onde", "aria-labelledby": "onde-titulo" });
  return { node, set(offset: number, now: number, featuredWalk?: string) {
    const a = whereNow(data, id, beaches, trails, offset, now), t = hourStart(now) + offset * H;
    // Se há outra opção, deixar o percurso em destaque para a secção Natureza.
    if (featuredWalk && a.choices.length > 1) a.choices = a.choices.filter(c => c.to !== TRAIL + featuredWalk);
    node.dataset.estado = a.mood;
    node.replaceChildren(el(level, { id: "onde-titulo" }, a.choices.length ? tr(`Onde se está bem ${hourLabel(t, offset, now)}`, `Good places ${offset ? hourLabel(t, offset, now) : "right now"}`) : tr(`Condições ${hourLabel(t, offset, now)}`, `Conditions ${offset ? hourLabel(t, offset, now) : "right now"}`)), el("p", {}, [a.text, a.when].filter(Boolean).join(" ")),
      ...(a.choices.length ? [el("ul", { class: "escolhas" }, ...a.choices.map((c) => el("li", {}, link(id, c)))), el("p", { class: "nota" }, tr("Não diz se é seguro nadar.", "This does not say whether it is safe to swim."))] : []));
    return a;
  } };
}

/** As nove ilhas numa folha: primeiro a minha, depois onde está bom. */
export function fillWhere(box: HTMLElement, data: Data, beaches: Record<string, Beach[]>, trails: Record<string, Trail[]>, mine: IslandId | null, offset: number, now: number) {
  const check = warningsFor(data.warnings, "terceira", now);
  if (check.kind === "ilegivel" || check.stale) {
    const time = data.warnings?.fetchedAt;
    box.replaceChildren(el("h3", {}, tr("Avisos por confirmar", "Warnings unconfirmed")),
      el("p", {}, time && Number.isFinite(Date.parse(time)) && tr(`Última leitura às ${clock(time, now)}. `, `Last checked at ${clock(time, now)}. `),
        tr("As sugestões voltam quando houver uma leitura atual.", "Suggestions will return when we have fresh data.")),
      el("a", { href: "https://www.ipma.pt/" }, tr("Ver avisos no IPMA", "Check IPMA warnings")));
    return;
  }
  const rows = ROUTE.map((id) => ({ id, a: whereNow(data, id, beaches[id] ?? [], trails[id] ?? [], offset, now) })).sort((x, y) => Number(y.id === mine) - Number(x.id === mine));
  const row = ({ id, a }: (typeof rows)[number]) => {
    const view = warningsFor(data.warnings, id, now, offset ? hourStart(now) + offset * H : now), top = view.kind === "ativos" ? view.active[0]! : null;
    const best = a.choices[0];
    return el("li", {}, el("a", { href: `${ROOT}/${id}`, "data-ir": id }, el("img", { src: `/ilhas/${id}-320.avif`, alt: "" }), el("strong", {}, ISLANDS.find((i) => i.id === id)!.name, id === mine && el("small", {}, tr("a minha ilha", "my island"))),
      el("span", {}, a.mood === "bem" ? (best ? `${best.name}. ${best.why}.` : a.text) : [a.text, a.when].filter(Boolean).join(" ")), top?.level === "yellow" && el("small", { class: "dito" }, tr(`Aviso amarelo: ${warningType(top.type)}`, `Yellow warning: ${warningType(top.type)}`))));
  };
  const good = rows.filter((r) => r.a.mood === "bem"), rest = rows.filter((r) => r.a.mood !== "bem");
  const group = (title: string, list: typeof rows) => (list.length ? [el("h3", {}, title), el("ul", {}, ...list.map(row))] : []);
  const t = hourStart(now) + offset * H;
  box.replaceChildren(...group(tr(`Está bom ${hourLabel(t, offset, now)}`, `Good ${offset ? hourLabel(t, offset, now) : "right now"}`), good), ...group(tr("É melhor esperar", "Better to wait"), rest),
    el("p", { class: "nota" }, tr("Escolhemos pela chuva, o vento, as ondas que chegam a cada praia, a luz do dia e os trilhos fechados. Não diz se é seguro nadar.", "Chosen from rain, wind, the waves reaching each beach, daylight and closed trails. This does not say whether it is safe to swim.")));
}
