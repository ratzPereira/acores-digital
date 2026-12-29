import { describe, expect, it } from "vitest";
import { candidates, combine, extract, target } from "./diario.ts";
import { write } from "./precos.ts";

// Excerto mínimo reconstituído para testar o formato dos despachos, com preços de teste.
const act = (id: number, content: string) => ({
  path: "/dr/detalhe/despacho-normativo/" + id + "-2026-1234567",
  text: `Publicação:JORNAL OFICIAL DOS AÇORES - 1.ª SÉRIE, Nº 160, de 2026-12-30
  SUMÁRIO Resumo TEXTO Despacho Normativo n.º ${id}/2026
  ${content}
  Os preços entram em vigor na Região Autónoma dos Açores a partir das zero horas do dia 1 de janeiro de 2027.`,
});
const road = act(40, `
  Gasolina sem chumbo I.O. 95 octanas, código 123 – € 1,811 por litro;
  Gasóleo, classificado pelo código NC 123 a 456 - € 1,955 por litro;
  Butano em garrafas de 26 litros ou mais - € 2,222 por quilograma;
  Butano em garrafas de 24 litros, construídas em materiais leves (8 kg) - € 2,422 por quilograma;
  Butano a granel - € 1,111 por quilograma.`);
const marked = act(39, ["na agricultura", "na pesca artesanal", "pela frota de pesca costeira de convés fechado e do largo"]
  .map((label, i) => `Gasóleo colorido e marcado consumido ${label} é fixado em € ${i ? "1,410" : "1,600"} por litro.`).join("\n"));
const day = "2026-12-30", month = "2027-01-01", now = Date.parse(day + "T12:00Z");
const rows = extract(road, marked, month, day)!;
const old = rows.map(r => ({ ...r, validFrom: "2026-12-01" }));

describe("Jornal Oficial dos Açores no Diário da República", () => {
  it("só usa os dois sumários certos, por ordem de publicação", () => {
    const list = [
      { path: road.path, text: "combustíveis líquidos e dos gases de petróleo liquefeitos" },
      { path: marked.path, text: "gasóleo colorido e marcado na agricultura e na pesca" },
    ].map(a => ({ ...a, text: a.text + " Ato do Jornal Oficial dos Açores" }));
    expect(candidates([{ path: marked.path, text: "fuelóleo Ato do Jornal Oficial dos Açores" }, ...list])).toEqual({road: road.path, marked: marked.path});
    expect(() => candidates(list.slice(1))).toThrow();
    expect(() => candidates(list.map(a => ({ ...a, path: "https://example.com" })))).toThrow();
  });
  it("distingue as garrafas, as unidades, a proveniência e a data de aplicação", () => {
    expect(rows.map(r => r.priceEur)).toEqual([1.811, 1.955, 1.6, 1.41, 2.222, 2.422]);
    expect(rows.every(r => r.validFrom === month)).toBe(true);
    expect(rows[2]?.actUrl).toContain(marked.path);
    expect(rows[5]?.actUrl).toContain(road.path);
    expect(extract(road, marked, "2026-12-01", day)).toBeNull();
    expect(extract(road, { ...marked, text: marked.text.replace("janeiro de 2027", "dezembro de 2026") }, month, day)).toBeNull();
  });
  it.each([["1,811","1,81"],["por litro","por quilo"],["160,", "161,"],["1 de janeiro","2 de janeiro"],
    ["AÇORES","MADEIRA"], ["24 litros","25 litros"],["40/2026","37/2026"],["1,811","9,811"]])("rejeita %s alterado", (a,b) => {
    expect(() => extract({...road, text: road.text.replace(a,b)}, marked, month, day)).toThrow();
  });
  it("recusa preços de pesca divergentes e publicações futuras", () => {
    expect(() => extract(road, {...marked, text: marked.text.replace("1,410","1,412")}, month, day)).toThrow(/pesca/);
    expect(() => extract(road, marked, month, "2026-12-29")).toThrow(/futura/);
  });
  it("não troca o preço em vigor antes da meia-noite nem mistura meses", () => {
    expect(target([], now)).toBe("2026-12-01");
    expect(target(old, now)).toBe(month);
    const both = combine(old, rows, now);
    expect(both).toHaveLength(12);
    expect(write(combine(both, rows, now))).toBe(write(both));
    expect(() => combine(old, rows.slice(1), now)).toThrow();
    expect(() => combine(old, rows.map(f => ({...f,priceEur: 3.8})), now)).toThrow();
    expect(() => combine(both, rows.map(f => ({...f,priceEur: f.priceEur + .01})), now)).toThrow(/diverge/);
  });
});
