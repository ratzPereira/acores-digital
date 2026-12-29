import { Contact, ISLAND_IDS } from "@acores/core";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { html, Parar } from "./fontes.ts";

const directory = "https://www.prociv.azores.gov.pt/proximidades/";
const police = "https://www.psp.pt/Pages/onde-estamos.aspx?d=Ilha+";
const units = [
  ["do+Faial", "Esqª da Horta", "PSP, Horta"],
  ["Terceira", "Esqª de Angra do Heroísmo", "PSP, Angra do Heroísmo"],
] as const;
const exceptions = new Set(["Centro de Saúde da Madalena", "Hospital de Santo Espírito, Angra do Heroísmo"]);

export function phones(page: string) {
  const match = page.match(/pinos_json\s*=\s*JSON\.parse\('(.*?)'\);/s);
  if (!match) throw new Error("Diretório regional não identificado");
  const entries = z.array(z.object({ conteudo: z.string() })).min(1).parse(JSON.parse(match[1]!));
  const result = entries.map(({conteudo}) => conteudo.match(/Telefone<\/small><\/td><td>(.*?)<\/td/s)?.[1]
    ?.replace(/<[^>]*>/g, "").replace(/\D/g, "").slice(0,9)).filter(p=>p && /^29[256]\d{6}$/.test(p));
  if (result.length < 90) throw new Error("Diretório possivelmente incompleto");
  return new Set(result);
}
export function policeNumbers(page: string, unit: string) {
  const rows = [...page.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gis)].map(row =>
    [...row[1]!.matchAll(/<td\b[^>]*>(.*?)<\/td>/gis)].map(cell => cell[1]!.replace(/<[^>]*>/g,"").trim())
  ).filter(cells=>cells[0]===unit);
  if (rows.length!==1 || !rows[0]![4]) throw new Error("Não identificámos a unidade " + unit);
  return rows[0]![4].split("/").map(n => n.replace(/\s+/g,""));
}

export async function contactos(get = html) {
  const current = z.record(z.enum(ISLAND_IDS), Contact.array()).parse(JSON.parse(
    readFileSync(new URL("../../../../content/telefones.json",import.meta.url),"utf8")));
  const all = Object.values(current).flat();
  const known = phones(await get(directory));
  const check = all.filter(t=>!known.has(t.telefone) && !exceptions.has(t.nome)).map(c=>c.nome);
  const pending: string[] = [];
  for (const [region,unit,name] of units) {
    try {
      const list = policeNumbers(await get(police + region),unit);
      if (!list.includes(all.find(t=>t.nome===name)?.telefone ?? "")) check.push(name);
    } catch (e) {
      if (e instanceof Parar) throw e;
      if (!(e instanceof Error && (e.name==="TimeoutError" ||
          (e.cause instanceof Error && "code" in e.cause && e.cause.code==="UND_ERR_CONNECT_TIMEOUT")))) throw e;
      // Não fazer outro pedido ao mesmo servidor se a primeira ligação expirou.
      pending.push(...units.slice(units.findIndex(u=>u[0]===region)).map(u=>u[2]));
      break;
    }
  }
  return { total: all.length, matched: all.filter(t=>known.has(t.telefone)).length, pending, check: [...new Set(check)] };
}
