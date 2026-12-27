import { readFileSync } from "node:fs";
import { Bullfight } from "@acores/core";
import { expect, it } from "vitest";
import { parseEvent, parseMonth } from "./parse.ts";

const read = (f: string) => readFileSync(new URL(`fixtures/${f}`, import.meta.url), "utf8");
it("lê o calendário real de julho de 2026", () => {
  const days = parseMonth(read("julho.html"), 2026, 7);
  expect(days.find((d) => d.id === "786")).toEqual({ id: "786", date: "2026-07-05", kind: "Tourada tradicional" });
  expect(days.length).toBeGreaterThanOrEqual(20);
  expect(new Set(days.map((d) => d.id)).size).toBe(days.length);
});
it("recusa outro mês e uma página estranha", () => {
  expect(() => parseMonth(read("julho.html"), 2026, 8)).toThrow(/8\/2026/);
  expect(() => parseMonth("<html></html>", 2026, 7)).toThrow();
});
it("lê a freguesia, a rua e a hora", () => {
  const e = Bullfight.parse(parseEvent(read("786.html"), { id: "786", date: "2026-07-05", kind: "Tourada tradicional" }));
  expect(e).toMatchObject({ parish: "Fontinhas", place: "Largo de São João, Fontinha", time: "18:30" });
});
it("o que não reconhece fica por dizer, nunca inventado", () => {
  const e = parseEvent('<span class="textos"><div>Lajes</div><div>Hora a definir</div></span><img src="x">', { id: "1", date: "2027-05-01", kind: "Tourada" });
  expect(e.time).toBeNull();
});
