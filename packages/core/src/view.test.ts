import { describe, expect, it } from "vitest";
import { arrival, bodyName, exposure, hourAt, lightAt, reachName, seaNow, skyText, sunAt, uvName, windForce, windName, windSide, warningsFor, worstSea, type Hours, type Warning } from "./index.ts";

const now = Date.parse("2026-12-25T12:00:00Z");
const w = (p: Partial<Warning> = {}): Warning => ({ area: "ACE", islands: ["terceira"], type: "Vento", level: "yellow", text: "",
  start: "2026-12-25T00:00:00Z", end: "2026-12-26T00:00:00Z", ...p });
const file = (data: Warning[], staleAfter = "2026-12-25T13:00:00Z") => ({ fetchedAt: "2026-12-25T11:00:00Z", staleAfter, data });

describe("avisos", () => {
  it("'não conseguimos ler' nunca é igual a 'sem avisos'", () => {
    expect(warningsFor(null, "terceira", now).kind).toBe("ilegivel");
    expect(warningsFor({ ...file([]), data: undefined as never }, "terceira", now).kind).toBe("ilegivel");
    expect(warningsFor(file([]), "terceira", now)).toMatchObject({ kind: "nenhum", stale: false });
  });
  it("um 'sem avisos' antigo vem marcado como antigo", () => {
    expect(warningsFor(file([], "2026-12-25T11:59:00Z"), "terceira", now)).toMatchObject({ kind: "nenhum", stale: true });
  });
  it("olhar para amanhã não torna os dados antigos", () => {
    const later = now + 6 * 3_600_000;
    expect(warningsFor(file([w({ start: "2026-12-25T17:00:00Z" })]), "terceira", now, later)).toMatchObject({ kind: "ativos", stale: false });
    expect(warningsFor(file([w({ end: "2026-12-25T17:00:00Z" })]), "terceira", now, later)).toMatchObject({ kind: "nenhum", stale: false });
  });
  it("mostra só os que estão a decorrer nesta ilha, o mais grave primeiro", () => {
    const view = warningsFor(file([w(), w({ level: "red" }), w({ islands: ["corvo"] }), w({ start: "2026-12-25T12:01:00Z" }), w({ end: "2026-12-25T12:00:00Z" })]), "terceira", now);
    expect(view.kind === "ativos" && view.active.map((x) => x.level)).toEqual(["red", "yellow"]);
  });
});
it("o céu segue a chuva e as nuvens, não um código contraditório", () => {
  expect(skyText({ rain: 0, cloud: 98, code: 0 })).toBe("céu coberto");
  expect(skyText({ rain: 0.1, cloud: 98, code: 0 })).toBe("céu coberto");
  expect(skyText({ rain: 0.6, cloud: 100, code: 80 })).toBe("chuva fraca");
  expect(skyText({ rain: 0, cloud: 5, code: 0 })).toBe("céu limpo");
});
it("luz do dia", () => {
  const sun = { sunrise: "2026-12-25T09:00:00Z", sunset: "2026-12-25T18:30:00Z" };
  expect(["12:00", "18:00", "23:00", "03:00"].map((t) => lightAt(sun, Date.parse(`2026-12-25T${t}:00Z`)))).toEqual(["dia", "crepusculo", "noite", "noite"]);
});
it("escolhe a costa com mais mar, e null se não houver a hora atual", () => {
  const h = (waveHeight: number | null, waveDir: number) => [{ time: "2026-12-25T12:00:00Z", waveHeight, waveDir, wavePeriod: 9, seaTemp: 17, level: null }];
  const sea = [{ island: "terceira" as const, coast: "norte" as const, hourly: h(2.3, 340) }, { island: "terceira" as const, coast: "sul" as const, hourly: h(1.8, 200) }];
  expect(worstSea(sea, "terceira", now)).toEqual({ height: 2.3, fromDeg: 340 });
  expect(worstSea(sea, "terceira", now + 7_200_000)).toBeNull();
  expect(worstSea(sea, "corvo", now)).toBeNull();
});

describe("régua das horas", () => {
  const h = (time: string, temp: number) => ({ time, temp, rain: 0, cloud: 0, wind: 0, gust: 0, windDirDeg: 0, code: 0, uv: null });
  const data: Hours[] = [{ island: "terceira", sun: [{ sunrise: "2026-12-25T09:00:00Z", sunset: "2026-12-25T18:30:00Z" }, { sunrise: "2026-12-26T09:01:00Z", sunset: "2026-12-26T18:31:00Z" }],
    hours: [h("2026-12-25T12:00:00Z", 14), h("2026-12-25T13:00:00Z", 15)] }];
  it("escolhe a hora que contém o instante e não inventa fora do alcance", () => {
    expect(hourAt(data, "terceira", now + 59 * 60_000)?.temp).toBe(14);
    expect(hourAt(data, "terceira", now + 60 * 60_000)?.temp).toBe(15);
    expect(hourAt(data, "terceira", now + 2 * 3_600_000)).toBeNull();
    expect(hourAt(data, "corvo", now)).toBeNull();
  });
  it("usa o sol do dia certo", () => {
    expect(sunAt(data, "terceira", now)?.sunrise).toBe("2026-12-25T09:00:00Z");
    expect(sunAt(data, "terceira", now + 20 * 3_600_000)?.sunrise).toBe("2026-12-26T09:01:00Z");
  });
  it("dá nome ao vento e ao UV", () => {
    expect([0, 44, 200, 350, 360].map(windName)).toEqual(["norte", "nordeste", "sul", "norte", "norte"]);
    expect([0.4, 3, 7.4, 8, 11].map(uvName)).toEqual(["baixo", "moderado", "alto", "muito alto", "extremo"]);
  });
  it("dá as duas costas à hora pedida, e nada fora dela", () => {
    const hourly = [{ time: "2026-12-25T12:00:00Z", waveHeight: 2.3, waveDir: 1, wavePeriod: 9, seaTemp: 17, level: null }];
    const sea = [{ island: "terceira" as const, coast: "norte" as const, hourly }];
    expect(seaNow(sea, "terceira", now)).toEqual([{ coast: "norte", height: 2.3, seaTemp: 17, waveDir: 1, period: 9 }]);
    expect(seaNow(sea, "terceira", now + 3_600_000)).toEqual([]);
  });
});

describe("praias", () => {
  const north = "9".repeat(10) + "0".repeat(17) + "9".repeat(9); // mar aberto de 270 a 90 graus
  it("uma praia virada a norte apanha a ondulação de norte e não a de sul", () => {
    expect(exposure(north, 0)).toBeGreaterThan(0.98);
    expect(exposure(north, 180)).toBeLessThan(0.02);
    expect(exposure(north, 90)).toBeGreaterThan(0.3);
    expect(exposure(north, 90)).toBeLessThan(0.7);
    expect([exposure("9".repeat(36), 123), exposure("0".repeat(36), 123)].map((v) => Math.round(v * 100))).toEqual([100, 0]);
  });
  it("sabe por onde entra a ondulação, mesmo quando a terra tapa a direção principal", () => {
    expect(arrival(north, 0)).toBe(0);
    expect(arrival(north, 140)).toBe(90);
    expect(arrival("0".repeat(36), 0)).toBeNull();
  });
  it("diz em palavras o que chega, com fronteiras fixas", () => {
    expect([0, 0.39, 0.4, 1, 1.99, 2, 7].map((m) => reachName(m).level)).toEqual([0, 0, 1, 2, 2, 3, 3]);
    expect(reachName(0.2).long).toBe("Quase sem ondas.");
    expect(reachName(2.1).long).toBe("Ondas grandes, mais altas do que uma pessoa.");
    expect([0.5, 1, 1.7, 3.4].map(bodyName)).toEqual(["pelo joelho", "pela cintura", "da altura de uma pessoa", "com mais do dobro da altura de uma pessoa"]);
    expect([14.9, 15, 36, 56].map(windForce)).toEqual(["fraco", "moderado", "forte", "muito forte"]);
  });
  it("distingue vento do mar, de terra e de lado, também a passar pelo norte", () => {
    expect([windSide(350, 20), windSide(10, 190), windSide(0, 270), windSide(180, 181)]).toEqual(["mar", "terra", "lado", "mar"]);
  });
});

it("doze horas depois, uma lista vazia já não quer dizer que não haja avisos", () => {
  const h = 3_600_000, t = Date.parse("2026-12-26T12:00:00Z"), at = (n: number) => new Date(t + n * h).toISOString();
  const w: Warning = { area: "ACE", islands: ["terceira"], type: "Vento", level: "yellow", text: "", start: at(-20), end: at(5) };
  const file = (age: number, data: Warning[]) => ({ fetchedAt: at(-age), staleAfter: at(2 - age), data });
  expect(warningsFor(file(11, []), "terceira", t)).toMatchObject({ kind: "nenhum", stale: true });
  expect(warningsFor(file(13, []), "terceira", t)).toEqual({ kind: "ilegivel" });
  expect(warningsFor(file(13, [w]), "terceira", t)).toMatchObject({ kind: "ativos", stale: true });
});
