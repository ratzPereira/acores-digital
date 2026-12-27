import { ISLANDS } from "@acores/core/islands";
import { HAS, openOn, type Opening } from "@acores/core/outings";
import { expect, it } from "vitest";
import places from "./passeios.json" with { type: "json" };
import { onDuty } from "./util.ts";

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 87);
it("cada miradouro e cada parque está na sua ilha", () => {
  for (const i of ISLANDS) for (const s of [...places[i.id].miradouros, ...places[i.id].parques]) {
    const nearest = [...ISLANDS].sort((a, b) => Math.min(km(s, a), km(s, a.sea.norte), km(s, a.sea.sul)) - Math.min(km(s, b), km(s, b.sea.norte), km(s, b.sea.sul)))[0]!;
    if (km(s, i) > 60) throw new Error(`${s.nome} longe de ${i.name}`);
    if (!["pico", "sao-jorge", "faial"].includes(i.id)) expect(nearest.id, s.nome).toBe(i.id);
  }
});
it("as ilhas têm todas miradouros, com altitudes possíveis e do mais alto para o mais baixo", () => {
  for (const i of ISLANDS) { const alts = places[i.id].miradouros.map((m) => m.alt); expect(alts.length).toBeGreaterThan(0); expect(alts).toEqual([...alts].sort((a, b) => b - a)); expect(alts[0]).toBeLessThan(1100); }
});
it("os horários leem-se em todos os dias do ano e os equipamentos têm nome", () => {
  for (const { parques } of Object.values(places)) for (const p of parques as { nome: string; tem: string[]; horas?: Opening }[]) {
    for (const t of p.tem) expect(HAS[t], t).toBeTruthy();
    if (Array.isArray(p.horas)) for (let d = 0; d < 365; d++) { const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10), s = p.horas.find(([a, b]: string[]) => (a! <= b! ? a! <= day.slice(5) && day.slice(5) <= b! : day.slice(5) >= a! || day.slice(5) <= b!)); expect(s, `${p.nome} ${day}`).toBeTruthy(); openOn(p.horas, day, false); }
  }
});
it("os 19 concelhos têm farmácia de serviço, cada um na sua ilha", () => {
  expect(ISLANDS.flatMap((i) => onDuty(i.id))).toHaveLength(19);
  expect(onDuty("faial")).toEqual([{ nome: "Horta", url: "https://www.farmaciasdeservico.net/localidade/acores/horta" }]);
});
