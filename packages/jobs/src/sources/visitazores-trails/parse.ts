import type { TrailStatus } from "@acores/core";

const CODE = /^(?:PR|GR)C?\d\d[A-Z]{3}$/;
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** Uma lista da página de alertas. Vazia só conta se a própria página o disser: "sem dados" não é "nada fechado". */
function codes(section: string, what: string): string[] {
  const rows = section.split(/class="views-row /).length - 1;
  const found = [...section.matchAll(/class="views-field-field-trail-code">([^<]+)</g)].map((m) => m[1]!.trim());
  if (rows !== found.length || found.some((c) => !CODE.test(c))) throw new Error(`trilhos ${what}: ${rows} linhas e ${found.length} códigos`);
  if (!rows && !section.includes('class="view-empty"')) throw new Error(`trilhos ${what}: lista irreconhecível`);
  return found;
}

/** As Grandes Rotas não vêm nos alertas: o fecho aparece escrito no nome. */
const GREAT: Record<string, string> = {
  "Grande Rota do Oeste": "GR01TER", "Grande Rota de São Jorge (Oeste)": "GR02SJO", "Grande Rota de São Jorge (Este)": "GR01SJO", "Grande Rota das Flores": "GR01FLO",
  "Grande Rota da Graciosa": "GRC01GRA", "Grande Rota": "GRC01SMA", "Faial Costa a Costa": "GR01FAI",
};
export function parseGreat(html: string): TrailStatus[] {
  const names = [...html.matchAll(/href="[^"]*\/grandes-rotas-acores\/[^"]*"[^>]*>(.*?)<\/a>/gs)].map((m) => plain(m[1]!)).filter(Boolean);
  if (names.length < 5) throw new Error(`Grandes Rotas: só ${names.length} na página`);
  return names.flatMap((name) => {
    const note = /\(([^)]*(?:encerrad|fechad)[^)]*)\)/i.exec(name);
    if (!note) {
      if (/encerrad|fechad/i.test(name)) throw new Error(`Grande Rota com aviso por reconhecer: ${name}`);
      return [];
    }
    const code = GREAT[name.replace(note[0], "").trim()];
    if (!code) throw new Error(`Grande Rota desconhecida: ${name}`);
    return [{ code, state: /etapa/i.test(note[1]!) ? "parcial" as const : "fechado" as const, note: note[1]! }];
  });
}
export function parseAlerts(html: string): TrailStatus[] {
  const closed = html.indexOf("trilhos encontram-se fechados"), works = html.indexOf("encontram-se em manutenção"), end = html.indexOf("/#content");
  if (closed < 0 || works < closed || end < works) throw new Error("página de alertas com formato inesperado");
  const split = html.lastIndexOf('class="attachment', works);
  if (split < closed) throw new Error("página de alertas com formato inesperado");
  return [...codes(html.slice(closed, split), "fechados").map((code) => ({ code, state: "fechado" as const, note: null })),
    ...codes(html.slice(split, end), "em manutenção").map((code) => ({ code, state: "manutencao" as const, note: null }))];
}
