import { describe, expect, it } from "vitest";
import { lightAt, skyText, warningsFor, worstSea, type Warning } from "./index.ts";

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
