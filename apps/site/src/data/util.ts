import { Contact, FuelPrice } from "@acores/core";
import { ISLAND_IDS, type IslandId } from "@acores/core/islands";
import { fuelIsCurrent } from "@acores/core/useful";
import rawFuel from "../../../../content/combustiveis.json";
import rawPhones from "../../../../content/telefones.json";

/* Só para a construção do site: valida o que é mantido à mão. Um erro aqui trava a publicação. */
export const FUEL = FuelPrice.array().min(1).parse(rawFuel);
export const FUEL_FROM = FUEL[0]!.validFrom;
if (FUEL.some((f) => f.validFrom !== FUEL_FROM)) throw new Error("content/combustiveis.json: há preços de meses diferentes");
if (!fuelIsCurrent(FUEL_FROM, Date.now())) console.warn(`AVISO: content/combustiveis.json tem preços de ${FUEL_FROM}. Falta pôr os deste mês.`);

export const PHONES = Object.fromEntries(ISLAND_IDS.map((id) => [id, Contact.array().parse(rawPhones[id])])) as Record<IslandId, Contact[]>;

export const KINDS = [
  { tipo: "saude", titulo: "Hospital e centros de saúde", falta: "Ainda não confirmámos nenhum número. Liga para a Linha de Saúde Açores." },
  { tipo: "bombeiros", titulo: "Bombeiros", falta: "As fontes dão números diferentes. Enquanto não confirmamos, liga 112." },
  { tipo: "policia", titulo: "Polícia", falta: "Ainda não confirmámos nenhum número. Numa emergência, liga 112." },
  { tipo: "farmacia", titulo: "Farmácias", falta: "Ainda não confirmámos nenhum número nesta ilha. A Linha de Saúde Açores diz-te qual está de serviço." },
] as const;

/** Linhas que servem as nove ilhas. As provas estão em docs/confirmacoes.md. */
export const LINES = [
  { tel: "808246024", ver: "808 24 60 24", nome: "Linha de Saúde Açores", para: "Estás doente e não sabes o que fazer? Dizem-te onde ir e que farmácias estão de serviço. Atende a qualquer hora." },
  { tel: "800250250", ver: "800 250 250", nome: "Intoxicações", para: "Alguém engoliu, respirou ou tocou num produto perigoso." },
  { tel: "800202525", ver: "800 20 25 25", nome: "Falta de luz (EDA)", para: "Avarias na eletricidade, a qualquer hora. A chamada é gratuita." },
  { tel: "800292800", ver: "800 292 800", nome: "SOS Ambiente", para: "Um animal selvagem ferido, lixo despejado ou poluição. A qualquer hora." },
  { tel: "295401400", ver: "295 401 400", nome: "Proteção Civil dos Açores", para: "Para informações, das 08:30 às 12:30 e das 13:30 às 16:30. Se há perigo, liga 112." },
] as const;
