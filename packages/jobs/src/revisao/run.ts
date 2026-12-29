import { writeFileSync, readFileSync } from "node:fs";
import { z } from "zod";
import { ISLANDS } from "@acores/core";
import { azoresDay } from "@acores/core/calendar";
import { SHOWERS } from "@acores/core/sky";
import { githubTracker } from "../lib/issues.ts";
import { contactos } from "./contactos.ts";
import { calendar } from "./ceu.ts";
import { consultarPraias } from "./praias.ts";
import { Parar } from "./fontes.ts";

const source = z.enum(["praias","ceu","contactos"]).parse(process.argv[2]);
const today = azoresDay(Date.now());
const year = Number(today.slice(0,4)), month = Number(today.slice(5,7));
const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id } = process.env;
const tracker = token && repo && id ? githubTracker(repo, token, "revisao") : null;
const report = "Rever dados: " + source;
const failure = "Verificação falhou: " + source;
const stopped = "Consulta suspensa: " + source;
const open = await tracker?.open() ?? [];
const link = "https://github.com/" + repo + "/actions/runs/" + id;

async function issue(title: string, message: string) {
  console.log(title, message);
  if (tracker && !open.some(x=>x.title===title))
    await tracker.create(title, message + "\n\n[Ver execução e relatório](" + link + "). Os dados publicados não foram alterados.");
}
async function resolve(title: string) {
  for (const x of open.filter(x=>x.title===title)) await tracker?.close(x.number,"A verificação voltou a passar em " + today + ".");
}

const read = (name: string) => JSON.parse(readFileSync(new URL("../../../../apps/site/src/data/"+name+".json",import.meta.url),"utf8"));
const save = (data: unknown) => writeFileSync("revisao-"+source+".json", JSON.stringify(data,null,2)+"\n");
const norm = (value:string) => value.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"");
let partial = false;
async function run(): Promise<string | null> {
  if (source==="contactos") {
    const result = await contactos();
    save(result);
    console.log(result.total, "contactos,",result.matched,"números presentes na lista regional");
    if (result.pending.length) {
      partial = true;
      console.warn("::warning::Comparação regional concluída. A ligação à PSP expirou. Verificar",result.pending.join(", "));
      await issue(failure,"Comparação regional concluída. Falta a segunda confirmação da PSP por tempo limite de ligação.");
    }
    return result.check.length ? result.check.length+" contactos a rever no relatório." : null;
  }
  if (source==="ceu") {
    const result = await calendar(month>=11 ? year+1 : year);
    save(result);
    console.log(result.data.length, "máximos validados para",result.year);
    return result.data.some(r=>!SHOWERS.some(s=>s.peak===r.peak && s.perHour===r.perHour))
      ? "Confirmar os sete máximos da IMO e as datas nos Açores para "+result.year+"." : null;
  }
  const season = z.object({year:z.int(),url:z.url()}).parse(read("epoca"));
  const result = await consultarPraias(year);
  if (!result) {
    if (month>=5 || season.year>=year) throw new Error("Falta a portaria nacional do ano");
    console.log("À espera da publicação da época de",year);
    return "pendente";
  }
  const data = z.record(z.string(), z.array(z.object({nome:z.string(),codigo:z.string(),epoca:z.string(),concelho:z.string()}))).parse(read("praias"));
  const local = ISLANDS.flatMap(i=>data[i.id]!.map(b=>({...b,ilha:i.name})));
  const removed = local.filter(b=>!result.data.some(r=>r.codigo===b.codigo)).map(b=>b.codigo);
  const added:string[] = [], changed:string[] = [], dates:string[] = [];
  for (const row of result.data) {
    const old = local.find(b=>b.codigo===row.codigo);
    if (!old) added.push(row.codigo);
    else {
      // Divergências já revistas entre as portarias regional e nacional de 2026.
      const short = year===2026 && row.ilha==="Pico" && row.concelho==="Madalena" && old.concelho==="Madalena do Pico";
      const spelling = year===2026 && (
        row.codigo==="PTAP7J" && row.nome==="Santa Cruz Flores" && old.nome==="Santa Cruz das Flores" ||
        row.codigo==="PTAN2P" && row.nome==="Piscinais Naturais da Lagoa" && old.nome==="Piscinas Naturais da Lagoa");
      if (norm(old.ilha)!==norm(row.ilha) || (!spelling && norm(old.nome)!==norm(row.nome))
          || (!short && norm(old.concelho)!==norm(row.concelho))) changed.push(row.codigo);
      if (old.epoca!==row.epoca) dates.push(row.codigo);
    }
  }
  save({...result,removed,added,changed,dates});
  const summary = result.data.length+" águas balneares, "+added.length+" novas, "+removed.length+" retiradas, "+changed.length+" nomes ou localidades diferentes e "+dates.length+" épocas alteradas.";
  console.log(summary);
  return removed.length+added.length+changed.length+dates.length || season.year!==year || season.url!==result.url ? summary : null;
}

if (open.some(x=>x.title===stopped)) {
  console.warn("Sem pedidos enquanto estiver suspenso:",source);
} else {
  try {
    const change = await run();
    if (change && change!=="pendente") await issue(report,change);
    if (!partial && !change) await resolve(report);
    if (!partial) await resolve(failure);
  } catch(e) {
    if (e instanceof Parar) await issue(stopped,"Recusa de acesso. Rever a origem e os termos antes de fechar este aviso.");
    else await issue(failure,"A consulta ou a validação não foi concluída. Verificar a estrutura da fonte.");
    throw e;
  }
}
