import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { inspect } from "./farmacias.ts";

if (process.env.CI) throw new Error("O piloto só lê amostras locais");
const dir = process.argv[2] ?? "research_notes/automatizacao";
const files = readdirSync(dir).filter(n=>/^farm-[a-z_()]+\.html$/.test(n));
if (files.length !== 19) throw new Error("Faltam amostras dos 19 concelhos");
for (const name of files.sort()) {
  const result = inspect(readFileSync(join(dir,name),"utf8"));
  console.log(name, result.status, result.rows.map(row=>row.regime).join(", "));
}
