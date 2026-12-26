import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import boxes from "./ilhas.json" with { type: "json" };
import trails from "./trilhos.json" with { type: "json" };

type Row = { id: string; codigo: string; nome: string; lat: number; lon: number; url: string; caixa?: number[] };
const official = JSON.parse(readFileSync(new URL("../../../../tools/render-islands/trilhos-oficiais.json", import.meta.url), "utf8")) as { codigo: string; nome: string; ilha: string; url: string }[];
const all = (Object.entries(trails) as [keyof typeof boxes, Row[]][]).flatMap(([ilha, list]) => list.map((t) => ({ ilha, t })));

it("cada trilho tem o código, o nome, a ilha e a página da lista oficial", () => {
  const line = (x: { codigo: string; nome: string; ilha: string; url: string }) => [x.codigo, x.nome, x.ilha, x.url].join("|");
  expect(all.map(({ ilha, t }) => line({ ...t, ilha })).sort()).toEqual(official.map(line).sort());
  expect(all).toHaveLength(102);
});
it("começa na ilha certa, que é também a do código", () => {
  const suffix = { "santa-maria": "SMA", "sao-miguel": "SMI", terceira: "TER", graciosa: "GRA", "sao-jorge": "SJO", pico: "PIC", faial: "FAI", flores: "FLO", corvo: "COR" };
  for (const { ilha, t } of all) {
    const b = boxes[ilha];
    expect(t.codigo.endsWith(suffix[ilha]), t.codigo).toBe(true);
    expect(t.lon > b.w && t.lon < b.e && t.lat > b.s && t.lat < b.n, t.codigo).toBe(true);
  }
});
it("há um traçado por trilho, menos no Pico", () => {
  for (const [ilha, list] of Object.entries(trails)) {
    const lines = JSON.parse(readFileSync(new URL(`../../public/trilhos/${ilha}.json`, import.meta.url), "utf8")).trilhos;
    expect(Object.keys(lines).sort(), ilha).toEqual(ilha === "pico" ? [] : list.map((t) => t.id).sort());
  }
});
