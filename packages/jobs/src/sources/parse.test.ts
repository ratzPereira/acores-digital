import { readFileSync } from "node:fs";
import { FILES, ISLANDS, ISLAND_IDS } from "@acores/core";
import { describe, expect, it } from "vitest";
import { parseJson } from "../lib/http.ts";
import { parse as forecast } from "./ipma-forecast/parse.ts";
import { parse as seismic } from "./ipma-seismic/parse.ts";
import { parse as warnings } from "./ipma-warnings/parse.ts";
import { parse as hours } from "./openmeteo-hours/parse.ts";
import { parse as now } from "./openmeteo-now/parse.ts";
import { parse as sea } from "./openmeteo-sea/parse.ts";
import { parseAlerts, parseGreat } from "./visitazores-trails/parse.ts";

const real = (id: string) => JSON.parse(readFileSync(new URL(`./${id}/fixtures/real.json`, import.meta.url), "utf8"));
const terceira = ISLANDS.find((i) => i.id === "terceira")!;
const parsers = {
  "ipma-warnings": warnings, "ipma-seismic": seismic, "ipma-forecast": (r: unknown) => forecast(r, terceira),
  "openmeteo-now": now, "openmeteo-hours": hours, "openmeteo-sea": sea,
};

describe.each(Object.entries(parsers))("%s", (_id, parse) => {
  it.each([["array vazio", []], ["objeto vazio", {}], ["null", null], ["HTML", "<!DOCTYPE html><html></html>"]])(
    "rejeita %s em vez de o tratar como ausência de ocorrências", (_n, body) => expect(() => parse(body)).toThrow());
});
it("recusa HTML no lugar de JSON", () => {
  expect(() => parseJson("<!DOCTYPE html>", "api.ipma.pt")).toThrow("api.ipma.pt não devolveu JSON");
});

describe("avisos", () => {
  const raw = real("ipma-warnings") as Record<string, unknown>[];
  const patch = (p: object) => raw.map((w) => (w.idAreaAviso === "ACE" && w.awarenessLevelID !== "green" ? { ...w, ...p } : w));
  it("lê os dois avisos reais e aplica-os a todo o grupo", () => {
    const out = warnings(raw);
    expect(FILES["warnings.json"].shape.data.parse(out)).toEqual(out);
    expect(out.map((w) => [w.area, w.islands.length, w.start])).toEqual([
      ["ACE", 5, "2026-12-24T20:30:00.000Z"], ["AOR", 2, "2026-12-25T00:00:00.000Z"]]);
    expect(out[0]!.text).toBe("Precipitação por vezes FORTE.");
  });
  it("tudo a verde dá uma lista vazia", () => {
    expect(warnings(raw.map((w) => ({ ...w, awarenessLevelID: "green" })))).toEqual([]);
  });
  it("um grupo em falta é erro, não é 'sem avisos'", () => {
    expect(() => warnings(raw.filter((w) => w.idAreaAviso !== "AOC"))).toThrow("AOC");
  });
  it("aceita laranja, vermelho, tipos novos e texto null, mas não um nível desconhecido", () => {
    expect(warnings(patch({ awarenessLevelID: "red", awarenessTypeName: "Poeiras", text: null }))[0])
      .toMatchObject({ level: "red", type: "Poeiras", text: "" });
    expect(warnings(patch({ awarenessLevelID: "orange" }))[0]!.level).toBe("orange");
    expect(() => warnings(patch({ awarenessLevelID: "purple" }))).toThrow("purple");
  });
});

describe("sismos", () => {
  const raw = real("ipma-seismic");
  const one = (p: object) => seismic({ ...raw, data: [{ ...raw.data[0], ...p }] })[0]!;
  it("lê a lista real, do mais recente para o mais antigo", () => {
    const out = seismic(raw);
    expect(FILES["quakes.json"].shape.data.parse(out)).toEqual(out);
    expect(out).toHaveLength(raw.data.length);
    expect(out[0]!.time).toBe("2026-12-23T19:54:47.000Z");
    expect(out.at(-1)).toMatchObject({ nearest: "faial", magnitude: 2.9, felt: null });
  });
  it.each(["-99.0", "-1", "", null])("magnitude %j é sem valor", (magnitud) => expect(one({ magnitud }).magnitude).toBeNull());
  it("mostra a intensidade sentida", () => {
    expect(one({ sensed: true, degree: "IV", local: "Horta" }).felt).toBe("intensidade IV, Horta");
  });
  it("não inventa coordenadas", () => {
    expect(() => one({ lat: null })).toThrow();
    expect(() => one({ lat: "" })).toThrow();
  });
});

describe("previsão", () => {
  const raw = real("ipma-forecast");
  it("lê cinco dias e converte as strings", () => {
    const out = forecast(raw, terceira);
    expect(FILES["forecast.json"].shape.data.parse(out)).toEqual(out);
    expect(out).toHaveLength(5);
    expect(out[0]).toEqual({ island: "terceira", date: "2026-12-25", tMin: 11.8, tMax: 15, rainProb: 100, windDir: "N", windClass: 2, weatherType: 9 });
  });
  it("-99 e null são sem valor, nunca graus", () => {
    const data = [{ ...raw.data[0], tMin: "-99.0", tMax: null, idWeatherType: -99 }];
    expect(forecast({ ...raw, data }, terceira)[0]).toMatchObject({ tMin: null, tMax: null, weatherType: null });
  });
  it("rejeita a previsão de outra ilha", () => expect(() => forecast({ ...raw, globalIdLocal: 1 }, terceira)).toThrow());
});

describe("tempo agora", () => {
  const raw = real("openmeteo-now");
  it("devolve as nove ilhas, com o sol em UTC", () => {
    const out = now(raw);
    expect(FILES["now.json"].shape.data.parse(out)).toEqual(out);
    expect(out.map((n) => n.island)).toEqual([...ISLAND_IDS]);
    expect(out[0]!.sunrise).toBe("2026-12-25T08:51:00.000Z");
  });
  it("rejeita uma ordem trocada", () => expect(() => now([...raw].reverse())).toThrow("outro local"));
  it("rejeita temperatura null", () => {
    expect(() => now(raw.map((r: any) => ({ ...r, current: { ...r.current, temperature_2m: null } })))).toThrow();
  });
});

describe("mar", () => {
  const raw = real("openmeteo-sea");
  it("devolve norte e sul das nove ilhas, sem publicar o nível do mar", () => {
    const out = sea(raw);
    expect(FILES["sea.json"].shape.data.parse(out)).toEqual(out);
    expect(out).toHaveLength(18);
    expect(out.flatMap((s) => s.hourly).every((h) => h.level === null)).toBe(true);
  });
  it("aceita uma hora a null, mas não uma série inteira", () => {
    const nulls = (keep: number) => raw.map((r: any) => ({ ...r, hourly: { ...r.hourly, wave_height: r.hourly.wave_height.map((v: number, i: number) => (i < keep ? v : null)) } }));
    expect(sea(nulls(1))[0]!.hourly[5]!.waveHeight).toBeNull();
    expect(() => sea(nulls(0))).toThrow("sem ondulação");
  });
});

describe("próximas horas", () => {
  const raw = real("openmeteo-hours");
  it("lê 36 horas seguidas por ilha, em UTC", () => {
    const out = hours(raw);
    expect(FILES["hours.json"].shape.data.parse(out)).toEqual(out);
    expect(out.map((x) => x.island)).toEqual([...ISLAND_IDS]);
    const t = out[0]!.hours.map((h) => Date.parse(h.time));
    expect(t.every((v, i) => i === 0 || v - t[i - 1]! === 3_600_000)).toBe(true);
    expect(t[0]).toBe(Date.parse(`${raw[0].hourly.time[0]}Z`) - raw[0].utc_offset_seconds * 1000);
  });
  it("uma hora em falta é erro", () => {
    const cut = structuredClone(raw);
    cut[3].hourly.temperature_2m.pop();
    expect(() => hours(cut)).toThrow();
  });
});

describe("trilhos fechados", () => {
  const page = (f: string) => readFileSync(new URL(`./visitazores-trails/fixtures/${f}.html`, import.meta.url), "utf8");
  const alerts = page("alertas"), great = page("grandes-rotas");
  it("lê a página real: 18 fechados e nenhum em manutenção", () => {
    const out = parseAlerts(alerts);
    expect(FILES["trails.json"].shape.data.parse(out)).toEqual(out);
    expect(out).toHaveLength(18);
    expect(out.every((t) => t.state === "fechado")).toBe(true);
    expect(out.map((t) => t.code)).toContain("PR01FLO");
  });
  it("sabe que as Flores têm uma etapa encerrada, pelo nome da Grande Rota", () => {
    expect(parseGreat(great)).toEqual([{ code: "GR01FLO", state: "parcial", note: "Etapa 2 Encerrada" }]);
    expect(() => parseGreat(great.replace("Grande Rota das Flores (", "Rota Nova ("))).toThrow("desconhecida");
  });
  it.each([["página vazia", ""], ["outra página", great], ["código estranho", alerts.replace("PR05SMA", "Costa")], ["códigos noutro sítio", alerts.replaceAll("views-field-field-trail-code", "codigo")],
    ["lista sumida sem o dizer", alerts.replace(/<div class="view-content">[\s\S]*?(?=<div class="attachment)/, "")]])("%s é erro, não é 'nada fechado'", (_n, html) => {
    expect(() => parseAlerts(html)).toThrow();
  });
});
