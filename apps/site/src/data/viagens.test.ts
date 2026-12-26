import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import boxes from "./ilhas.json" with { type: "json" };
import { SPOTS } from "./mapa.ts";
import travel from "./viagens.json" with { type: "json" };

it("cada travessia começa e acaba na ilha certa do mapa, nos dois formatos", () => {
  // se falhar depois de mexer em mapa.ts, correr tools/render-islands/viagens.py
  for (const c of travel.travessias) for (const form of ["wide", "tall"] as const) for (const [k, p] of [[0, c[form][0]!], [1, c[form].at(-1)!]] as const) {
    const id = c.ilhas[k] as keyof typeof SPOTS, [x, y, w] = SPOTS[id][form], h = (w * boxes[id].height) / boxes[id].width;
    expect(Math.abs(p[0]! - x) <= w / 2 && Math.abs(p[1]! - y) <= h / 2, `${c.id} ${form} ${id}`).toBe(true);
  }
});
it("todo o ano há Faial, Pico, São Jorge e Flores, Corvo; o resto é de verão", () => {
  expect(new Set(travel.travessias.filter((c) => !c.verao).flatMap((c) => c.ilhas))).toEqual(new Set(["faial", "pico", "sao-jorge", "flores", "corvo"]));
  expect(new Set(travel.travessias.map((c) => c.id)).size).toBe(travel.travessias.length);
});
it("o aeroporto e as paragens ficam dentro da ilha", () => {
  for (const [id, b] of Object.entries(boxes) as [keyof typeof boxes, (typeof boxes)["pico"]][]) {
    const list = JSON.parse(readFileSync(new URL(`../../public/paragens/${id}.json`, import.meta.url), "utf8")) as [number, number][], a = travel.aeroportos[id];
    expect(list).toHaveLength(travel.paragens[id]);
    for (const [lat, lon] of [...list, [a.lat, a.lon] as const]) expect(lon > b.w && lon < b.e && lat > b.s && lat < b.n, `${id} ${lat} ${lon}`).toBe(true);
  }
});
