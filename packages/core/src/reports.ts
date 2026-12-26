/** O que quem está na praia pode dizer. Listas fechadas: não há texto livre, por isso não há nada a moderar. */
export const REPORTS = {
  caravelas: { question: "Vês caravelas?", hours: 6, values: { muitas: ["Muitas", "Muitas caravelas"], algumas: ["Algumas", "Algumas caravelas"], nenhuma: ["Não vejo nenhuma", "Não viram caravelas"] } },
  bandeira: { question: "Que bandeira está na praia?", hours: 3, values: { vermelha: ["Vermelha", "Bandeira vermelha"], amarela: ["Amarela", "Bandeira amarela"], verde: ["Verde", "Bandeira verde"], sem: ["Não há bandeira", "Sem bandeira na praia"] } },
  mar: { question: "Como está o mar?", hours: 3, values: { bravo: ["Bravo", "Mar bravo"], mexido: ["Mexido", "Mar mexido"], calmo: ["Calmo", "Mar calmo"] } },
  gente: { question: "Há muita gente?", hours: 2, values: { muita: ["Muita", "Muita gente"], alguma: ["Alguma", "Alguma gente"], pouca: ["Pouca", "Pouca gente"] } },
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
  kind === "caravelas" && r.valor === "nenhuma" && r.pessoas === 1 ? "Não viu caravelas" : (REPORTS[kind].values as Record<string, readonly [string, string]>)[r.valor]![1];
