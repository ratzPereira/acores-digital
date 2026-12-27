import { expect, it } from "vitest";
import { comingUp, season } from "./touradas.ts";

const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
it("a época abre a 1 de maio e fecha a 15 de outubro", () => {
  expect(season(at("2026-12-27"))).toEqual({ open: false, starts: "2027-05-01", wait: 125 });
  expect(season(at("2027-04-30"))).toMatchObject({ open: false, wait: 1 });
  expect(season(at("2027-05-01"))).toMatchObject({ open: true });
  expect(season(at("2027-10-15"))).toMatchObject({ open: true, left: 0 });
  expect(season(at("2027-10-16"))).toMatchObject({ open: false, starts: "2028-05-01" });
});
it("mostra as de hoje e as da semana, por ordem", () => {
  const b = (date: string, time: string | null) => ({ date, time, kind: "Tourada", parish: null, place: null, url: "https://x.pt" });
  expect(comingUp([b("2027-07-08", "18:30"), b("2027-07-05", null), b("2027-07-05", "18:30"), b("2027-07-04", "18:30"), b("2027-07-12", null)], at("2027-07-05")).map((x) => `${x.date} ${x.time}`))
    .toEqual(["2027-07-05 18:30", "2027-07-05 null", "2027-07-08 18:30"]);
});
