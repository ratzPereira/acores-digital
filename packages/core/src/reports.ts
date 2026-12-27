import { tr } from "./lang.ts";

/** O que quem está na praia pode dizer. Listas fechadas: não há texto livre, por isso não há nada a moderar. */
export const REPORTS = {
  caravelas: { question: tr("Vês caravelas?", "Can you see Portuguese man o' war?"), hours: 6, values: { muitas: [tr("Muitas", "Many"), tr("Muitas caravelas", "Many Portuguese man o' war")], algumas: [tr("Algumas", "Some"), tr("Algumas caravelas", "Some Portuguese man o' war")], nenhuma: [tr("Não vejo nenhuma", "I see none"), tr("Não viram caravelas", "No Portuguese man o' war seen")] } },
  bandeira: { question: tr("Que bandeira está na praia?", "Which flag is flying?"), hours: 3, values: { vermelha: [tr("Vermelha", "Red"), tr("Bandeira vermelha", "Red flag")], amarela: [tr("Amarela", "Yellow"), tr("Bandeira amarela", "Yellow flag")], verde: [tr("Verde", "Green"), tr("Bandeira verde", "Green flag")], sem: [tr("Não há bandeira", "There is no flag"), tr("Sem bandeira na praia", "No flag at the beach")] } },
  mar: { question: tr("Como está o mar?", "How is the sea?"), hours: 3, values: { bravo: [tr("Bravo", "Rough"), tr("Mar bravo", "Rough sea")], mexido: [tr("Mexido", "Choppy"), tr("Mar mexido", "Choppy sea")], calmo: [tr("Calmo", "Calm"), tr("Mar calmo", "Calm sea")] } },
  gente: { question: tr("Há muita gente?", "Is it crowded?"), hours: 2, values: { muita: [tr("Muita", "Very"), tr("Muita gente", "Crowded")], alguma: [tr("Alguma", "A bit"), tr("Alguma gente", "Some people")], pouca: [tr("Pouca", "Not really"), tr("Pouca gente", "Few people")] } },
} as const satisfies Record<string, { question: string; hours: number; values: Record<string, readonly [answer: string, shown: string]> }>;

export type ReportKind = keyof typeof REPORTS;
export type ReportCount = { valor: string; pessoas: number; ultimo: string };
/** Por praia ("ilha/praia") e por pergunta. Uma praia que não está aqui é "ninguém disse nada", nunca "sem caravelas". */
export type Reports = { agora: string; praias: Record<string, Partial<Record<ReportKind, ReportCount[]>>> };

export const KINDS = Object.keys(REPORTS) as ReportKind[];
export const isAnswer = (kind: unknown, value: unknown): kind is ReportKind =>
  typeof kind === "string" && typeof value === "string" && Object.hasOwn(REPORTS, kind) && Object.hasOwn(REPORTS[kind as ReportKind].values, value);

/** O que ainda está dentro da validade, por ordem de cuidado: primeiro o que mais importa saber. */
export function current(list: ReportCount[] | undefined, kind: ReportKind, now: number): ReportCount[] {
  const order = Object.keys(REPORTS[kind].values);
  return (list ?? []).filter((r) => isAnswer(kind, r.valor) && now - Date.parse(r.ultimo) < REPORTS[kind].hours * 3_600_000)
    .sort((a, b) => order.indexOf(a.valor) - order.indexOf(b.valor));
}
export const shownAs = (kind: ReportKind, r: ReportCount) =>
  kind === "caravelas" && r.valor === "nenhuma" && r.pessoas === 1 ? tr("Não viu caravelas", "No Portuguese man o' war seen") : (REPORTS[kind].values as Record<string, readonly [string, string]>)[r.valor]![1];
