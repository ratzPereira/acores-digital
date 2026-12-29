import { z } from "zod";

// Piloto privado. O HTML só indica o dia do mês. Não produzir um turno em UTC por inferência.
const Duty = z.strictObject({
  nome: z.string().min(2), telefone: z.string().regex(/^29[256]\d{6}$/),
  regime: z.enum(["Permanente","Disponibilidade","Reforço"]),
});
const text = (s: string) => s.replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
export function inspect(page: string) {
  const copy = text(page);
  const marker = /De Serviço:\s*(Permanente|Disponibilidade|Reforço)\b/iu;
  if (copy.includes("Não existem farmácias de serviço a apresentar") && !/De Serviço:/i.test(copy))
    return { status:"sem dados", rows:[] } as const;
  const rows = [];
  for (const block of page.split(/<div\s+class="farmacia\s+/i).slice(1)) {
    if (!/class="escalaOficial\b/.test(block)) continue;
    const regime = text(block).match(marker)?.[1];
    const nome = text(block.match(/<h3\b[^>]*>(.*?)<\/h3>/is)?.[1] ?? "");
    const telefone = block.match(/href="tel:(\d+)"/)?.[1];
    rows.push(Duty.parse({ nome, telefone, regime }));
  }
  const validity = copy.match(/Informação válida das 9h do dia (\d{1,2}) às 9h do dia (\d{1,2})\b/);
  if (!rows.length || !validity || rows.length !== (copy.match(/De Serviço:/gi) ?? []).length ||
      new Set(rows.map(t=>t.telefone)).size !== rows.length) throw new Error("Escala ambígua");
  const first = Number(validity[1]), last = Number(validity[2]);
  if (first < 1 || first > 31 || last > 31 || (last !== first+1 && !(first>=28 && last===1)))
    throw new Error("Dias inválidos");
  return { status:"por confirmar", first, last, rows } as const;
}
