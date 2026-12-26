/** Fotografia aérea por quadrados: ao aproximar, descarrega só o que está à vista. Medidas iguais a tools/render-islands/mosaico.py. */
import type { IslandId } from "@acores/core/islands";
import boxes from "../data/ilhas.json";
import index from "../data/mosaico.json";
import { el } from "./dom.ts";

const TILE = 1024, OVER = 1, ACROSS = 1700, DOWN = 1500;
/** Quadrados guardados ao mesmo tempo; cada um ocupa 4 MB de memória depois de aberto. */
const KEEP = 36;
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Beach = { id: string; lat: number; lon: number };

/** Metros por unidade de largura da ilha. */
export const metresAcross = (id: IslandId) => {
  const b = boxes[id];
  return (b.e - b.w) * 111_320 * Math.cos((((b.n + b.s) / 2) * Math.PI) / 180);
};

/** O recorte de uma praia, em frações da imagem da ilha. */
function patch(id: IslandId, { lat, lon }: Beach): Rect {
  const b = boxes[id], dx = ACROSS / 2 / (111_320 * Math.cos((lat * Math.PI) / 180)), dy = DOWN / 2 / 111_320;
  const x = (v: number) => Math.min(1, Math.max(0, (v - b.w) / (b.e - b.w))), y = (v: number) => Math.min(1, Math.max(0, (b.n - v) / (b.n - b.s)));
  return { x0: x(lon - dx), x1: x(lon + dx), y0: y(lat + dy), y1: y(lat - dy) };
}

/**
 * Mostra em `photo` o que falta para a vista atual.
 * `view`: a parte da ilha que está no ecrã, em frações da imagem. `scale`: píxeis do ecrã por metro.
 */
export function drawMosaic(photo: HTMLElement, id: IslandId, beaches: Beach[], view: Rect, scale: number) {
  const { width, height, tiles } = (index as Record<IslandId, { width: number; height: number; tiles: number[][] }>)[id];
  const own = boxes[id].width / metresAcross(id);
  const wanted = new Map<string, Rect>();
  const inside = (r: Rect) => r.x1 > view.x0 && r.x0 < view.x1 && r.y1 > view.y0 && r.y0 < view.y1;
  if (scale > own * 1.1) for (const [x, y] of tiles as [number, number][]) {
    const r = { x0: Math.max(0, x * TILE - OVER) / width, y0: Math.max(0, y * TILE - OVER) / height,
      x1: Math.min(width, (x + 1) * TILE + OVER) / width, y1: Math.min(height, (y + 1) * TILE + OVER) / height };
    if (inside(r)) wanted.set(`${x}-${y}`, r);
  }
  if (scale > 0.25) for (const b of beaches) {
    const r = patch(id, b);
    if (inside(r)) wanted.set(`praia-${b.id}`, r);
  }
  let box = photo.querySelector<HTMLElement>(".mosaico");
  if (!box) {
    if (!wanted.size) return;
    box = el("div", { class: "mosaico" });
    [...photo.querySelectorAll("picture, .detalhe")].at(-1)!.after(box);
  }
  const have = new Map([...box.querySelectorAll("img")].map((n) => [n.dataset.q!, n]));
  for (const [key, r] of wanted) {
    const old = have.get(key);
    if (old) { have.delete(key); continue; }
    const pc = (v: number) => `${(v * 100).toFixed(4)}%`;
    const img = el("img", { alt: "", draggable: "false", "data-q": key, class: key.startsWith("praia") ? "recorte" : "",
      style: `left:${pc(r.x0)};top:${pc(r.y0)};width:${pc(r.x1 - r.x0)};height:${pc(r.y1 - r.y0)}` }) as HTMLImageElement;
    img.addEventListener("load", () => img.classList.add("pronta"), { once: true });
    img.addEventListener("error", () => img.remove(), { once: true });
    img.src = `/ilhas/${id}/${key}.avif`;
    box.append(img);
  }
  // os que saíram do ecrã ficam, até serem demais
  const spare = [...have.values()];
  for (const n of spare.slice(0, Math.max(0, spare.length + wanted.size - KEEP))) n.remove();
}
export const clearMosaic = (photo: HTMLElement) => photo.querySelector(".mosaico")?.remove();
