import { EN, LOCALE } from "@acores/core/lang";

type Child = Node | string | null | false | undefined;
export function el(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children.filter((c): c is Node | string => !!c));
  return e;
}
/** Os nomes de praias e trilhos ficam em português nas duas línguas: assim são lidos em voz alta como deve ser. */
export const named = (attrs: Record<string, string> = {}) => (EN ? { ...attrs, lang: "pt" } : attrs);
export const decimal = (v: number) => v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], ENGLISH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "15 de junho a 15 de setembro" → "15 June to 15 September", na versão inglesa. */
export const period = (s: string) => (EN ? s.replace(/(\d+) de (\p{L}+)/gu, (_, d, m) => `${d} ${ENGLISH[MONTHS.indexOf(m)] ?? m}`).replace(" a ", " to ") : s);
