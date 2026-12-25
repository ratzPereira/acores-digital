import { describe, expect, it } from "vitest";
import { FILES, ISLANDS, ISLAND_IDS, NewsItem, Warning, azoresTime, features, ipmaTimeToUtc, islandsInArea } from "./index.ts";

const warning = {
  area: "ACE", islands: ["terceira", "graciosa", "sao-jorge", "pico", "faial"], type: "Precipitação",
  level: "yellow", text: "Precipitação por vezes FORTE.", start: "2026-12-24T20:30:00.000Z", end: "2026-12-26T00:00:00.000Z",
};
const envelope = {
  source: "ipma-warnings", sourceName: "IPMA", sourceUrl: "https://www.ipma.pt/", attribution: "IPMA",
  fetchedAt: "2026-12-25T10:51:00Z", staleAfter: "2026-12-25T12:51:00Z", data: [warning],
};

describe("ilhas", () => {
  it("tem as nove, sem repetições", () => {
    expect(ISLANDS.map((i) => i.id)).toEqual([...ISLAND_IDS]);
    expect(new Set(ISLANDS.map((i) => i.globalIdLocal)).size).toBe(9);
  });
  it("divide-as pelos três grupos de aviso", () => {
    expect(islandsInArea("AOR")).toEqual(["santa-maria", "sao-miguel"]);
    expect(islandsInArea("ACE")).toHaveLength(5);
    expect(islandsInArea("AOC")).toEqual(["flores", "corvo"]);
  });
  it("tem o ponto de mar norte a norte do ponto sul", () => {
    for (const i of ISLANDS) expect(i.sea.norte.lat).toBeGreaterThan(i.sea.sul.lat);
  });
});

describe("esquemas", () => {
  const file = FILES["warnings.json"];
  it("aceita um envelope válido e uma lista vazia", () => {
    expect(file.safeParse(envelope).success).toBe(true);
    expect(file.safeParse({ ...envelope, data: [] }).success).toBe(true);
  });
  it("não confunde falta de dados com lista vazia", () => {
    expect(file.safeParse({ ...envelope, data: null }).success).toBe(false);
    expect(file.safeParse("<!DOCTYPE html>").success).toBe(false);
  });
  it("rejeita horas sem fuso, verde e grupo incompleto", () => {
    expect(Warning.safeParse({ ...warning, start: "2026-12-24T20:30:00" }).success).toBe(false);
    expect(Warning.safeParse({ ...warning, level: "green" }).success).toBe(false);
    expect(Warning.safeParse({ ...warning, islands: ["terceira"] }).success).toBe(false);
  });
  it("rejeita staleAfter anterior à recolha", () => {
    expect(file.safeParse({ ...envelope, staleAfter: envelope.fetchedAt }).success).toBe(false);
  });
  it("só aceita links https e nenhum campo extra nas notícias", () => {
    const n = { id: "1", title: "Título", url: "https://exemplo.pt/1", outlet: "Jornal", firstSeenAt: "2026-12-25T10:00:00Z", islands: [] };
    expect(NewsItem.safeParse(n).success).toBe(true);
    expect(NewsItem.safeParse({ ...n, url: "javascript:alert(1)" }).success).toBe(false);
    expect(NewsItem.safeParse({ ...n, url: "http://exemplo.pt/1" }).success).toBe(false);
    expect(NewsItem.safeParse({ ...n, resumo: "x" }).success).toBe(false);
  });
});

describe("horas", () => {
  it("mostra a hora dos Açores no inverno e no verão", () => {
    expect(azoresTime("2026-12-25T00:30:00Z")).toBe("23:30");
    expect(azoresTime("2026-07-01T12:00:00Z")).toBe("12:00");
  });
  it("lê as horas do IPMA como UTC", () => {
    expect(ipmaTimeToUtc("2026-12-24T20:30:00")).toBe("2026-12-24T20:30:00.000Z");
    expect(() => ipmaTimeToUtc("2026-12-24T20:30:00Z")).toThrow();
  });
});

it("todos os interruptores começam desligados", () => {
  expect(Object.values(features).every((v) => v === false)).toBe(true);
});
