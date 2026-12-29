import { ISLAND_IDS } from "@acores/core/islands";
import { describe, expect, it } from "vitest";
import { FUEL, LINES, PHONES } from "./util.ts";

describe("o que é mantido à mão", () => {
  it("inclui as duas esquadras confirmadas nos diretórios da PSP e da Proteção Civil", () => {
    expect(PHONES.faial).toContainEqual({ tipo: "policia", nome: "PSP, Horta", telefone: "292100000" });
    expect(PHONES.terceira).toContainEqual({ tipo: "policia", nome: "PSP, Angra do Heroísmo", telefone: "295105500" });
  });
  it("cada ilha só tem números dela, sem repetidos", () => {
    const area = (id: string) => (["corvo", "flores", "faial", "pico"].includes(id) ? "292" : ["sao-miguel", "santa-maria"].includes(id) ? "296" : "295");
    for (const id of ISLAND_IDS) {
      const all = PHONES[id].map((c) => c.telefone);
      expect(all.every((t) => t.startsWith(area(id))), id).toBe(true);
      expect(new Set(all).size, id).toBe(all.length);
      expect(PHONES[id].some((c) => c.tipo === "saude"), id).toBe(true);
    }
    expect(Object.values(PHONES).flatMap((v) => v.filter((c) => c.nome.startsWith("Hospital")))).toHaveLength(3);
  });
  it("o número mostrado é o número marcado", () => {
    for (const l of LINES) expect(l.ver.replaceAll(" ", "")).toBe(l.tel);
  });
  it("os preços são plausíveis e apontam para o Jornal Oficial", () => {
    for (const f of FUEL) {
      expect(f.priceEur, f.product).toBeGreaterThan(0.8);
      expect(f.priceEur, f.product).toBeLessThan(4);
      expect(f.actUrl).toMatch(/^https:\/\/(?:jo\.azores\.gov\.pt\/\S+|diariodarepublica\.pt\/dr\/detalhe\/despacho-normativo\/\d+-20\d\d-\d+)$/);
    }
  });
});
