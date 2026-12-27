/** As praias: a lista de uma ilha, a ficha de cada uma e as ondas e o vento desenhados no sítio, por cima do mapa. */
import { ROOT, tr } from "@acores/core/lang";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { azoresTime } from "@acores/core/time";
import { arrival, exposure, reachName, seaNow, skyText, uvName, windForce, windName, windSide } from "@acores/core/view";
import { decimal, named, el, period } from "./dom.ts";
import { createRuler, hourLabel, upcoming } from "./horas.ts";
import { NIGHT, capital, sunSpan, warningBlocks, weatherAt, type Data } from "./painel.ts";
import { collected } from "./sentidos.ts";
import { createReports, joining, reportTag } from "./participar.ts";
import { createPostcard } from "./postal.ts";
import { nearStop } from "./viagem.ts";

export type Beach = { id: string; nome: string; tipo: "areia" | "piscina" | "zona"; lat: number; lon: number; vira: number; aberto: string; codigo: string; concelho: string; epoca: string; aproximado?: boolean };
export type Beaches = Record<string, Beach[]>;

export const beachKind = (b: Beach) => (b.tipo === "areia" ? tr("Praia de areia", "Sandy beach") : b.tipo === "piscina" ? tr("Piscina de mar", "Sea pool") : /^(praia|areal)/i.test(b.nome) ? tr("Praia", "Beach") : tr("Zona balnear", "Bathing area"));

/** O mar que chega à praia: a ondulação ao largo da costa para onde ela vira, descontada da terra que a tapa. */
export function beachAt(data: Data, id: IslandId, b: Beach, offset: number, now: number) {
  const at = weatherAt(data, id, offset, now);
  const side = Math.cos((b.vira * Math.PI) / 180) >= 0 ? "norte" : "sul";
  const coast = seaNow(data.sea?.data ?? [], id, at.t).find((c) => c.coast === side) ?? null;
  const share = coast && coast.waveDir !== null ? exposure(b.aberto, coast.waveDir) : null;
  const reach = coast && coast.height !== null && share !== null ? coast.height * Math.sqrt(share) : null;
  return { ...at, coast, share, reach, level: reach === null ? null : reachName(reach).level };
}

export function beachList(data: Data, id: IslandId, beaches: Beach[]) {
  const groups = el("div", { class: "grupos" });
  const note = el("p", { class: "nota" }, tr("As águas balneares oficiais de 2026. A altura das ondas é um cálculo nosso, com a direção da ondulação ao largo e a terra à volta de cada praia. Não conta com rebentação, correntes nem marés, e não diz se é seguro nadar.", "The official bathing waters for 2026. Wave height is our own calculation, from the direction of the offshore swell and the land around each beach. It does not include breaking waves, currents or tides, and does not say whether it is safe to swim."));
  return {
    nodes: [groups, note],
    set(offset: number, now: number) {
      const rows = beaches.map((b) => ({ b, at: beachAt(data, id, b, offset, now) })).sort((x, y) => (x.at.reach ?? 99) - (y.at.reach ?? 99) || x.b.nome.localeCompare(y.b.nome, "pt"));
      groups.replaceChildren(...[0, 1, 2, 3, null].flatMap((level) => {
        const some = rows.filter((r) => r.at.level === level);
        if (!some.length) return [];
        // o mesmo ponto que está no mapa: o título serve de legenda
        return [el("h3", {}, el("i", { class: "sinal", "data-nivel": String(level ?? ""), "aria-hidden": "true" }), level === null ? tr("Sem dados do mar", "No sea data") : reachName(some[0]!.at.reach!).short, level === null ? null : swellLine(level)),
          el("ul", { class: "praias" }, ...some.map(({ b, at }) => el("li", {}, el("a", { href: `${ROOT}/${id}/${b.id}`, "data-ir": id, "data-praia": b.id },
            el("strong", named(), b.nome), el("small", { class: "tipo-praia" }, beachKind(b)), el("span", {}, !at.level ? "" : metres(at.reach!)), reportTag(`${id}/${b.id}`, now)))))];
      }));
    },
  };
}
/** Uma linha de mar tão agitada como o grupo que abre. */
function swellLine(level: number): SVGElement {
  const h = [0.6, 3, 6.5, 10][level]!, t = document.createElement("template");
  t.innerHTML = `<svg class="agitado" viewBox="0 0 400 24" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><path d="M0 12${Array.from({ length: 10 }, () => `q10 ${-h * 2} 20 0t20 0`).join("")}"/></svg>`;
  return t.content.firstChild as SVGElement;
}
const metres = (m: number) => (m < 0.1 ? tr("menos de 0,1 m", "less than 0.1 m") : `${decimal(m)}\u00a0m`);

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M5.5 12.5 12 19l6.5-6.5"/></svg>';
/** De onde vêm as ondas e o vento, dito por extenso no sítio. `rx` e `ry`: o espaço livre à volta da praia, em píxeis. */
export function signals(b: Beach, at: ReturnType<typeof beachAt>, rx: number, ry: number): HTMLElement {
  const out = el("div", { class: "sinais", "aria-hidden": "true" });
  const spot = (deg: number, k = 1) => { const a = (deg * Math.PI) / 180; return { x: Math.sin(a) * rx * k, y: -Math.cos(a) * ry * k }; };
  const reachTo = (deg: number) => { const p = spot(deg); return Math.hypot(p.x, p.y); };
  const tag = (text: string, detail: string, deg: number | null, kind: string) => {
    const t = el("div", { class: `sinal-nome ${kind}` });
    if (deg !== null) { t.innerHTML = ARROW; (t.firstChild as SVGElement).style.transform = `rotate(${deg}deg)`; }
    t.append(el("b", {}, text, detail && el("small", {}, detail)));
    return t;
  };
  const tags: { node: HTMLElement; x: number; y: number; deg: number }[] = [];
  const from = at.coast?.waveDir == null || at.level === null ? null : arrival(b.aberto, at.coast.waveDir);
  if (at.level && from !== null) {
    // as cristas só se veem onde há mar aberto: a terra recorta-as
    const cut = [...b.aberto].map((c, i) => { const a = (i * Math.PI) / 18, r = Number(c) >= 5 ? 900 : 0; return `${(500 + r * Math.sin(a)).toFixed(0)}px ${(500 - r * Math.cos(a)).toFixed(0)}px`; });
    const crests = Array.from({ length: 5 }, (_, i) => `<path style="--i:${i}" d="M-92 -14Q0 16 92 -14"/>`).join("");
    const sea = el("div", { class: "cristas", "data-nivel": String(at.level), style: `clip-path:polygon(${cut.join(",")});--longe:${-reachTo(from) * 1.25}px` });
    sea.innerHTML = `<svg viewBox="-500 -500 1000 1000"><g transform="rotate(${from})">${crests}</g></svg>`;
    out.append(sea);
    tags.push({ node: tag(tr("As ondas vêm daqui", "Waves come from here"), metres(at.reach!), from, "ondas"), ...spot(from), deg: from });
  } else if (at.level !== null) tags.push({ node: tag(tr("Quase sem ondas", "Almost no waves"), "", null, "ondas"), ...spot(b.vira), deg: b.vira });
  if (at.w) {
    const deg = at.w.windDirDeg, detail = `${Math.round(at.w.wind)}\u00a0km/h`;
    const air = el("div", { class: "sopro", style: `--longe:${-reachTo(deg)}px` });
    air.innerHTML = `<svg viewBox="-500 -500 1000 1000"><g transform="rotate(${deg})">${[-40, -14, 14, 40].map((x, i) => `<path style="--i:${i}" d="M${x} 0v34"/>`).join("")}</g></svg>`;
    out.append(air);
    tags.push({ node: tag(tr("O vento vem daqui", "Wind comes from here"), detail, deg, "vento"), ...spot(deg), deg });
  }
  // duas etiquetas no mesmo sítio: afastam-se na vertical, a seta de cada uma continua certa
  const [one, two] = tags, gap = ry < 110 ? 43 : 56;
  if (one && two && Math.abs(one.x - two.x) < 190 && Math.abs(one.y - two.y) < gap) {
    const push = (gap - Math.abs(one.y - two.y)) / 2, up = one.y <= two.y ? -1 : 1;
    one.y += up * push; two.y -= up * push;
  }
  const low = Math.max(0, -ry * 0.92 - Math.min(...tags.map((t) => t.y)));
  for (const t of tags) { t.y += low; t.node.style.translate = `calc(${t.x.toFixed(0)}px - 50%) calc(${t.y.toFixed(0)}px - 50%)`; out.append(t.node); }
  return out;
}

export function createBeach(data: Data, id: IslandId, b: Beach, now: number, onHour: (offset: number) => void) {
  const island = ISLANDS.find((i) => i.id === id)!;
  const canvas = el("canvas", { "aria-hidden": "true" }) as HTMLCanvasElement, card = canvas.getContext("2d") ? createPostcard(canvas, b.vira, b.tipo === "areia") : null;
  const verdict = el("p", { class: "veredito" }), why = el("p", { class: "porque" }), alerts = el("div", { class: "avisos" }), facts = el("dl", { class: "factos" });
  const when = el("h3", { class: "quando" }), back = el("button", { type: "button", class: "voltar" }, tr("Voltar a agora", "Back to now")), source = el("p", { class: "nota" });
  back.addEventListener("click", () => { onHour(0); ruler?.input.focus(); });
  const hours = data.hours?.data.find((h) => h.island === id);
  const ruler = hours && upcoming([hours], id, now).length ? createRuler(hours, now, onHour) : null;
  const nodes = [
    el("p", { class: "caminho" }, el("a", { href: `${ROOT}/${id}`, "data-ir": id }, `← ${island.name}`)),
    el("h2", named({ class: "praia" }), b.nome),
    el("p", { class: "tipo" }, tr(`${beachKind(b)}, virada a ${windName(b.vira)}, no concelho ${/^(Horta|Madalena|Calheta|Lagoa|Povoação|Ribeira|Praia)/.test(b.concelho) ? "da" : /^(Lajes|Velas)/.test(b.concelho) ? "das" : /^(Corvo)/.test(b.concelho) ? "do" : "de"} ${b.concelho}. Época balnear de 2026: ${b.epoca}.${b.aproximado ? " O sítio no mapa é aproximado." : ""}`, `${beachKind(b)}, facing ${windName(b.vira)}, in the municipality of ${b.concelho}. 2026 bathing season: ${period(b.epoca)}.${b.aproximado ? " The place on the map is approximate." : ""}`)),
    card && el("div", { class: "postal" }, canvas), verdict, why, alerts, facts, joining ? createReports(`${id}/${b.id}`) : null,
    el("div", { class: "horas" }, el("div", { class: "cabeca" }, when, ruler && back), ...(ruler ? ruler.nodes : [el("p", {}, tr("Não conseguimos ler a previsão das próximas horas.", "We could not read the forecast for the next hours."))])),
    el("p", { class: "ligacoes" }, el("a", { href: `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lon}` }, tr("Como chegar, no Google Maps", "Directions, on Google Maps"))),
    nearStop(id, b.lat, b.lon),
    el("div", { class: "bloco" }, el("h3", {}, tr("O que ainda não sabemos", "What we don't know yet")),
      el("p", {}, joining ? tr("Não temos informação sobre a qualidade da água. O que dizem as pessoas não é oficial: na praia, vale sempre a bandeira e o que disser o nadador-salvador.", "We have no information on water quality. What people report is not official: at the beach, always follow the flag and the lifeguard.")
        : tr("Não temos informação sobre caravelas, a bandeira nem a qualidade da água aqui. Vais poder dizer o que vês quando a participação abrir. Na praia, vale sempre a bandeira e o que disser o nadador-salvador.", "We have no information here on Portuguese man o' war, the flag or water quality. At the beach, always follow the flag and the lifeguard."))),
    source,
  ].filter((n) => n !== null);
  function set(offset: number) {
    const at = beachAt(data, id, b, offset, now), { w, coast, reach } = at;
    const r = reach === null ? null : reachName(reach);
    verdict.textContent = r ? r.long : tr("Sem dados do mar para esta hora.", "No sea data for this hour.");
    const side = w && windSide(b.vira, w.windDirDeg), km = w && `${Math.round(w.wind)}\u00a0km/h`;
    why.textContent = [coast && coast.height !== null && coast.waveDir !== null && reach !== null && (reach < coast.height * 0.7
        ? tr(`No mar alto há ondas de ${decimal(coast.height)}\u00a0m, de ${windName(coast.waveDir)}, mas a terra à volta tapa ${reach < coast.height * 0.25 ? "quase todas" : "parte delas"}.`, `Out at sea there are waves of ${decimal(coast.height)}\u00a0m, from the ${windName(coast.waveDir)}, but the land around blocks ${reach < coast.height * 0.25 ? "almost all of them" : "some of them"}.`)
        : tr(`Vêm de ${windName(coast.waveDir)}, com pouca terra a tapá-las.`, `They come from the ${windName(coast.waveDir)}, with little land in the way.`)),
      w && tr(`Vento ${windForce(w.wind)}, a ${km}, ${side === "mar" ? "do mar para terra" : side === "terra" ? "da terra para o mar" : "de lado"}.`, `${windForce(w.wind).replace(/^./, (c) => c.toUpperCase())} wind at ${km}, ${side === "mar" ? "from the sea" : side === "terra" ? "from the land" : "from the side"}.`)].filter(Boolean).join(" ");
    card?.set({ cloud: w?.cloud ?? 0, rain: w?.rain ?? 0, wind: w?.wind ?? 0, windFromDeg: w?.windDirDeg ?? 0, night: NIGHT[at.light], sun: sunSpan(at.sun, at.t) }, reach);
    alerts.replaceChildren(...warningBlocks(data.warnings, id, at.t, offset, now));
    const uv = offset || !hours ? null : upcoming([hours], id, now)[0]?.uv ?? null;
    const uvNow = offset && w && "uv" in w ? (w.uv as number | null) : uv;
    const fact = (k: string, v: string, note: string) => el("div", {}, el("dt", {}, k), el("dd", {}, v, el("small", {}, note)));
    facts.replaceChildren(
      fact(tr("Água", "Water"), coast?.seaTemp == null ? tr("sem dados", "no data") : `${Math.round(coast.seaTemp)}°`, tr("ao largo", "offshore")),
      fact(tr("Ar", "Air"), w ? `${Math.round(w.temp)}°` : tr("sem dados", "no data"), w ? skyText(w) : ""),
      fact(tr("Força do sol", "Sun strength"), uvNow === null ? tr("sem dados", "no data") : capital(at.light === "noite" ? tr("nenhuma", "none") : uvName(uvNow).replace(/o$/, "a")), uvNow === null ? "" : at.light === "noite" ? tr("é de noite", "it is night") : `UV ${Math.round(uvNow)}`));
    when.textContent = offset ? capital(hourLabel(at.t, offset, now)) : tr("Próximas 24 horas", "Next 24 hours");
    back.hidden = !offset;
    ruler?.set(offset);
    source.textContent = [tr("A altura das ondas é um cálculo nosso, com a terra que tapa a praia. Ao rebentar podem ser bem maiores. Não conta com correntes nem marés, e não diz se é seguro nadar.", "Wave height is our own calculation, using the land that shelters the beach. Breaking waves can be much bigger. It does not include currents or tides, and does not say whether it is safe to swim."),
      data.sea && tr(`Mar: Open-Meteo, ${collected(data.sea, now)}.`, `Sea: Open-Meteo, ${collected(data.sea, now)}.`), (offset ? data.hours : data.now) && tr(`Tempo: Open-Meteo, para ${island.ipmaPlace}, ${collected((offset ? data.hours : data.now)!, now)}.`, `Weather: Open-Meteo, for ${island.ipmaPlace}, ${collected((offset ? data.hours : data.now)!, now)}.`),
      tr(`Nome e época: Jornal Oficial dos Açores, água balnear ${b.codigo}. Local: APA e OpenStreetMap.`, `Name and season: Azores Official Journal, bathing water ${b.codigo}. Location: APA and OpenStreetMap.`), at.sun && tr(`Sol das ${azoresTime(at.sun.sunrise)} às ${azoresTime(at.sun.sunset)}.`, `Sun from ${azoresTime(at.sun.sunrise)} to ${azoresTime(at.sun.sunset)}.`)].filter(Boolean).join(" ");
  }
  return { nodes, set, stop() { card?.stop(); } };
}
