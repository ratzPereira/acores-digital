import { TOWNS, type TownName } from "@acores/core/calendar";
import { Contact, FuelPrice } from "@acores/core";
import { ISLAND_IDS, type IslandId } from "@acores/core/islands";
import { fuelAt, fuelIsCurrent } from "@acores/core/useful";
import rawFuel from "../../../../content/combustiveis.json";
import rawPhones from "../../../../content/telefones.json";

/* Só para a construção do site: valida o que é mantido à mão. Um erro aqui trava a publicação. */
export const FUEL = FuelPrice.array().min(1).parse(rawFuel);
const valid = fuelAt(FUEL, Date.now()).map((f) => f.now);
if (valid.length !== 6) throw new Error(`content/combustiveis.json: há ${valid.length} preços em vigor, deviam ser 6`);
if (valid[0]!.validFrom !== valid[1]!.validFrom) throw new Error("content/combustiveis.json: a gasolina e o gasóleo são de meses diferentes");
for (const f of valid) if (!fuelIsCurrent(f.validFrom, Date.now())) console.warn(`AVISO: ${f.product} tem o preço de ${f.validFrom}. Falta pôr o deste mês.`);

export const PHONES = Object.fromEntries(ISLAND_IDS.map((id) => [id, Contact.array().parse(rawPhones[id])])) as Record<IslandId, Contact[]>;

export const KINDS = [
  { tipo: "saude", titulo: ["Hospital e centros de saúde", "Hospital and health centres"], falta: ["Ainda não confirmámos nenhum número. Liga para a Linha de Saúde Açores.", "We have not confirmed any number yet. Call the Azores Health Line."] },
  { tipo: "bombeiros", titulo: ["Bombeiros", "Fire and ambulance"], falta: ["As fontes dão números diferentes. Enquanto não confirmamos, liga 112.", "Our sources give different numbers. Until we confirm them, call 112."] },
  { tipo: "policia", titulo: ["Polícia", "Police"], falta: ["Ainda não confirmámos nenhum número. Numa emergência, liga 112.", "We have not confirmed any number yet. In an emergency, call 112."] },
  { tipo: "farmacia", titulo: ["Farmácias", "Pharmacies"], falta: ["Ainda não confirmámos nenhum número nesta ilha. A Linha de Saúde Açores diz-te qual está de serviço.", "We have not confirmed any number on this island yet. The Azores Health Line can tell you which one is open."] },
] as const;

/** Linhas que servem as nove ilhas. As provas estão em docs/confirmacoes.md. */
export const LINES = [
  { tel: "808246024", ver: "808 24 60 24", nome: ["Linha de Saúde Açores", "Azores Health Line"], para: ["Estás doente e não sabes o que fazer? Dizem-te onde ir e que farmácias estão de serviço. Atende a qualquer hora.", "Feeling ill and not sure what to do? They tell you where to go and which pharmacies are open. Answers at any time."] },
  { tel: "800250250", ver: "800 250 250", nome: ["Intoxicações", "Poisoning"], para: ["Alguém engoliu, respirou ou tocou num produto perigoso.", "Someone swallowed, breathed in or touched something dangerous."] },
  { tel: "800202525", ver: "800 20 25 25", nome: ["Falta de luz (EDA)", "Power cuts (EDA)"], para: ["Avarias na eletricidade, a qualquer hora. A chamada é gratuita.", "Electricity faults, at any time. The call is free."] },
  { tel: "800292800", ver: "800 292 800", nome: ["SOS Ambiente", "SOS Environment"], para: ["Um animal selvagem ferido, lixo despejado ou poluição. A qualquer hora.", "An injured wild animal, dumped rubbish or pollution. At any time."] },
  { tel: "295401400", ver: "295 401 400", nome: ["Proteção Civil dos Açores", "Azores Civil Protection"], para: ["Para informações, das 08:30 às 12:30 e das 13:30 às 16:30. Se há perigo, liga 112.", "For information, 08:30 to 12:30 and 13:30 to 16:30. If there is danger, call 112."] },
] as const;

/** A página de cada concelho em farmaciasdeservico.net. Só a ligação: o conteúdo é deles (docs/confirmacoes.md, 2026-12-27). */
const DUTY: Record<TownName, string> = {
  "Vila do Porto": "vila_do_porto", "Ponta Delgada": "ponta_delgada", Lagoa: "lagoa_(raa)", "Ribeira Grande": "ribeira_grande", "Vila Franca do Campo": "vila_franca_do_campo", "Povoação": "povoacao", Nordeste: "nordeste",
  "Angra do Heroísmo": "angra_do_heroismo", "Praia da Vitória": "vila_da_praia_da_vitoria", "Santa Cruz da Graciosa": "santa_cruz_da_graciosa", Velas: "velas", Calheta: "calheta_(raa)", Madalena: "madalena",
  "São Roque do Pico": "sao_roque_do_pico", "Lajes do Pico": "lajes_do_pico", Horta: "horta", "Santa Cruz das Flores": "santa_cruz_das_flores", "Lajes das Flores": "lages_das_flores", Corvo: "corvo",
};
export const onDuty = (island: IslandId) => TOWNS.filter((t) => t.ilha === island).map((t) => ({ nome: t.nome, url: `https://www.farmaciasdeservico.net/localidade/acores/${DUTY[t.nome]}` }));
