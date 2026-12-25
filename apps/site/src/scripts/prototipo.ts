import type { Now, Sea, Warning } from "@acores/core";
import { azoresTime } from "@acores/core/time";
import { lightAt, skyText, warningsFor, worstSea, type Light } from "@acores/core/view";
import { createScene, type Weather } from "./cena.ts";

type File<T> = { fetchedAt: string; staleAfter: string; data: T };
const ISLAND = "terceira";
const LEVEL = { yellow: ["amarelo", "#F7D038"], orange: ["laranja", "#FF9A3C"], red: ["vermelho", "#FF6B5E"] } as const;

const stage = document.querySelector<HTMLElement>(".palco")!;
const $ = <T extends HTMLElement>(s: string) => stage.querySelector<T>(s)!;
const read = async <T>(file: string): Promise<File<T[]> | null> => {
  try {
    const res = await fetch(`${stage.dataset.url}/${file}`, { cache: "no-cache" });
    const body = await res.json();
    return res.ok && Array.isArray(body?.data) ? body : null;
  } catch {
    return null;
  }
};

const FAKE: Record<string, { light: Light; temp: number; w: Omit<Weather, "night">; code: number }> = {
  limpo: { light: "dia", temp: 22, code: 0, w: { cloud: 12, rain: 0, wind: 12, windFromDeg: 45, wave: { height: 0.8, fromDeg: 320 } } },
  temporal: { light: "dia", temp: 13, code: 65, w: { cloud: 96, rain: 4, wind: 78, windFromDeg: 230, wave: { height: 7, fromDeg: 260 } } },
  tarde: { light: "crepusculo", temp: 18, code: 1, w: { cloud: 45, rain: 0, wind: 22, windFromDeg: 310, wave: { height: 2, fromDeg: 330 } } },
  noite: { light: "noite", temp: 15, code: 2, w: { cloud: 55, rain: 0, wind: 18, windFromDeg: 200, wave: { height: 2.2, fromDeg: 300 } } },
};
const NIGHT = { dia: 0, crepusculo: 0.35, noite: 1 } as const;

const [now, sea, warnings, scene] = await Promise.all([
  read<Now>("now.json"), read<Sea>("sea.json"), read<Warning>("warnings.json"),
  createScene($<HTMLCanvasElement>("canvas"), `/ilhas/${ISLAND}-costa.webp`).catch(() => null),
]);

function show(light: Light, temp: number | null, sky: string, weather: Omit<Weather, "night"> | null, source: string) {
  stage.dataset.luz = light;
  $("#temp").textContent = temp === null ? "" : `${Math.round(temp)}°`;
  $("#ceu").textContent = sky;
  $("#fontes").textContent = source;
  scene?.set(weather && { ...weather, night: NIGHT[light] });
}

function line(text: string) {
  const p = document.createElement("p");
  p.textContent = text;
  $("#avisos").append(p);
}

function showWarnings(t: number) {
  $("#avisos").replaceChildren();
  const view = warningsFor(warnings, ISLAND, t);
  if (view.kind === "ilegivel") return line("Não conseguimos ler os avisos do IPMA. Vê em ipma.pt.");
  if (view.kind === "nenhum") line("Sem avisos para a Terceira");
  for (const w of view.active) {
    const [name, colour] = LEVEL[w.level];
    const p = document.createElement("p");
    p.className = "aviso";
    p.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 23 21H1Z" fill="${colour}"/><path d="M12 9v6m0 2.2v1.6" stroke="#0B2530" stroke-width="2.2"/></svg>`;
    const title = document.createElement("strong");
    title.textContent = `Aviso ${name}: ${w.type.toLowerCase()}`;
    const detail = document.createElement("span");
    detail.textContent = w.text;
    p.append(title, detail);
    $("#avisos").append(p);
  }
  if (view.stale) line(`Avisos das ${azoresTime(view.fetchedAt)}, pode ter mudado.`);
}

function render() {
  const pick = new FormData($<HTMLFormElement>("#provas"));
  stage.dataset.letra = String(pick.get("letra"));
  const fake = FAKE[String(pick.get("tempo"))];
  if (fake) {
    $("#avisos").replaceChildren();
    line("Simulação para testar o desenho. Não são dados reais.");
    return show(fake.light, fake.temp, skyText({ ...fake.w, code: fake.code }), fake.w, "");
  }
  const t = Date.now();
  showWarnings(t);
  const n = now?.data.find((x) => x.island === ISLAND);
  if (!now || !n) return show("noite", null, "Não conseguimos ler o tempo. Vê em ipma.pt.", null, "");
  const wave = sea && t < Date.parse(sea.staleAfter) ? worstSea(sea.data, ISLAND, t) : null;
  const stale = t > Date.parse(now.staleAfter);
  const metres = wave?.height.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  show(lightAt(n, t), n.temp, `${skyText(n)}, vento a ${Math.round(n.wind)} km/h`,
    { cloud: n.cloud, rain: n.rain, wind: n.wind, windFromDeg: n.windDirDeg, wave },
    `Estimativa para Angra do Heroísmo, ${stale ? `dados das ${azoresTime(now.fetchedAt)}, pode ter mudado` : `recolhida às ${azoresTime(now.fetchedAt)}`} (hora dos Açores). ${metres ? `Ondas até ${metres} m na costa mais agitada.` : "Sem dados do mar."}`);
}

$("#provas").addEventListener("change", render);
render();
setInterval(render, 60_000);
