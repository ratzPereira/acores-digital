import { expect, it } from "vitest";
import { FEASTS, TOWNS, dateOf, easter, feastsFor, feastsToday, inTown } from "./calendar.ts";

const on = (nome: string, y: number, concelho?: string) => dateOf(FEASTS.find((f) => f.nome === nome && (!concelho || f.concelho === concelho))!.quando, y);
it("calcula a Páscoa", () => expect([2025, 2026, 2027, 2028, 2038].map(easter)).toEqual(["2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2038-04-25"]));
it("as datas móveis batem certo com as publicadas para 2026 e 2027", () => {
  expect([on("Dia dos Açores", 2026), on("Dia dos Açores", 2027)]).toEqual(["2026-05-25", "2027-05-17"]);
  expect([on("Segunda-feira do Santo Cristo", 2026), on("Segunda-feira do Santo Cristo", 2027)]).toEqual(["2026-05-11", "2027-05-03"]);
  expect(on("Senhor Santo Cristo dos Milagres", 2027)).toBe("2027-05-02");
  expect([on("Dia a seguir ao Corpo de Deus", 2026), on("Dia a seguir ao Corpo de Deus", 2027)]).toEqual(["2026-06-05", "2027-05-28"]);
  expect([on("Santo Cristo dos Milagres", 2026), on("Santo Cristo dos Milagres", 2027), on("Santo Cristo dos Milagres", 2028)]).toEqual(["2026-08-10", "2027-08-09", "2028-08-14"]);
  expect([on("Nossa Senhora do Rosário", 2026), on("Nossa Senhora do Rosário", 2027), on("Nossa Senhora do Rosário", 2028)]).toEqual(["2026-07-20", "2027-07-19", "2028-07-17"]);
  expect(on("Saída dos primeiros romeiros", 2026)).toBe("2026-02-21");
});
it("há 13 feriados nacionais e um por concelho", () => {
  expect(FEASTS.filter((f) => f.tipo === "nacional")).toHaveLength(13);
  expect(FEASTS.filter((f) => f.tipo === "municipal").map((f) => f.concelho).sort()).toEqual(TOWNS.map((t) => t.nome).sort());
  expect(TOWNS).toHaveLength(19);
});
it("conta o dia pela hora dos Açores e nunca dá por certa uma festa sem data marcada", () => {
  expect(feastsToday("terceira", Date.parse("2026-12-26T00:30:00Z")).map((f) => f.nome)).toEqual(["Natal"]);
  expect(feastsToday("terceira", Date.parse("2027-06-20T12:00:00Z"))).toEqual([]);
  expect(feastsToday("faial", Date.parse("2027-06-24T12:00:00Z")).map((f) => f.concelho)).toEqual(["Horta"]);
  expect(feastsFor("corvo", Date.parse("2026-12-26T12:00:00Z"))[0]).toMatchObject({ nome: "Ano Novo", dia: "2027-01-01" });
});
it("diz os concelhos como se dizem", () => expect((["Horta", "Velas", "Nordeste", "Angra do Heroísmo"] as const).map(inTown)).toEqual(["na Horta", "nas Velas", "no Nordeste", "em Angra do Heroísmo"]));
