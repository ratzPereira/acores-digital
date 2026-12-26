// Mantém content/combustiveis.json. Corre em .github/workflows/combustiveis.yml:
// com o formulário preenchido (MES), guarda esses preços; sem ele, tenta a recolha automática e lembra o que falta.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { FuelPrice } from "@acores/core";
import { monthName } from "@acores/core/useful";
import { getText } from "../lib/http.ts";
import { githubTracker } from "../lib/issues.ts";
import { fromForm, fromPage, merge, missing, wanted, write } from "./precos.ts";

const file = new URL("../../../../content/combustiveis.json", import.meta.url), now = Date.now(), { env } = process;
const old = FuelPrice.array().parse(JSON.parse(readFileSync(file, "utf8")));
let rows = old;

if (env.MES) rows = merge(old, fromForm(env), now);
// Só com autorização do combustivel.com.pt: as condições deles pedem um contacto antes (docs/pedidos.md).
else if (env.COMBUSTIVEIS_AUTO === "true" && missing(old, wanted(now)).some((p) => ["Gasolina 95", "Gasóleo"].includes(p))) {
  try {
    const fresh = fromPage(await getText("https://combustivel.com.pt/md/precos-combustiveis-acores/"));
    if (fresh.every((f) => f.validFrom === wanted(now))) rows = merge(old, fresh, now);
    else console.log(`ainda só há preços de ${fresh[0]!.validFrom}`);
  } catch (e) {
    console.error(`a recolha falhou, ficam os preços que já tínhamos: ${e instanceof Error ? e.message : e}`);
  }
}

if (write(rows) !== write(old)) {
  writeFileSync(file, write(rows));
  console.log("preços atualizados");
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, "mudou=sim\n");
} else console.log("nada mudou");

const month = wanted(now), left = missing(rows, month);
console.log(left.length ? `faltam em ${monthName(month)}: ${left.join(", ")}` : `${monthName(month)}: completo`);
if (env.CI && env.GITHUB_REPOSITORY && env.GITHUB_TOKEN) {
  const tracker = githubTracker(env.GITHUB_REPOSITORY, env.GITHUB_TOKEN, "combustiveis"), open = await tracker.open(), title = `Combustíveis: faltam os preços de ${monthName(month)}`;
  const page = `https://github.com/${env.GITHUB_REPOSITORY}/actions/workflows/combustiveis.yml`;
  for (const i of open) if (i.title !== title || !left.length) await tracker.close(i.number, "Resolvido.");
  if (left.length && !open.some((i) => i.title === title)) await tracker.create(title, [
    `**Faltam:** ${left.join(", ")}.`, "",
    "1. Abre o [Jornal Oficial](https://jo.azores.gov.pt/), I Série, dos últimos dias do mês. Procura \"preços máximos de venda ao público\". São dois despachos: um para a agricultura e pesca, outro para a gasolina, o gasóleo e o gás.",
    `2. Abre [este formulário](${page}), carrega em **Run workflow**, escreve os preços e confirma.`, "",
    "O programa verifica os números e publica-os. Esta issue fecha-se sozinha quando não faltar nenhum.",
  ].join("\n"));
}
