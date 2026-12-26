import { describe, expect, it } from "vitest";
import { euros, fuelAt, fuelChange, fuelIsCurrent, monthName, phone, spelledOut, strength } from "./useful.ts";

describe("combustíveis e telefones", () => {
  it("mostra o preço de hoje e o do mês seguinte, e troca à meia-noite dos Açores", () => {
    const rows = [{ product: "Gasolina 95", priceEur: 1.834, validFrom: "2026-12-01" }, { product: "Gasolina 95", priceEur: 1.812, validFrom: "2027-01-01" }];
    const see = (t: string) => fuelAt(rows, Date.parse(t)).map((f) => [f.now.priceEur, f.next?.priceEur]);
    expect(see("2026-12-30T12:00:00Z")).toEqual([[1.834, 1.812]]);
    expect(see("2027-01-01T00:30:00Z")).toEqual([[1.834, 1.812]]);
    expect(see("2027-01-01T01:30:00Z")).toEqual([[1.812, undefined]]);
    expect([fuelChange(1.834, 1.812), fuelChange(1.8, 1.81), fuelChange(1.8, 1.8)]).toEqual(["desce 2,2 cêntimos", "sobe 1 cêntimo", "fica igual"]);
  });
  it("o preço vale até ao fim do mês nos Açores, não em Lisboa", () => {
    expect(fuelIsCurrent("2026-12-01", Date.parse("2026-12-26T12:00:00Z"))).toBe(true);
    expect(fuelIsCurrent("2026-12-01", Date.parse("2027-01-01T00:30:00Z"))).toBe(true); // 23:30 de 31 de dezembro nos Açores
    expect(fuelIsCurrent("2026-12-01", Date.parse("2027-01-01T01:30:00Z"))).toBe(false);
    expect(fuelIsCurrent("2026-12-01", Date.parse("2026-11-30T23:00:00Z"))).toBe(false);
    expect(fuelIsCurrent("2025-12-01", Date.parse("2026-12-05T12:00:00Z"))).toBe(false);
  });
  it("escreve como se lê em Portugal", () => {
    expect(monthName("2026-12-01")).toBe("dezembro de 2026");
    expect(euros(1.834)).toBe("1,834 €");
    expect(euros(2)).toBe("2,000 €");
    expect(phone("296203000")).toBe("296 203 000");
  });
});

describe("sismos sentidos", () => {
  it("diz a força por palavras e conta pelo grau mais alto", () => {
    expect(strength("III/IV")).toEqual({ grade: 4, word: "Fraco a moderado" });
    expect(strength("V")).toEqual({ grade: 5, word: "Forte" });
    expect(strength("XI")).toEqual({ grade: 11, word: "Grau XI" });
    for (const v of [null, "", "forte", "IIII"]) expect(strength(v)).toBeNull();
  });
  it("escreve os rumos por extenso e não mexe nos nomes", () => {
    expect(spelledOut("a cerca de 4 km a ENE de Doze Ribeiras, ilha Terceira")).toBe("a cerca de 4 km a lés-nordeste de Doze Ribeiras, ilha Terceira");
    expect(spelledOut("a cerca de 13 km a S de S. Bento")).toBe("a cerca de 13 km a sul de S. Bento");
    expect(spelledOut("a cerca de 41 km a oeste de Ginetes")).toBe("a cerca de 41 km a oeste de Ginetes");
  });
});
