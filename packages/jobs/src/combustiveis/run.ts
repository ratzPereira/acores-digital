import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { FuelPrice } from "@acores/core";
import { azoresDay } from "@acores/core/calendar";
import { combine, target } from "./diario.ts";
import { collect, Refusal } from "./pesquisa.ts";
import { fromForm, merge, missing, PRODUCTS, write } from "./precos.ts";

const file = new URL("../../../../content/combustiveis.json", import.meta.url);
const now = Date.now(), today = azoresDay(now), { env } = process;
const old = FuelPrice.array().min(1).parse(JSON.parse(readFileSync(file, "utf8")));
const month = target(old, now);
const output = (key: string) => {
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, key + "=sim\n");
};
let rows = old;

if (env.MES) {
  rows = merge(old, fromForm(env), now);
} else if (env.LIGACAO || PRODUCTS.some(({ campo }) => env[campo])) {
  throw new Error("Indica o mês para usar o formulário.");
} else if (missing(old, month).length) {
  console.log("À procura dos despachos com entrada em vigor em", month);
  try {
    const fresh = await collect(month, today);
    if (fresh) rows = combine(old, fresh, now);
    else if (month <= today) throw new Error("O mês já começou e ainda não há dois despachos confirmados. Mantidos os preços anteriores.");
    else console.log("Ainda não há dois despachos para esse mês. Mantidos os preços em vigor.");
  } catch (e) {
    if (e instanceof Refusal) output("parar");
    throw e;
  }
} else console.log("Todos os preços já estão confirmados para", month);

if (write(rows) !== write(old)) {
  const checked = FuelPrice.array().min(6).parse(rows);
  console.table(checked.map(({ product, validFrom, priceEur, unit }) => ({ product, validFrom, priceEur, unit })));
  if (env.SO_VERIFICAR !== "true") {
    writeFileSync(file, write(checked));
    output("mudou");
  }
} else console.log("Nada mudou.");
