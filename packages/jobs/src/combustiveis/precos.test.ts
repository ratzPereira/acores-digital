import { readFileSync } from "node:fs";
import { FuelPrice } from "@acores/core";
import { describe, expect, it } from "vitest";
import { fromForm, fromPage, merge, missing, wanted, write } from "./precos.ts";

const at = (s: string) => Date.parse(s), act = "https://jo.azores.gov.pt/pdf/jornais/I-2026-165-S0.pdf";
const form = { MES: "01/2027", LIGACAO: act, GASOLINA: "1,812", GASOLEO: "1.920 €", AGRICOLA: "1,60", PESCA: "1,430", GAS: "2,3", GAS_LEVE: "2,500" };
const december = fromForm({ ...form, MES: "12/2026", GASOLINA: "1,834", GASOLEO: "1,943" });
// Texto real de 26 de dezembro de 2026, só com as linhas que se leem.
const page = `> Nos Açores, desde 1 de dezembro de 2026, os preços máximos mensais são de 1,834 €/litro na gasolina 95 e de 1,943 €/litro no gasóleo rodoviário (Despacho Normativo n.º 37/2026, publicado a 30 de novembro de 2026).
| Combustível | Preço máximo | Desde 1 de novembro de 2026 | Variação |
| --- | ---: | ---: | ---: |
| Gasolina 95 | 1,834 € | 1,934 € | −0,100 € |
| Gasóleo rodoviário | 1,943 € | 1,994 € | −0,051 € |
Decisão em vigor: [Despacho Normativo n.º 37/2026](https://jo.azores.gov.pt/pdf/jornais/I-2026-153-S0.pdf).`;

describe("formulário dos combustíveis", () => {
  it("aceita vírgula, ponto e o símbolo do euro", () => {
    expect(fromForm(form).map((r) => r.priceEur)).toEqual([1.812, 1.92, 1.6, 1.43, 2.3, 2.5]);
    expect(fromForm(form)[0]!.validFrom).toBe("2027-01-01");
  });
  it.each([[{ MES: "2027-01" }, "mês"], [{ MES: "13/2026" }, "mês"], [{ LIGACAO: "https://exemplo.pt/x" }, "Jornal Oficial"], [{ GASOLINA: "18,12" }, "não parece"], [{ GASOLEO: "1920" }, "não parece"]])("recusa %o", (bad, why) => {
    expect(() => fromForm({ ...form, ...bad })).toThrow(why);
  });
  it("guarda os do próximo mês sem perder os que valem hoje, e limpa os velhos quando o mês muda", () => {
    const both = merge(december, fromForm(form), at("2026-12-30T12:00:00Z"));
    expect(both).toHaveLength(12);
    expect(merge(both, fromForm(form), at("2027-01-02T12:00:00Z"))).toHaveLength(6);
    expect(FuelPrice.array().parse(JSON.parse(write(both)))).toEqual(both);
  });
  it("trava um engano nos números ou no mês", () => {
    expect(() => merge(december, fromForm({ ...form, GASOLINA: "2,812" }), at("2026-12-30T12:00:00Z"))).toThrow("grande demais");
    expect(() => merge(december, fromForm({ ...form, MES: "03/2027" }), at("2026-12-30T12:00:00Z"))).toThrow("deste mês ou do próximo");
  });
  it("começa a pedir o mês seguinte na última semana dos Açores, incluindo fevereiro", () => {
    expect([wanted(at("2026-12-25T00:59:00Z")), wanted(at("2026-12-25T01:00:00Z")), wanted(at("2027-01-01T12:00:00Z"))]).toEqual(["2026-12-01", "2027-01-01", "2027-01-01"]);
    expect(wanted(at("2027-02-22T13:00:00Z"))).toBe("2027-03-01");
    expect(wanted(at("2028-02-23T13:00:00Z"))).toBe("2028-03-01");
    expect(missing(december, "2026-12-01")).toEqual([]);
    expect(missing(december, "2027-01-01")).toHaveLength(6);
  });
});

describe("recolha automática", () => {
  it("lê a gasolina e o gasóleo, iguais aos que temos do Jornal Oficial", () => {
    const read = fromPage(page), ours = JSON.parse(readFileSync(new URL("./fixtures/dezembro.json", import.meta.url), "utf8"));
    expect(read.map(({ via, ...r }) => r)).toEqual(ours);
    expect(read[0]!.via).toContain("combustivel.com.pt");
  });
  it("falha alto se a página mudar ou se contradisser", () => {
    expect(() => fromPage(page.replace("| Gasolina 95 | 1,834", "| Gasolina 95 | 1,843"))).toThrow("não dizem o mesmo");
    expect(() => fromPage("<html>")).toThrow("formato");
  });
});
