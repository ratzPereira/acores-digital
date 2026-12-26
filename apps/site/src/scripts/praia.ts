/** As praias: a lista de uma ilha, a ficha de cada uma e a rosa desenhada no sítio, por cima do mapa. */
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { azoresTime } from "@acores/core/time";
import { exposure, reachName, seaNow, skyText, uvName, windName, windSide } from "@acores/core/view";
import { decimal, el } from "./dom.ts";
import { createRuler, hourLabel, upcoming } from "./horas.ts";
import { capital, collected, warningBlocks, weatherAt, type Data } from "./painel.ts";

export type Beach = { id: string; nome: string; tipo: "areia" | "piscina" | "zona"; lat: number; lon: number; vira: number; aberto: string; codigo: string; concelho: string; epoca: string; aproximado?: boolean };
export type Beaches = Record<string, Beach[]>;

export const beachKind = (b: Beach) => (b.tipo === "areia" ? "Praia de areia" : b.tipo === "piscina" ? "Piscina de mar" : /^(praia|areal)/i.test(b.nome) ? "Praia" : "Zona balnear");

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
  const list = el("ul", { class: "praias" });
  const note = el("p", { class: "nota" }, "As águas balneares oficiais de 2026, da mais abrigada para a mais exposta. Cálculo nosso, com a direção da ondulação ao largo e a terra à volta de cada praia. Não conta com rebentação, correntes nem marés, e não diz se é seguro nadar.");
  return {
    nodes: [list, note],
    set(offset: number, now: number) {
      const rows = beaches.map((b) => ({ b, at: beachAt(data, id, b, offset, now) })).sort((x, y) => (x.at.reach ?? 99) - (y.at.reach ?? 99) || x.b.nome.localeCompare(y.b.nome, "pt"));
      list.replaceChildren(...rows.map(({ b, at }) => el("li", {}, el("a", { href: `/${id}/${b.id}`, "data-ir": id, "data-praia": b.id },
        rose(b, at.coast?.waveDir ?? null, null, "mini"),
        el("strong", {}, b.nome),
        el("span", {}, at.reach === null ? "sem dados do mar" : reachName(at.reach).short)))));
    },
  };
}

const polar = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return `${(100 + r * Math.sin(a)).toFixed(1)} ${(100 - r * Math.cos(a)).toFixed(1)}`; };
/** Setores azuis: mar aberto. Falhas: terra em frente. As setas vêm de onde vem a ondulação e o vento. */
export function rose(b: Beach, waveFrom: number | null, windFrom: number | null, size: "mini" | "mapa"): SVGElement {
  const inner = size === "mini" ? 34 : 62, outer = 88;
  const sectors = [...b.aberto].map((c, i) => {
    const r = inner + ((outer - inner) * Number(c)) / 9;
    return c === "0" ? "" : `M${polar(i * 10 - 5, inner)}L${polar(i * 10 - 5, r)}A${r} ${r} 0 0 1 ${polar(i * 10 + 5, r)}L${polar(i * 10 + 5, inner)}A${inner} ${inner} 0 0 0 ${polar(i * 10 - 5, inner)}Z`;
  }).join("");
  const wave = waveFrom === null ? "" : `<g class="vaga" transform="rotate(${waveFrom} 100 100)">${(size === "mini" ? [6] : [2, 15, 28]).map((y, i) =>
    size === "mini" ? `<path d="M78 ${y}h44l-22 30z"/>` : `<path style="animation-delay:${i * 0.3}s" d="M74 ${y + 3}q13 -8 26 0t26 0"/>`).join("")}</g>`;
  const wind = windFrom === null ? "" : `<g class="ar" transform="rotate(${windFrom} 100 100)"><path d="M100 -14V16M92 8l8 8 8-8"/></g>`;
  const t = document.createElement("template");
  t.innerHTML = `<svg class="rosa ${size}" viewBox="-16 -16 232 232" aria-hidden="true"><circle cx="100" cy="100" r="${outer}"/><path class="mar-aberto" d="${sectors}"/>${wave}${wind}${size === "mapa" ? '<text x="100" y="54">N</text>' : ""}</svg>`;
  return t.content.firstChild as SVGElement;
}

export function createBeach(data: Data, id: IslandId, b: Beach, now: number, onHour: (offset: number) => void) {
  const island = ISLANDS.find((i) => i.id === id)!;
  const verdict = el("p", { class: "veredito" }), why = el("p", { class: "porque" }), alerts = el("div", { class: "avisos" }), facts = el("dl", { class: "factos" });
  const when = el("h3", { class: "quando" }), back = el("button", { type: "button", class: "voltar" }, "Voltar a agora"), source = el("p", { class: "nota" });
  back.addEventListener("click", () => { onHour(0); ruler?.nodes[0]!.querySelector("input")!.focus(); });
  const hours = data.hours?.data.find((h) => h.island === id);
  const ruler = hours && upcoming([hours], id, now).length ? createRuler(hours, now, onHour) : null;
  const nodes = [
    el("p", { class: "caminho" }, el("a", { href: `/${id}`, "data-ir": id }, `← ${island.name}`)),
    el("h2", { class: "praia" }, b.nome),
    el("p", { class: "tipo" }, `${beachKind(b)}, virada a ${windName(b.vira)}, no concelho ${/^(Horta|Madalena|Calheta|Lagoa|Povoação|Ribeira|Praia)/.test(b.concelho) ? "da" : /^(Lajes|Velas)/.test(b.concelho) ? "das" : /^(Corvo)/.test(b.concelho) ? "do" : "de"} ${b.concelho}. Época balnear de 2026: ${b.epoca}.${b.aproximado ? " O sítio no mapa é aproximado." : ""}`),
    verdict, why, alerts, facts,
    el("div", { class: "horas" }, el("div", { class: "cabeca" }, when, ruler && back), ...(ruler ? ruler.nodes : [el("p", {}, "Não conseguimos ler a previsão das próximas horas.")])),
    el("div", { class: "bloco" }, el("h3", {}, "O que ainda não sabemos"),
      el("p", {}, "Não temos informação sobre caravelas, a bandeira nem a qualidade da água aqui. Vais poder dizer o que vês quando a participação abrir. Na praia, vale sempre a bandeira e o que disser o nadador-salvador.")),
    source,
  ];
  function set(offset: number) {
    const at = beachAt(data, id, b, offset, now), { w, coast, reach } = at;
    const r = reach === null ? null : reachName(reach);
    verdict.textContent = r ? r.long : "Sem dados do mar para esta hora.";
    const side = w && windSide(b.vira, w.windDirDeg);
    why.textContent = [coast && coast.height !== null && coast.waveDir !== null && `Ao largo há ondas de ${decimal(coast.height)}\u00a0m, de ${windName(coast.waveDir)}.`,
      w && `O vento sopra ${side === "mar" ? "do mar" : side === "terra" ? "de terra" : "de lado"}, a ${Math.round(w.wind)}\u00a0km/h.`].filter(Boolean).join(" ");
    alerts.replaceChildren(...warningBlocks(data.warnings, id, at.t, offset, now));
    const uv = offset || !hours ? null : upcoming([hours], id, now)[0]?.uv ?? null;
    const uvNow = offset && w && "uv" in w ? (w.uv as number | null) : uv;
    const fact = (k: string, v: string, note: string) => el("div", {}, el("dt", {}, k), el("dd", {}, v, el("small", {}, note)));
    facts.replaceChildren(
      fact("Água", coast?.seaTemp == null ? "sem dados" : `${Math.round(coast.seaTemp)}°`, "ao largo"),
      fact("Ar", w ? `${Math.round(w.temp)}°` : "sem dados", w ? skyText(w) : ""),
      fact("UV", uvNow === null ? "sem dados" : String(Math.round(uvNow)), uvNow === null ? "" : at.light === "noite" ? "é de noite" : uvName(uvNow)));
    when.textContent = offset ? capital(hourLabel(at.t, offset, now)) : "Próximas 24 horas";
    back.hidden = !offset;
    ruler?.set(offset);
    source.textContent = ["A ondulação que chega é um cálculo nosso, com a terra que tapa a praia. Não conta com rebentação, correntes nem marés, e não diz se é seguro nadar.",
      data.sea && `Mar: Open-Meteo, ${collected(data.sea, now)}.`, (offset ? data.hours : data.now) && `Tempo: Open-Meteo, para ${island.ipmaPlace}, ${collected((offset ? data.hours : data.now)!, now)}.`,
      `Nome e época: Jornal Oficial dos Açores, água balnear ${b.codigo}. Local: APA e OpenStreetMap.`, at.sun && `Sol das ${azoresTime(at.sun.sunrise)} às ${azoresTime(at.sun.sunset)}.`].filter(Boolean).join(" ");
  }
  return { nodes, set, stop() {} };
}
