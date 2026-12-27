import { describe, expect, it } from "vitest";
import { NATURE, airportNow, cloudHeight, natureIn, openOn, viewFrom, type Opening } from "./outings.ts";
import type { Airport } from "./schemas.ts";
import { moonAngle, moonAt, nextShower, nightClouds } from "./sky.ts";

const now = Date.parse("2026-12-27T12:30:00Z");
const at = (layers: Airport["layers"], more: Partial<Airport> = {}): Airport => ({ island: "terceira", station: "LPLA", time: "2026-12-27T12:00:00Z", visibilityM: 9999, layers, ...more });
const file = (a: Airport[]) => ({ fetchedAt: "", staleAfter: "", data: a });

describe("está destapado?", () => {
  it("compara a altitude com a base das nuvens medida", () => {
    const a = at([{ cover: "BKN", baseM: 500 }]);
    expect(viewFrom(1022, a)).toBe("tapado");
    expect(viewFrom(480, a)).toBe("nuvens");
    expect(viewFrom(147, a)).toBe("destapado");
  });
  it("nuvens dispersas não tapam, e uma camada mais alta não conta", () => {
    expect(viewFrom(600, at([{ cover: "FEW", baseM: 400 }, { cover: "OVC", baseM: 1500 }]))).toBe("nuvens");
    expect(cloudHeight(at([{ cover: "FEW", baseM: 400 }, { cover: "OVC", baseM: 1500 }]))).toEqual({ baseM: 1500, thick: true });
    expect(cloudHeight(at([]))).toBeNull();
  });
  it("com nevoeiro no aeroporto não se promete vista", () => expect(viewFrom(50, at([], { visibilityM: 2200 }))).toBe("nevoeiro"));
  it("uma medição com mais de duas horas, ou de outra ilha, é 'não sabemos'", () => {
    expect(airportNow(file([at([])]), "terceira", now)).not.toBeNull();
    expect(airportNow(file([at([])]), "terceira", now + 2 * 3_600_000)).toBeNull();
    expect(airportNow(file([at([])]), "pico", now)).toBeNull();
    expect(airportNow(null, "terceira", now)).toBeNull();
  });
});
describe("horários dos parques", () => {
  const camacho: Opening = [["11-01", "04-30", null, null], ["05-01", "06-30", "09:00-17:00", "11:00-20:00"]];
  it("atravessam o fim do ano e distinguem o fim de semana", () => {
    expect(openOn(camacho, "2026-12-27", false)).toEqual({ kind: "encerrado" });
    expect(openOn(camacho, "2027-05-03", false)).toEqual({ kind: "horas", from: "09:00", to: "17:00" });
    expect(openOn(camacho, "2027-05-02", false)).toEqual({ kind: "horas", from: "11:00", to: "20:00" });
    expect(openOn(camacho, "2027-05-03", true)).toEqual({ kind: "horas", from: "11:00", to: "20:00" });
  });
  it("o que a fonte não diz nunca é 'aberto'", () => {
    expect(openOn(undefined, "2027-05-03", false).kind).toBe("sem-dados");
    expect(openOn([["10-01", "05-31", "08:30-16:30", "?"]], "2027-01-03", false).kind).toBe("sem-dados");
    expect(openOn(camacho, "2027-08-03", false).kind).toBe("sem-dados");
  });
});
describe("céu", () => {
  // tabela 4 do calendário de 2027 da International Meteor Organization
  it.each([["2027-01-07", 0], ["2027-01-22", 180], ["2027-04-06", 0], ["2027-06-11", 90], ["2027-07-18", 180], ["2027-08-02", 0], ["2027-08-25", 270]])("a lua de %s", (day, angle) => {
    const from = moonAngle(Date.parse(`${day}T00:00:00Z`)), into = (angle - from + 360) % 360;
    expect(into).toBeLessThan(15.5);
  });
  it("diz o nome e quanto está iluminada", () => {
    expect(moonAt(Date.parse("2027-01-22T12:00:00Z"))).toMatchObject({ name: "Lua cheia" });
    expect(moonAt(Date.parse("2027-01-22T12:00:00Z")).lit).toBeGreaterThan(0.99);
    expect(moonAt(Date.parse("2027-01-11T00:00:00Z")).name).toBe("Lua a crescer");
  });
  it("a próxima chuva de estrelas, e nenhuma quando a lista acaba", () => {
    expect(nextShower("2026-12-27")!.name).toBe("Quadrântidas");
    expect(nextShower("2027-08-13")!.name).toBe("Perseidas");
    expect(nextShower("2027-12-20")).toBeNull();
  });
  it("sem horas que cheguem à noite, não há previsão do céu", () => {
    const hours = (cloud: number) => Array.from({ length: 8 }, (_, i) => ({ time: new Date(Date.parse("2026-12-27T17:00:00Z") + i * 3_600_000).toISOString(), cloud, rain: 0 }));
    expect(nightClouds(hours(10), "2026-12-27T17:20:00Z")).toBe("limpo");
    expect(nightClouds(hours(95), "2026-12-27T17:20:00Z")).toBe("tapado");
    expect(nightClouds(hours(10), "2026-12-28T17:20:00Z")).toBeNull();
  });
});
it("há sempre alguma coisa na natureza, em todos os meses", () => {
  for (let m = 1; m <= 12; m++) expect(natureIn(m).length).toBeGreaterThan(0);
  expect(natureIn(12, "pico").map((n) => n.id)).toEqual(["cachalotes"]);
  expect(new Set(NATURE.map((n) => n.id)).size).toBe(NATURE.length);
});
