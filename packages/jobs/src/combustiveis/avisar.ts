// Manter o lembrete existente para exceções, fora do processo de consulta.
import { readFileSync } from "node:fs";
import { FuelPrice } from "@acores/core";
import { azoresDay } from "@acores/core/calendar";
import { monthName } from "@acores/core/useful";
import { githubTracker } from "../lib/issues.ts";
import { missing } from "./precos.ts";

const repo = process.env.GITHUB_REPOSITORY!, token = process.env.GITHUB_TOKEN!;
const tracker = githubTracker(repo, token, "combustiveis");
const rows = FuelPrice.array().parse(JSON.parse(readFileSync(new URL("../../../../content/combustiveis.json", import.meta.url), "utf8")));
const month = azoresDay(Date.now()).slice(0, 7) + "-01";
const open = await tracker.open(), left = missing(rows, month);
const title = "Combustíveis: faltam os preços de " + monthName(month);
for (const issue of open) {
  const updated = rows.some(f => issue.title === "Combustíveis: faltam os preços de " + monthName(f.validFrom) && !missing(rows, f.validFrom).length);
  if (updated) await tracker.close(issue.number, "Preços confirmados.");
}
if (left.length && !open.some(i => i.title === title)) {
  await tracker.create(title, [
    "O mês começou e falta confirmar " + left.join(", ") + ".",
    "Mantêm-se os dados anteriores assinalados como antigos.",
    "[Consultar a recolha e o formulário de contingência](https://github.com/" + repo + "/actions/workflows/combustiveis.yml).",
  ].join("\n\n"));
}
