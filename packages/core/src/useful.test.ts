import { describe, expect, it } from "vitest";
import { euros, fuelIsCurrent, monthName, phone } from "./useful.ts";

describe("combustíveis e telefones", () => {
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
