import { expect, test } from "vitest";
import { catalog, distance, findPlaces, kinds, toggleOption } from "./explorar";
import boxes from "./ilhas.json";
import photos from "./fotografias.json";
import { readFileSync } from "node:fs";

test("cada foto tem um local, créditos, licença e dois WebP locais", () => {
  const keys = new Set(catalog.map(p => p.key));
  expect(new Set(Object.values(photos).map(f => f.id)).size).toBe(244);
  expect(Object.values(photos).filter(f => typeof f.id === "number")).toHaveLength(225);
  expect(kinds.map(kind => catalog.filter(p => p.kind === kind && Object.hasOwn(photos, p.key)).length)).toEqual([88, 93, 43, 20]);
  for (const [key, photo] of Object.entries(photos)) {
    expect(keys.has(key)).toBe(true);
    if (typeof photo.id === "string") {
      const place = catalog.find(p => p.key === key);
      expect(place?.kind === "praia" && !place.item.aproximado && photo.id === "aerea-" + place.item.codigo).toBe(true);
      expect(photo.alt).toContain("Vista aérea");
    }
    expect(photo.titulo && photo.credito && photo.licenca).toBeTruthy();
    expect(photo.termos).toMatch(/^https:\/\/creativecommons\.org\//);
    for (const suffix of ["-mini.webp", ".webp"]) {
      const file = readFileSync(new URL("../../public/locais/" + photo.id + suffix, import.meta.url));
      expect(file.toString("ascii",8,12)).toBe("WEBP");
    }
  }
});

test("os 282 locais das nove ilhas têm chave única e cabem na imagem da respetiva ilha", () => {
  expect(kinds.map(kind => findPlaces({ kind }).length)).toEqual([88, 102, 54, 38]);
  expect(new Set(catalog.map(p => p.key)).size).toBe(282);
  expect(new Set(catalog.map(p => p.island)).size).toBe(9);
  for (const { island, item: { lat, lon } } of catalog) {
    const { w, e, n, s } = boxes[island];
    expect(lat >= s && lat <= n && lon >= w && lon <= e).toBe(true);
  }
});

test("pesquisa por palavras em qualquer ordem, sem acentos, e aceita códigos", () => {
  expect(findPlaces({ query: "Praia de Porto Pim" }).map(r => r.p.key)).toEqual(["faial/praia/porto-pim"]);
  expect(findPlaces({ query: "pim HORTA porto" }).map(r => r.p.key)).toEqual(["faial/praia/porto-pim"]);
  expect(findPlaces({ query: "PRC04FAI" }).map(r => r.p.key)).toEqual(["faial/trilho/prc04fai"]);
  expect(findPlaces({ query: "sao miguel", kind: "praia" })).toEqual(findPlaces({ island: "sao-miguel", kind: "praia" }));
  expect(findPlaces({ query: "cabeco gordo", kind: "miradouro", options: ["alto"] })).toHaveLength(1);
});

test("cruza filtros e favoritos pelos identificadores completos", () => {
  const saved = new Set(["faial/praia/porto-pim", "faial/trilho/prc04fai", "sao-miguel/parque/pinhal-da-paz"]);
  expect(findPlaces({ island: "faial" })).toHaveLength(32);
  expect(findPlaces({ saved, island: "faial", kind: "trilho", options: ["circular"] })).toHaveLength(1);
  expect(findPlaces({ saved, island: "faial", options: ["piscina"] })).toHaveLength(0);
  expect(findPlaces({ saved, kind: "parque", options: ["wc"] })).toHaveLength(1);
  expect(findPlaces({ saved: new Set() })).toHaveLength(0);
});

test("distância em km, raio e ordenação pelo ponto de partida", () => {
  expect(distance({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(111.195, 2);
  const rows = findPlaces({ origin: { lat: 38.55425, lon: -28.60823 }, radius: 5 });
  expect(rows[0]?.p.key).toBe("faial/praia/almoxarife");
  expect(rows[0]?.km).toBe(0);
  expect(rows.length).toBeGreaterThan(1);
  expect(rows.every(({km}, i) => km !== null && km <= 5 && km >= (rows[i-1]?.km ?? 0))).toBe(true);
});


test("as características acumulam entre grupos e substituem-se dentro do grupo", () => {
  let options: string[] = [];
  for (const [key,n] of [["curto",30],["fácil",14],["circular",5]] as const) {
    options = toggleOption("trilho", options, key);
    expect(findPlaces({kind:"trilho",options})).toHaveLength(n);
  }
  expect(toggleOption("trilho", options, "linear")).toEqual(["curto","fácil","linear"]);
  expect(toggleOption("trilho", options, "curto")).toEqual(["fácil","circular"]);
  expect(toggleOption("parque", ["wc"], "agua")).toEqual(["wc","agua"]);
  expect(toggleOption("trilho", [], "wc")).toEqual([]);
});
