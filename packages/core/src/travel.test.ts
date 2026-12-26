import { expect, it } from "vitest";
import { deckName, inSeason, metres, roughly } from "./travel.ts";

it("as linhas de verão vão de junho a setembro, na hora dos Açores", () => {
  const at = (d: string) => inSeason(true, Date.parse(d));
  expect([at("2026-06-01T00:30:00Z"), at("2026-05-31T23:30:00Z"), at("2026-10-01T00:30:00Z"), at("2026-12-26T12:00:00Z")]).toEqual([true, false, false, false]);
  expect(inSeason(false, Date.parse("2026-12-26T12:00:00Z"))).toBe(true);
});
it("descreve o mar", () => expect([0.5, 1, 2.3, 4].map(deckName)).toEqual(["Mar calmo ao largo", "Mar com alguma ondulação", "Mar agitado ao largo", "Mar muito agitado ao largo"]));
it("mede e arredonda distâncias", () => {
  expect(metres(38.5, -28.6, 38.51, -28.6)).toBeCloseTo(1109.5, 0);
  expect([12, 310, 1240].map(roughly)).toEqual(["50\u00a0m", "300\u00a0m", "1,2\u00a0km"]);
});
