/** Ícones desenhados para o site: um só traço, uma só grelha de 24. */
import { skyKind } from "@acores/core/view";
import type { Now } from "@acores/core";

const moon = '<path d="M17 2a6 6 0 1 0 5 8A7 7 0 0 1 17 2Z" fill="var(--sol)"/>';
const cloud = '<path d="M7 17.5h9.6a3.9 3.9 0 0 0 .5-7.8A5.6 5.6 0 0 0 6.3 11 3.3 3.3 0 0 0 7 17.5Z" fill="var(--nuvem)"/>';
const high = '<path d="M7 14.5h9.6a3.9 3.9 0 0 0 .5-7.8A5.6 5.6 0 0 0 6.3 8 3.3 3.3 0 0 0 7 14.5Z" fill="var(--nuvem)"/>';
const sun = '<circle cx="12" cy="12" r="4.4" fill="var(--sol)"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6" stroke="var(--sol)"/>';
const small = '<circle cx="16.4" cy="7.6" r="3.4" fill="var(--sol)"/><path d="M16.4 1.6v1M22.4 7.6h-1M20.7 3.3l-.8.8M12.1 3.3l.8.8" stroke="var(--sol)"/>';
const drops = (n: number) => `<path d="${["M12 17.2l-1.2 3.6", "M8 17.2l-1.2 3.6M16 17.2l-1.2 3.6", "M7.4 17l-1.4 4.4M12 17l-1.4 4.4M16.6 17l-1.4 4.4"][n - 1]}" stroke="var(--agua)"/>`;
const ART = {
  lua: '<path d="M14 2A10 10 0 1 0 22 15 11 11 0 0 1 14 2Z" fill="var(--sol)"/>',
  "lua-nuvem": moon + cloud, "muito-nublado": '<g opacity=".55" transform="translate(-2 -3)">' + cloud + '</g>' + cloud,
  sol: sun, "sol-nuvem": small + cloud, nuvem: cloud, chuvisco: high + drops(1), chuva: high + drops(2), "chuva-forte": high + drops(3),
  trovoada: `${high}<path d="M12.8 14.6 9.6 18.4h3.6l-1.8 3.4" stroke="var(--sol)"/>`,
  nevoeiro: '<path d="M4 8.5h13M7 12h13M4 15.5h11M9 19h9" stroke="var(--nuvem)"/>',
  neve: `${high}<path d="M8 18v2.6M6.8 19.3h2.4M15 18v2.6M13.8 19.3h2.4" stroke="var(--nuvem)"/>`, nada: '<path d="M8 12h8" stroke="var(--nuvem)"/>',
};
export type Icon = keyof typeof ART;
export function skyIcon(w: Pick<Now, "rain" | "cloud" | "code">, night: boolean) {
  const kind = skyKind(w);
  if (night && kind === "sol") return icon("lua");
  if (night && kind === "sol-nuvem") return icon("lua-nuvem");
  return icon(kind);
}
/** Códigos do IPMA (packages/core/src/ipma-tables.ts). */
const BY_TYPE: Record<number, Icon> = { 1: "sol", 2: "sol-nuvem", 3: "sol-nuvem", 4: "nuvem", 5: "nuvem", 6: "chuva", 7: "chuvisco", 8: "chuva-forte", 9: "chuva", 10: "chuvisco", 11: "chuva-forte",
  12: "chuva", 13: "chuvisco", 14: "chuva-forte", 15: "chuvisco", 16: "nevoeiro", 17: "nevoeiro", 18: "neve", 19: "trovoada", 20: "trovoada", 21: "neve", 22: "neve", 23: "trovoada", 24: "nuvem", 25: "sol-nuvem", 26: "nevoeiro", 27: "nuvem", 28: "neve", 29: "neve", 30: "neve" };
export const iconFor = (type: number | null): Icon => (type !== null && BY_TYPE[type]) || "nada";
export function icon(name: Icon): SVGElement {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[name]}</svg>`;
  return t.content.firstChild as SVGElement;
}
