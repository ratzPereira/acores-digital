import { readFileSync } from "node:fs";
import { FILES, ISLANDS, ISLAND_IDS } from "@acores/core";
import { describe, expect, it } from "vitest";
import { parseJson } from "../lib/http.ts";
import { parse as forecast } from "./ipma-forecast/parse.ts";
import { parse as seismic } from "./ipma-seismic/parse.ts";
import { parse as warnings } from "./ipma-warnings/parse.ts";
import { parse as clouds } from "./noaa-metar/parse.ts";
import { parse as hours } from "./openmeteo-hours/parse.ts";
import { parse as now } from "./openmeteo-now/parse.ts";
import { parse as sea } from "./openmeteo-sea/parse.ts";
import { parse as felt } from "./prociv-felt/parse.ts";
import { parseAlerts, parseGreat } from "./visitazores-trails/parse.ts";

const real = (id: string) => JSON.parse(readFileSync(new URL(`./${id}/fixtures/real.json`, import.meta.url), "utf8"));
const terceira = ISLANDS.find((i) => i.id === "terceira")!;
const parsers = {
  "ipma-warnings": warnings, "ipma-seismic": seismic, "ipma-forecast": (r: unknown) => forecast(r, terceira),
  "prociv-felt": felt, "openmeteo-now": now, "openmeteo-hours": hours, "openmeteo-sea": sea, "noaa-metar": clouds,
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
    expect(out[0]!.sunrise).toBe("2026-12-27T08:52:22.000Z");
    expect(out[0]).toMatchObject({ feelsLike: raw[0].current.apparent_temperature, humidity: raw[0].current.relative_humidity_2m, visibilityM: raw[0].current.visibility });
  });
  it("não carimba uma resposta antiga como atual nem aceita vento em unidades erradas", () => {
    expect(() => now(raw, (raw[0].current.time + 7200) * 1000)).toThrow("atual");
    const changed = structuredClone(raw);
    changed[1].current_units.wind_speed_10m = "m/s";
    expect(() => now(changed)).toThrow();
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
  it("uma série marítima vencida ou com horas repetidas não substitui a anterior", () => {
    expect(() => sea(raw, (raw[0].hourly.time.at(-1) + 3600) * 1000)).toThrow();
    const bad = structuredClone(raw);
    bad[3].hourly.time[4] = bad[3].hourly.time[3];
    expect(() => sea(bad)).toThrow();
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
    expect(t[0]).toBe(raw[0].hourly.time[0] * 1000);
    expect(out[0]!.hours[0]).toMatchObject({ temp: raw[0].hourly.temperature_2m[0], gust: raw[0].hourly.wind_gusts_10m[1] });
  });
  it("atribui a chuva à hora que começa e rejeita uma previsão deslocada", () => {
    const wet = structuredClone(raw);
    wet[0].hourly.precipitation[1] = 4;
    expect(hours(wet)[0]!.hours[0]!.rain).toBe(4);
    expect(() => hours(raw, (raw[0].hourly.time[0] - 3600) * 1000)).toThrow();
    wet[2].hourly.time[2] += 60;
    expect(() => hours(wet)).toThrow();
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

describe("sismos sentidos", () => {
  const raw = real("prociv-felt") as { idalerta: string; aviso: string; data: string; codigo_tipo: string }[];
  const out = felt(raw), one = (id: number) => out.find((f) => f.id === id)!;
  it("lê todos os comunicados reais, sem campos em falta", () => {
    expect(FILES["felt.json"].shape.data.parse(out)).toEqual(out);
    expect(out).toHaveLength(43); // 45 comunicados, e dois são atualizações de outros
    for (const f of out) expect([f.magnitude, f.epicentre, f.intensity, f.islands.length > 0], String(f.id)).not.toContain(null);
  });
  it("passa a hora dos Açores para UTC, no verão e no inverno, e não confunde o dia do sismo com o do comunicado", () => {
    expect(one(3613).time).toBe("2026-11-05T00:51:00.000Z"); // 23:51 de 4 de novembro
    expect(one(3603).time).toBe("2026-10-26T20:28:00.000Z");
    expect(one(3602).time).toBe("2026-10-22T16:14:00.000Z");
  });
  it("sabe em que ilhas se sentiu, mesmo com freguesias de nome enganador", () => {
    expect(one(3529).islands).toEqual(["sao-miguel"]); // Faial da Terra
    expect(one(3567).islands).toEqual(["terceira"]); // São Mateus da Calheta
    expect(one(3571).islands).toEqual(["faial"]); // epicentro ao pé do Pico, sentido na Horta
    expect(one(3609).islands).toEqual(["sao-miguel", "terceira"]);
  });
  it("a atualização tapa o primeiro comunicado", () => {
    expect(one(3516)).toBeDefined();
    expect(out.some((f) => f.id === 3515)).toBe(false);
  });
  it("um sismo de 31 de dezembro comunicado em janeiro fica no ano certo", () => {
    const [f] = felt([{ ...raw[0]!, data: "01 de Janeiro de 2027", aviso: raw[0]!.aviso.replace("do dia 27 de novembro", "do dia 31 de dezembro") }]);
    expect(f!.time).toBe("2026-12-31T23:00:00.000Z");
  });
  it("um texto diferente do costume aparece na mesma, sem inventar valores", () => {
    const [f] = felt([{ ...raw[0]!, aviso: "Crise sísmica em curso na ilha de São Jorge." }]);
    expect(f).toMatchObject({ magnitude: null, epicentre: null, intensity: null, islands: ["sao-jorge"], text: "Crise sísmica em curso na ilha de São Jorge." });
  });
  it("só avisos do tempo dá uma lista vazia", () => expect(felt(raw.filter((a) => a.codigo_tipo === "1"))).toEqual([]));
});

describe("nuvens nos aeroportos", () => {
  const raw = real("noaa-metar") as { icaoId: string; rawOb: string; clouds: unknown[] }[];
  it("passa os pés a metros acima do mar e cada aeroporto fica na sua ilha", () => {
    const out = clouds(raw);
    expect(FILES["clouds.json"].shape.data.parse(out)).toHaveLength(9);
    expect(out.find((a) => a.island === "terceira")).toMatchObject({ station: "LPLA", time: "2026-12-27T12:00:00.000Z", layers: [{ cover: "BKN", baseM: 182 }, { cover: "SCT", baseM: 426 }] });
    expect(out.find((a) => a.island === "pico")!.visibilityM).toBe(2205);
  });
  it("sem camadas, só é céu limpo se a medição o disser", () => {
    const one = { ...raw[0]!, clouds: [] };
    expect(() => clouds([{ ...one, rawOb: "METAR LPAZ 271200Z 13009KT 9000 ///// 19/16 Q1037" }])).toThrow();
    expect(clouds([{ ...one, rawOb: "METAR LPAZ 271200Z 13009KT CAVOK 19/16 Q1037" }])[0]!.layers).toEqual([]);
  });
});
