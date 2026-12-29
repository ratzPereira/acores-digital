import { expect, it } from "vitest";
import { inspect } from "./farmacias.ts";
import { parseCalendar } from "./ceu.ts";
import { periodo, praias } from "./praias.ts";
import { contactos, policeNumbers } from "./contactos.ts";
import { Parar, verificar } from "./fontes.ts";

const beach = ["Açores","Corvo","Corvo","PTAE8N","Corvo/Areia","-","20 de junho a 30 de setembro"];
it("exige códigos distintos e datas válidas no ano da portaria",()=>{
  expect(praias([beach],2026)[0]?.codigo).toBe("PTAE8N");
  expect(()=>praias([beach,beach],2026)).toThrow();
  expect(periodo("31 de junho a 30 de setembro",2026)).toBe(false);
  expect(periodo("30 de setembro a 20 de junho",2026)).toBe(false);
});
it("uma ficha aberta não é uma escala e a disponibilidade não é permanente",()=>{
  const header = '<div class="farmacia normal"><h3>Outra</h3><a href="tel:292222222"></a>';
  const card = '<div class="farmacia normal escalada"><h3>Teste</h3><a href="tel:292111111"></a><div class="escalaOficial D">De Serviço: Disponibilidade</div>';
  const label = "Informação válida das 9h do dia 31 às 9h do dia 1";
  expect(inspect(header+card+label)).toMatchObject({status:"por confirmar",rows:[{nome:"Teste",regime:"Disponibilidade"}]});
  expect(()=>inspect(header+label)).toThrow();
  expect(()=>inspect(card+card+label)).toThrow();
  expect(()=>inspect(card+label.replace("31","21"))).toThrow();
  expect(inspect("Não existem farmácias de serviço a apresentar.").status).toBe("sem dados");
});
it("não confunde a esquadra com a do aeroporto nem telefone com fax",()=>{
  const tr = (name:string,n:string)=>"<tr><td>"+name+"</td><td></td><td></td><td></td><td>"+n+"</td><td>fax</td></tr>";
  expect(policeNumbers(tr("Aeroporto","000")+tr("Horta","292 100 000"),"Horta")).toEqual(["292100000"]);
  expect(()=>policeNumbers(tr("Aeroporto","000"),"Horta")).toThrow();
});
it("rejeita desafios e calendários de outros anos",()=>{
  expect(()=>verificar("<title>Just a moment...</title>")).toThrow();
  expect(()=>parseCalendar("2027 Meteor Shower Calendar",2028)).toThrow();
  const head="2027 Meteor Shower Calendar maximum dates accurate only for 2027 Table 5. Working List of Visual Meteor Showers. ";
  const data = ["QUA","LYR","ETA","PER","ORI","LEO","GEM"].map(c=>" (001 "+c+") Apr 02–Apr 25 Apr 22 32◦ 220◦ +15◦ 49 2.1 15+ ").join("");
  expect(parseCalendar(head+data+"Table 6 (next page)"+data,2027)).toHaveLength(7);
  expect(()=>parseCalendar(head+data+data,2027)).toThrow();
});

it("guarda a comparação regional se a PSP demorar, mas interrompe em caso de recusa",async()=>{
  const page = "pinos_json = JSON.parse('" + JSON.stringify(Array.from({length:100},(_,i)=>
    ({conteudo:"Telefone</small></td><td>"+(292100000+i)+"</td>"}))) + "');";
  let requests = 0;
  const review = await contactos(async url=>{
    if (url.includes("prociv")) return page;
    requests++;
    throw new DOMException("tempo esgotado","TimeoutError");
  });
  expect(requests).toBe(1);
  expect(review.pending).toEqual(["PSP, Horta","PSP, Angra do Heroísmo"]);
  expect(review.matched).toBeGreaterThan(0);
  await expect(contactos(async url=>{
    if (url.includes("prociv")) return page;
    throw new Parar("403");
  })).rejects.toThrow(Parar);
});
