import { expect, it } from "vitest";
import { FILES, JOBS, ago, freshness } from "./index.ts";

const now = Date.parse("2026-12-25T12:00:00Z");
it("distingue atual, antigo e sem dados", () => {
  expect(freshness("2026-12-25T11:00:00Z", 120, now)).toBe("atual");
  expect(freshness("2026-12-25T09:59:00Z", 120, now)).toBe("antigo");
  for (const v of [null, undefined, "", "lixo"]) expect(freshness(v, 120, now)).toBe("sem-dados");
});
it("escreve a idade em português", () => {
  expect(["11:59:40", "11:48:00", "09:30:00"].map((t) => ago(`2026-12-25T${t}Z`, now))).toEqual(["agora mesmo", "há 12 min", "há 2 h"]);
  expect(ago("2026-12-22T12:00:00Z", now)).toBe("há 3 dias");
});
it("cada job publica num ficheiro com schema", () => {
  for (const j of Object.values(JOBS)) expect(FILES).toHaveProperty([j.file]);
});
