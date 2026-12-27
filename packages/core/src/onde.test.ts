import { describe, expect, it } from "vitest";
import { calmSide, calmest, moodOf, nextOpening, seaWarning, type Mood } from "./onde.ts";
import type { WarningView } from "./view.ts";

const air = { rain: 0, wind: 20, gust: 35, code: 2, windDirDeg: 0 };
const none: WarningView = { kind: "nenhum", stale: false, fetchedAt: "", active: [] };
const warned = (level: "yellow" | "orange" | "red", type = "Vento"): WarningView => ({ kind: "ativos", stale: false, fetchedAt: "", active: [{ area: "ACE", islands: [], type, level, text: "", start: "", end: "" }] });

describe("moodOf", () => {
  it("um aviso laranja manda mais do que tudo, até do que não haver dados", () => {
    expect(moodOf(null, "dia", warned("orange"))).toEqual({ mood: "abrigo", why: "aviso" });
    expect(moodOf(air, "dia", warned("yellow")).mood).toBe("bem");
  });
  it("sem dados nunca é bom tempo", () => expect(moodOf(null, "dia", none).mood).toBe("sem-dados"));
  it("trovoada, vento, noite e chuva", () => {
    expect(moodOf({ ...air, code: 95 }, "dia", none).why).toBe("trovoada");
    expect(moodOf({ ...air, gust: 70 }, "noite", none).why).toBe("vento");
    expect(moodOf(air, "noite", none).mood).toBe("noite");
    expect(moodOf({ ...air, rain: 0.4 }, "dia", none).mood).toBe("chuva");
    expect(moodOf(air, "crepusculo", none).mood).toBe("bem");
  });
});
it("reconhece os avisos do mar pelo nome do IPMA", () => {
  expect(seaWarning(warned("yellow", "Agitação Marítima"))).toBe(true);
  expect(seaWarning(warned("yellow", "Vento"))).toBe(false);
  expect(seaWarning(none)).toBe(false);
});
it("a próxima aberta tem de durar duas horas", () => {
  const m: Mood[] = ["chuva", "bem", "chuva", "bem", "bem", "bem", "noite"];
  expect(nextOpening(m)).toEqual({ from: 3, to: 6 });
  expect(nextOpening(["chuva", "bem", "bem"])).toEqual({ from: 1, to: 3 });
  expect(nextOpening(["bem", "chuva", "bem"])).toBeNull();
});
it("escolhe o mar calmo e o abrigo do vento, e deixa de fora o que não sabe", () => {
  const b = (id: string, reach: number | null, vira: number) => ({ id, reach, vira });
  const list = [b("exposta", 0.2, 0), b("abrigada", 0.3, 180), b("bravo", 2, 180), b("sem", null, 180)];
  expect(calmest(list, air).map((x) => x.id)).toEqual(["abrigada", "exposta"]);
  expect(calmest(list, { ...air, wind: 40 }).map((x) => x.id)).toEqual(["abrigada"]);
});
it("só aponta uma costa quando a diferença se nota", () => {
  expect(calmSide([{ reach: 2, vira: 0 }, { reach: 0.3, vira: 180 }])).toBe("sul");
  expect(calmSide([{ reach: 0.6, vira: 0 }, { reach: 0.3, vira: 180 }])).toBeNull();
  expect(calmSide([{ reach: 2, vira: 0 }, { reach: 0.3, vira: 90 }])).toBeNull();
});
