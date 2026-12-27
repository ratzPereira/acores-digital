import type { z } from "zod";
import type { Bullfight } from "@acores/core";
type Row = z.infer<typeof Bullfight>;

const NAMES: Record<string, string> = { nbsp: " ", amp: "&", quot: '"', "#039": "'" };
const plain = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&([\w#]+);/g, (all, n) => NAMES[n] ?? all).replace(/\s+/g, " ").trim();
const pad = (n: string) => n.padStart(2, "0");
export const BASE = "https://www.cmpv.pt/index.php?op=agenda";

/** O calendário de um mês. Um mês vazio só conta se for mesmo o calendário desse mês: "sem dados" não é "sem touradas". */
export function parseMonth(html: string, year: number, month: number): { id: string; date: string; kind: string }[] {
  if (!html.includes("Eventos deste mês") || !new RegExp(`aria-label="Dia da Semana 28"[^>]*ano=${year}&(?:amp;)?mes=${month}&`).test(html)) throw new Error(`agenda da Praia: não é o calendário de ${month}/${year}`);
  const cells = [...html.matchAll(/data-dataAula="(\d{4})-(\d{1,2})-(\d{1,2})"[^>]*?data-aulaId="(\d+)"[^]*?class='nomeAgenda'>([^<]+)</g)];
  const ids = new Set([...html.matchAll(/data-aulaId="(\d+)"/g)].map((m) => m[1]));
  if (new Set(cells.map((c) => c[4])).size !== ids.size) throw new Error(`agenda da Praia: ${ids.size} dias marcados e ${cells.length} lidos`);
  return cells.map(([, y, m, d, id, name]) => ({ id: id!, date: `${y}-${pad(m!)}-${pad(d!)}`, kind: plain(name!) }));
}

/** O texto é escrito à mão: freguesia, rua, ganadeiro e hora, cada um na sua linha. */
export function parseEvent(html: string, day: { id: string; date: string; kind: string }): Row {
  const from = html.indexOf('<span class="textos">'), end = html.indexOf("<img", from);
  if (from < 0 || end < 0) throw new Error(`agenda da Praia: não se lê a tourada ${day.id}`);
  const lines = html.slice(from, end).split(/<\/div>|<br\s*\/?>|<\/p>/).map(plain).filter(Boolean);
  const clock = /^(?:às |pelas )?(\d{1,2})\s*[Hh:]\s*(\d{2})?\.?$/;
  const hour = lines.map((l) => clock.exec(l)).find(Boolean), rest = lines.filter((l) => !clock.test(l) && !/^ganad/i.test(l));
  return { date: day.date, kind: day.kind, time: hour && Number(hour[1]) < 24 ? `${pad(hour[1]!)}:${hour[2] ?? "00"}` : null, parish: rest[0] ?? null, place: rest[1] ?? null, url: `${BASE}&id=${day.id}` };
}
