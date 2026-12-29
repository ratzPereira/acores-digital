import { FuelPrice } from "@acores/core";
import { addDays, azoresDay } from "@acores/core/calendar";

/** Os seis preços que o despacho fixa. `campo` é o nome no formulário do GitHub. */
export const PRODUCTS = [
  { campo: "GASOLINA", product: "Gasolina 95", unit: "litro" }, { campo: "GASOLEO", product: "Gasóleo", unit: "litro" },
  { campo: "AGRICOLA", product: "Gasóleo agrícola", unit: "litro" }, { campo: "PESCA", product: "Gasóleo da pesca", unit: "litro" },
  { campo: "GAS", product: "Gás em garrafa", unit: "quilo" }, { campo: "GAS_LEVE", product: "Gás em garrafa leve", unit: "quilo" },
] as const;
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const nextMonth = (day: string) => { const [y, m] = day.split("-").map(Number) as [number, number]; return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`; };
/** Procurar o mês seguinte na última semana, incluindo fevereiro. */
export function wanted(now: number): string {
  const today = azoresDay(now);
  return addDays(today, 7).slice(0, 7) !== today.slice(0, 7) ? nextMonth(today) : `${today.slice(0, 7)}-01`;
}
export const missing = (rows: FuelPrice[], month: string) => PRODUCTS.filter((p) => !rows.some((r) => r.product === p.product && r.validFrom === month)).map((p) => p.product);

/** Lê o formulário. Campos vazios ficam por preencher; um valor estranho trava tudo. */
export function fromForm(form: Record<string, string | undefined>): FuelPrice[] {
  const [, month, year] = /^(0[1-9]|1[0-2])\/(20\d\d)$/.exec(form.MES?.trim() ?? "") ?? [];
  if (!month) throw new Error('O mês tem de vir assim: "01/2027".');
  const actUrl = form.LIGACAO?.trim() ?? "";
  if (!/^https:\/\/jo\.azores\.gov\.pt\/\S+$/.test(actUrl)) throw new Error("A ligação tem de ser do Jornal Oficial: https://jo.azores.gov.pt/...");
  const rows = PRODUCTS.flatMap(({ campo, product, unit }) => {
    const raw = form[campo]?.replace("€", "").trim();
    if (!raw) return [];
    if (!/^\d[.,]\d{1,3}$/.test(raw)) throw new Error(`${product}: "${raw}" não parece um preço. Escreve, por exemplo, 1,834.`);
    return [{ product, unit, priceEur: Number(raw.replace(",", ".")), validFrom: `${year}-${month}-01`, actUrl }];
  });
  if (!rows.length) throw new Error("Falta escrever pelo menos um preço.");
  return FuelPrice.array().parse(rows);
}

export const VIA = "https://combustivel.com.pt/precos-combustiveis-acores/";
/** A gasolina e o gasóleo na página dos Açores do combustivel.com.pt. A frase e a tabela têm de dizer o mesmo. */
export function fromPage(md: string): FuelPrice[] {
  const said = /desde 1 de ([a-zç]+) de (20\d\d), os preços máximos mensais são de (\d,\d{3}) €\/litro na gasolina 95 e de (\d,\d{3}) €\/litro no gasóleo rodoviário/.exec(md);
  const act = /\]\((https:\/\/jo\.azores\.gov\.pt\/pdf\/[^)\s]+)\)/.exec(md)?.[1], month = MONTHS.indexOf(said?.[1] ?? "") + 1;
  if (!said || !act || !month) throw new Error("combustivel.com.pt: a página mudou de formato");
  const table = (name: string) => new RegExp(`^\\| ${name} \\| (\\d,\\d{3}) €`, "m").exec(md)?.[1];
  if (table("Gasolina 95") !== said[3] || table("Gasóleo rodoviário") !== said[4]) throw new Error("combustivel.com.pt: a frase e a tabela não dizem o mesmo");
  const base = { unit: "litro", validFrom: `${said[2]}-${String(month).padStart(2, "0")}-01`, actUrl: act, via: VIA } as const;
  return FuelPrice.array().parse([["Gasolina 95", said[3]!], ["Gasóleo", said[4]!]].map(([product, p]) => ({ product, priceEur: Number(p!.replace(",", ".")), ...base })));
}

/** Junta os novos aos que já temos e deita fora os que já não servem. */
export function merge(old: FuelPrice[], fresh: FuelPrice[], now: number): FuelPrice[] {
  const today = azoresDay(now), latest = nextMonth(today);
  for (const f of fresh) {
    if (f.validFrom < `${today.slice(0, 7)}-01` || f.validFrom > latest) throw new Error(`${f.product}: os preços têm de ser deste mês ou do próximo, não de ${f.validFrom.slice(0, 7)}`);
    const before = old.filter((o) => o.product === f.product && o.validFrom < f.validFrom).sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
    if (before && Math.abs(f.priceEur / before.priceEur - 1) > 0.25) throw new Error(`${f.product}: passar de ${before.priceEur} para ${f.priceEur} é uma mudança grande demais. Confirma o número.`);
  }
  const all = [...fresh, ...old.filter((o) => !fresh.some((f) => f.product === o.product && f.validFrom === o.validFrom))];
  return FuelPrice.array().parse(PRODUCTS.flatMap(({ product }) => {
    const mine = all.filter((r) => r.product === product).sort((a, b) => a.validFrom.localeCompare(b.validFrom));
    const current = mine.filter((r) => r.validFrom <= today).at(-1);
    return mine.filter((r) => r === current || r.validFrom > today);
  }));
}
export const write = (rows: FuelPrice[]) => `[\n${rows.map((r) => `  { ${Object.entries(r).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`).join(",\n")}\n]\n`;
