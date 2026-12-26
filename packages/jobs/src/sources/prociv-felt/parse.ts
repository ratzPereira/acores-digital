import { AZORES_TZ, type Felt, type IslandId } from "@acores/core";
import { z } from "zod";

const Raw = z.array(z.object({
  idalerta: z.string().regex(/^\d+$/), codigo_tipo: z.string(), aviso: z.string().nullable(), data: z.string(), hora: z.tuple([z.string(), z.string(), z.string()]),
})).min(1);

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", ordm: "º", ordf: "ª", apos: "'", ndash: "–", rsquo: "’" };
const ACCENTS: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", cedil: "\u0327", uml: "\u0308" };
/** Tira o HTML, os espaços invisíveis e troca as entidades por letras. */
function plain(html: string): string {
  return html.replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z])(acute|grave|circ|tilde|cedil|uml);/g, (_, l, a) => (l + ACCENTS[a]).normalize("NFC"))
    .replace(/&(\w+);/g, (whole, n) => ENTITIES[n] ?? whole)
    .replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim();
}

const local = new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
/** Hora dos Açores para UTC: experimenta os dois desvios que o arquipélago usa. */
function toUtc(y: number, m: number, d: number, h: number, min: number): string {
  const p = (n: number) => String(n).padStart(2, "0"), wall = `${y}-${p(m)}-${p(d)} ${p(h)}:${p(min)}`;
  for (const offset of [0, 1]) {
    const t = Date.UTC(y, m - 1, d, h + offset, min);
    if (local.format(t) === wall) return new Date(t).toISOString();
  }
  throw new Error(`hora impossível nos Açores: ${wall}`);
}

/** Como cada ilha aparece nos comunicados: pelo nome ou pelos concelhos. As armadilhas são freguesias com nome de outra ilha. */
const SIGNS: [IslandId, RegExp][] = [
  ["santa-maria", /ilha de (Santa|Sta\.?) Maria|Vila do Porto/], ["sao-miguel", /(São|S\.) Miguel(?! Arcanjo)|Ponta Delgada(?! \((concelho de|ilha das) )|concelhos? d[aeo]s? (Lagoa|Povoação|Nordeste|Ribeira Grande)|Ribeira Grande|Vila Franca do Campo/],
  ["terceira", /Terceira|Angra do Heroísmo|Praia da Vitória/], ["graciosa", /Graciosa/], ["sao-jorge", /(São|S\.) Jorge|concelhos? d[ae]s? (Velas|Calheta)/],
  ["pico", /(?<!do |no )Pico(?! da Pedra| da Urze)|(ilhas? do|do|no) Pico(?! da Pedra| da Urze)|concelho da Madalena/], ["faial", /Faial(?! da Terra)|Horta/], ["flores", /[Ii]lhas? das Flores|(Santa Cruz|Lajes) das Flores/], ["corvo", /Corvo/],
];
const islandsIn = (s: string) => SIGNS.filter(([, r]) => r.test(s)).map(([id]) => id);

export function parse(raw: unknown): Felt[] {
  const out = new Map<string, Felt>();
  // do mais novo para o mais antigo: uma atualização do mesmo sismo tapa o primeiro comunicado
  for (const a of Raw.parse(raw).filter((x) => x.codigo_tipo === "2").sort((x, y) => Number(y.idalerta) - Number(x.idalerta))) {
    const issued = /^(\d{1,2}) de ([A-Za-zç]+) de (\d{4})$/.exec(a.data.trim()), month = MONTHS.indexOf(issued?.[2]!.toLowerCase() ?? "") + 1;
    if (!issued || !month) throw new Error(`comunicado ${a.idalerta}: data inesperada (${a.data})`);
    const year = Number(issued[3]);
    const body = plain(a.aviso ?? "").replace(/^.*?aqui se reproduz,\s*/, "").replace(/^.*?(?=O Centro de Informação)/, (title) => (/sentido/i.test(title) ? title : ""));
    if (!body) throw new Error(`comunicado ${a.idalerta}: sem texto`);

    const at = /às (\d{1,2}):(\d{2}) \(hora local[^)]*\),? do dia (\d{1,2}) de ([A-Za-zç]+)/.exec(body), m = at ? MONTHS.indexOf(at[4]!.toLowerCase()) + 1 : 0;
    // um sismo de 31 de dezembro comunicado a 1 de janeiro é do ano anterior
    const time = at && m ? toUtc(m > month ? year - 1 : year, m, Number(at[3]), Number(at[1]), Number(at[2]))
      : toUtc(year, month, Number(issued[1]), Number(a.hora[0]), Number(a.hora[1]));
    const magnitude = /magnitude (\d+(?:[.,]\d+)?)/.exec(body)?.[1]?.replace(",", ".");
    const epicentre = /epicentro (a cerca de .+?)\.(?=\s?(?:De acordo|O |$))/.exec(body)?.[1] ?? null;
    // há comunicados com "ÍV": é um engano de teclado
    const intensity = /intensidade máxima ([IVXÍ]+(?:\/[IVXÍ]+)?)/.exec(body)?.[1]?.replace(/Í/g, "I") ?? null;
    const title = /^(.*?)(?=O Centro de Informação)/.exec(body)?.[1] ?? "";
    const where = /(?:o s\S*ismo|sismo) foi sentido.*?(?=\s*(?:O CIVISA continua|Este evento insere-se|$))/.exec(body.slice(title.length))?.[0] ?? "";
    const islands = [...new Set([...islandsIn(title), ...islandsIn(where)])];
    const key = at ? time : a.idalerta;
    if (out.has(key)) continue;
    out.set(key, { id: Number(a.idalerta), time, islands: islands.length ? islands : islandsIn(epicentre ?? body), magnitude: magnitude ? Number(magnitude) : null, epicentre, intensity,
      text: where ? where[0]!.toUpperCase() + where.slice(1) : body });
  }
  return [...out.values()].sort((x, y) => y.time.localeCompare(x.time));
}
