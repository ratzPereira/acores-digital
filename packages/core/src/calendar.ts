/** Feriados e festas dos Açores. Sem dependências: é usado no browser. Fontes em docs/confirmacoes.md. */
import type { IslandId } from "./islands.ts";
import { EN } from "./lang.ts";
import { AZORES_TZ } from "./time.ts";

export type Town = { nome: string; /** "na Horta", "nas Velas", "em Angra". */ em: "em" | "na" | "no" | "nas"; lat: number; lon: number; ilha: IslandId };
/** Os 19 concelhos. Localização: OpenStreetMap. */
export const TOWNS = [
  { nome: "Vila do Porto", em: "em", ilha: "santa-maria", lat: 36.94807, lon: -25.14535 },
  { nome: "Ponta Delgada", em: "em", ilha: "sao-miguel", lat: 37.73934, lon: -25.66895 },
  { nome: "Lagoa", em: "na", ilha: "sao-miguel", lat: 37.74701, lon: -25.57841 },
  { nome: "Ribeira Grande", em: "na", ilha: "sao-miguel", lat: 37.82252, lon: -25.51949 },
  { nome: "Vila Franca do Campo", em: "em", ilha: "sao-miguel", lat: 37.71716, lon: -25.43354 },
  { nome: "Povoação", em: "na", ilha: "sao-miguel", lat: 37.74688, lon: -25.24516 },
  { nome: "Nordeste", em: "no", ilha: "sao-miguel", lat: 37.83349, lon: -25.14686 },
  { nome: "Angra do Heroísmo", em: "em", ilha: "terceira", lat: 38.65932, lon: -27.21956 },
  { nome: "Praia da Vitória", em: "na", ilha: "terceira", lat: 38.73104, lon: -27.06035 },
  { nome: "Santa Cruz da Graciosa", em: "em", ilha: "graciosa", lat: 39.08519, lon: -28.0057 },
  { nome: "Velas", em: "nas", ilha: "sao-jorge", lat: 38.67975, lon: -28.2053 },
  { nome: "Calheta", em: "na", ilha: "sao-jorge", lat: 38.60552, lon: -28.01879 },
  { nome: "Madalena", em: "na", ilha: "pico", lat: 38.53632, lon: -28.52435 },
  { nome: "São Roque do Pico", em: "em", ilha: "pico", lat: 38.51343, lon: -28.32016 },
  { nome: "Lajes do Pico", em: "nas", ilha: "pico", lat: 38.39445, lon: -28.25222 },
  { nome: "Horta", em: "na", ilha: "faial", lat: 38.5368, lon: -28.63011 },
  { nome: "Santa Cruz das Flores", em: "em", ilha: "flores", lat: 39.45378, lon: -31.12852 },
  { nome: "Lajes das Flores", em: "nas", ilha: "flores", lat: 39.37795, lon: -31.17709 },
  { nome: "Corvo", em: "no", ilha: "corvo", lat: 39.67324, lon: -31.11371 },
] as const satisfies readonly Town[];
export type TownName = (typeof TOWNS)[number]["nome"];

/** Dias do calendário, sem horas: "2027-06-24". */
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const azoresDay = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: AZORES_TZ }).format(t);

/** Domingo de Páscoa, calendário gregoriano (algoritmo de Meeus). */
export function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return iso(y, Math.floor(n / 31), (n % 31) + 1);
}
/** A n-ésima segunda-feira do mês. */
const monday = (y: number, m: number, n: number) => iso(y, m, 1 + ((8 - new Date(Date.UTC(y, m - 1, 1)).getUTCDay()) % 7) + (n - 1) * 7);

type Rule = readonly [month: number, day: number] | { pascoa: number } | { segunda: number; mes: number };
export type Feast = {
  nome: string; ilhas: "todas" | IslandId; concelho?: TownName; tipo: "nacional" | "regional" | "municipal" | "festa";
  quando: Rule; /** As câmaras marcam a data todos os anos: só se sabe a altura. */ costuma?: string; nota?: string;
};
const national = (nome: string, quando: Rule, nota?: string): Feast => ({ nome, ilhas: "todas", tipo: "nacional", quando, ...(nota && { nota }) });
const town = (concelho: TownName, nome: string, quando: Rule): Feast => ({ nome, concelho, ilhas: TOWNS.find((t) => t.nome === concelho)!.ilha, tipo: "municipal", quando });
const feast = (ilhas: Feast["ilhas"], nome: string, quando: Rule, more: Pick<Feast, "costuma" | "nota" | "concelho"> = {}): Feast => ({ nome, ilhas, tipo: "festa", quando, ...more });

export const FEASTS: readonly Feast[] = [
  national("Ano Novo", [1, 1]), national("Sexta-feira Santa", { pascoa: -2 }), national("Páscoa", { pascoa: 0 }), national("Dia da Liberdade", [4, 25]), national("Dia do Trabalhador", [5, 1]),
  national("Corpo de Deus", { pascoa: 60 }), national("Dia de Portugal", [6, 10]), national("Assunção de Nossa Senhora", [8, 15]), national("Implantação da República", [10, 5]),
  national("Todos os Santos", [11, 1]), national("Restauração da Independência", [12, 1]), national("Imaculada Conceição", [12, 8]), national("Natal", [12, 25]),
  { nome: "Dia dos Açores", ilhas: "todas", tipo: "regional", quando: { pascoa: 50 }, nota: "Segunda-feira do Espírito Santo." },

  town("Vila do Porto", "São João", [6, 24]), town("Ponta Delgada", "Segunda-feira do Santo Cristo", { pascoa: 36 }), town("Lagoa", "Criação do município", [4, 11]),
  town("Ribeira Grande", "São Pedro", [6, 29]), town("Vila Franca do Campo", "São João", [6, 24]), town("Povoação", "Dia a seguir ao Corpo de Deus", { pascoa: 61 }), town("Nordeste", "Fundação do município", [7, 18]),
  town("Angra do Heroísmo", "São João", [6, 24]), town("Praia da Vitória", "Batalha da Praia", [8, 11]), town("Santa Cruz da Graciosa", "Santo Cristo dos Milagres", { segunda: 2, mes: 8 }),
  town("Velas", "São Jorge", [4, 23]), town("Calheta", "Santa Catarina", [11, 25]), town("Madalena", "Santa Maria Madalena", [7, 22]), town("São Roque do Pico", "São Roque", [8, 16]), town("Lajes do Pico", "Criação do município", [6, 29]),
  town("Horta", "São João", [6, 24]), town("Santa Cruz das Flores", "São João", [6, 24]), town("Lajes das Flores", "Nossa Senhora do Rosário", { segunda: 3, mes: 7 }), town("Corvo", "Elevação a vila", [6, 20]),

  feast("todas", "Carnaval", { pascoa: -47 }, { nota: "Terça-feira de Carnaval. Não é feriado obrigatório." }),
  feast("todas", "Domingo do Espírito Santo", { pascoa: 49 }, { nota: "Pentecostes: coroações e sopas nos impérios." }),
  feast("todas", "Domingo da Trindade", { pascoa: 56 }, { nota: "O segundo bodo do Espírito Santo." }),
  feast("sao-miguel", "Saída dos primeiros romeiros", { pascoa: -43 }, { nota: "As romarias duram a Quaresma. Na estrada, abranda e dá-lhes passagem." }),
  feast("sao-miguel", "Senhor Santo Cristo dos Milagres", { pascoa: 35 }, { concelho: "Ponta Delgada", nota: "O domingo da procissão." }),
  feast("santa-maria", "Nossa Senhora da Assunção", [8, 15], { concelho: "Vila do Porto", nota: "A maior festa da ilha." }),
  feast("santa-maria", "Maré de Agosto", [8, 20], { costuma: "na segunda metade de agosto", nota: "Festival na Praia Formosa." }),
  feast("terceira", "Sanjoaninas", [6, 20], { costuma: "à volta de 24 de junho", concelho: "Angra do Heroísmo" }),
  feast("terceira", "Festas da Praia", [8, 5], { costuma: "no início de agosto", concelho: "Praia da Vitória" }),
  feast("graciosa", "Festas do Santo Cristo", [8, 7], { costuma: "na primeira metade de agosto", concelho: "Santa Cruz da Graciosa" }),
  feast("sao-jorge", "Semana Cultural das Velas", [7, 3], { costuma: "no início de julho", concelho: "Velas" }),
  feast("sao-jorge", "Festival de Julho", [7, 12], { costuma: "em meados de julho", concelho: "Calheta" }),
  feast("pico", "Festas da Madalena", [7, 19], { costuma: "à volta de 22 de julho", concelho: "Madalena" }),
  feast("pico", "Cais de Agosto", [7, 30], { costuma: "entre o fim de julho e o início de agosto", concelho: "São Roque do Pico" }),
  feast("pico", "Semana dos Baleeiros", [8, 25], { costuma: "na última semana de agosto", concelho: "Lajes do Pico" }),
  feast("faial", "Semana do Mar", [8, 4], { costuma: "no início de agosto", concelho: "Horta" }),
  feast("flores", "Festa do Emigrante", [7, 15], { costuma: "em julho", concelho: "Lajes das Flores" }),
  feast("corvo", "Nossa Senhora dos Milagres", [8, 15], { nota: "A maior festa da ilha." }),
];

export function dateOf(rule: Rule, year: number): string {
  if ("pascoa" in rule) return addDays(easter(year), rule.pascoa);
  if ("segunda" in rule) return monday(year, rule.mes, rule.segunda);
  return iso(year, rule[0], rule[1]);
}
export type Dated = Feast & { dia: string };
/** O próximo ano de uma ilha, a começar hoje. Nas festas sem data marcada, `dia` só serve para as ordenar. */
export function feastsFor(island: IslandId, now: number, length = 365): Dated[] {
  const today = azoresDay(now), end = addDays(today, length), y = Number(today.slice(0, 4));
  return [y, y + 1].flatMap((year) => FEASTS.filter((f) => f.ilhas === "todas" || f.ilhas === island).map((f) => ({ ...f, dia: dateOf(f.quando, year) })))
    .filter((f) => f.dia >= today && f.dia < end).sort((a, b) => a.dia.localeCompare(b.dia) || Number(!!a.costuma) - Number(!!b.costuma));
}
/** Só datas certas: numa festa sem dia marcado, "hoje" seria inventado. */
export const feastsToday = (island: IslandId, now: number) => feastsFor(island, now, 1).filter((f) => !f.costuma);
/** "na Horta", "nas Velas", "em Angra do Heroísmo". */
export const inTown = (name: TownName) => EN ? `in ${name}` : `${TOWNS.find((t) => t.nome === name)!.em} ${name}`;
const ENGLISH: Record<string, string> = {
  "Ano Novo": "New Year's Day",
  "Sexta-feira Santa": "Good Friday",
  "Páscoa": "Easter Sunday",
  "Dia da Liberdade": "Freedom Day",
  "Dia do Trabalhador": "Labour Day",
  "Corpo de Deus": "Corpus Christi",
  "Dia de Portugal": "Portugal Day",
  "Assunção de Nossa Senhora": "Assumption of Mary",
  "Implantação da República": "Republic Day",
  "Todos os Santos": "All Saints' Day",
  "Restauração da Independência": "Restoration of Independence",
  "Imaculada Conceição": "Immaculate Conception",
  "Natal": "Christmas Day",
  "Dia dos Açores": "Azores Day",
  "São João": "Saint John",
  "Segunda-feira do Santo Cristo": "Santo Cristo Monday",
  "Criação do município": "Founding of the municipality",
  "São Pedro": "Saint Peter",
  "Dia a seguir ao Corpo de Deus": "The day after Corpus Christi",
  "Fundação do município": "Founding of the municipality",
  "Batalha da Praia": "Battle of Praia",
  "São Jorge": "Saint George",
  "Santa Catarina": "Saint Catherine",
  "Santa Maria Madalena": "Saint Mary Magdalene",
  "São Roque": "Saint Roch",
  "Nossa Senhora do Rosário": "Our Lady of the Rosary",
  "Elevação a vila": "Became a town",
  "Carnaval": "Carnival",
  "Domingo do Espírito Santo": "Holy Spirit Sunday",
  "Domingo da Trindade": "Trinity Sunday",
  "Saída dos primeiros romeiros": "First Lenten pilgrims set out",
  "Nossa Senhora da Assunção": "Our Lady of the Assumption",
  "Nossa Senhora dos Milagres": "Our Lady of Miracles",
  "Segunda-feira do Espírito Santo.": "The Monday of the Holy Spirit festivities.",
  "Terça-feira de Carnaval. Não é feriado obrigatório.": "Shrove Tuesday. Not a compulsory public holiday.",
  "Pentecostes: coroações e sopas nos impérios.": "Pentecost: crownings, and soup shared at the small Holy Spirit chapels.",
  "O segundo bodo do Espírito Santo.": "The second Holy Spirit feast.",
  "As romarias duram a Quaresma. Na estrada, abranda e dá-lhes passagem.": "Groups of pilgrims walk the island during Lent. On the road, slow down and let them pass.",
  "O domingo da procissão.": "The Sunday of the procession.",
  "A maior festa da ilha.": "The island's biggest festival.",
  "Festival na Praia Formosa.": "Music festival at Praia Formosa.",
  "na segunda metade de agosto": "in the second half of August",
  "à volta de 24 de junho": "around 24 June",
  "no início de agosto": "in early August",
  "na primeira metade de agosto": "in the first half of August",
  "no início de julho": "in early July",
  "em meados de julho": "in mid-July",
  "à volta de 22 de julho": "around 22 July",
  "entre o fim de julho e o início de agosto": "between late July and early August",
  "na última semana de agosto": "in the last week of August",
  "em julho": "in July",
};
/** O nome, a nota ou a altura de uma festa. Os nomes próprios, como Sanjoaninas, ficam em português nas duas línguas. */
export const feastText = (s: string) => (EN ? ENGLISH[s] ?? s : s);
export const isHoliday = (f: Feast) => f.tipo !== "festa";
