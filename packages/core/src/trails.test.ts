import { expect, it } from "vitest";
import { daylightFor, lasts, trailState, walkWeather } from "./trails.ts";

const now = Date.parse("2026-12-26T12:00:00Z"), H = 3_600_000, iso = (h: number) => new Date(now + h * H).toISOString();
const file = { fetchedAt: iso(-1), staleAfter: iso(5), data: [{ code: "PR04SMA", state: "fechado" as const, note: null }, { code: "GR01FLO", state: "parcial" as const, note: "Etapa 2 Encerrada" }] };
it("um trilho fora da lista não é o mesmo que uma lista por ler", () => {
  expect(trailState(null, "PR04SMA", now)).toEqual({ kind: "ilegivel" });
  expect(trailState(file, "PR04SMA", now)).toMatchObject({ kind: "fechado", stale: false });
  expect(trailState(file, "GR01FLO", now)).toMatchObject({ kind: "parcial", note: "Etapa 2 Encerrada" });
  expect(trailState(file, "PRC01TER", now + 6 * H)).toMatchObject({ kind: "livre", stale: true });
});
it("diz se dá para acabar com luz", () => {
  const sun = [{ sunrise: iso(-3), sunset: iso(5) }, { sunrise: iso(21), sunset: iso(29) }];
  expect(daylightFor(sun, now, 300)).toMatchObject({ kind: "dia", end: now + 5 * H });
  expect(daylightFor(sun, now, 301)).toMatchObject({ kind: "acaba-de-noite", sunset: iso(5) });
  expect(daylightFor(sun, now + 6 * H, 60)).toEqual({ kind: "noite", sunrise: iso(21) });
  expect(daylightFor(null, now, 60)).toBeNull();
});
it("junta o tempo da caminhada toda e não inventa horas que não tem", () => {
  const h = (i: number, rain = 0) => ({ time: iso(i), temp: 15 + i, rain, cloud: 0, wind: 0, gust: 30 + i, windDirDeg: 0, code: 0, uv: null });
  const list = [h(0), h(1), h(2, 1), h(3)];
  expect(walkWeather(list, now + 10 * 60_000, 120)).toEqual({ min: 15, max: 17, gust: 32, rainAt: iso(2), storm: false });
  expect(walkWeather(list, now, 60)).toMatchObject({ rainAt: null });
  expect(walkWeather(list, now, 300)).toBeNull();
  expect(walkWeather(null, now, 60)).toBeNull();
});
it("escreve durações", () => expect([45, 180, 150].map(lasts)).toEqual(["45\u00a0min", "3\u00a0h", "2\u00a0h 30\u00a0min"]));
