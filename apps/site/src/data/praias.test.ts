import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import islands from "./ilhas.json" with { type: "json" };
import beaches from "./praias.json" with { type: "json" };

type Official = { codigo: string; ilha: string; concelho: string; nome: string };
const official = JSON.parse(readFileSync(new URL("../../../../tools/render-islands/aguas-balneares-2026.json", import.meta.url), "utf8")) as Official[];
const ours = Object.entries(beaches).flatMap(([ilha, list]) => list.map((b) => ({ ilha, ...b })));

test("as praias são exatamente as 88 da lista oficial, com o mesmo nome, ilha e concelho", () => {
  const key = (b: Official) => `${b.codigo} ${b.ilha} ${b.concelho} ${b.nome}`;
  expect(ours.length).toBe(88);
  expect(ours.map(key).sort()).toEqual(official.map(key).sort());
});

test("cada praia fica dentro do mapa da sua ilha", () => {
  for (const b of ours) {
    const box = islands[b.ilha as keyof typeof islands];
    expect(b.lat > box.s && b.lat < box.n && b.lon > box.w && b.lon < box.e, b.nome).toBe(true);
  }
});
