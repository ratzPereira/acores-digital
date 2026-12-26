import { FEASTS, addDays, dateOf, inTown } from "@acores/core/calendar";
import { ISLANDS } from "@acores/core/islands";
import type { APIRoute } from "astro";

export const getStaticPaths = () => ISLANDS.map((i) => ({ params: { ilha: i.id } }));
const clean = (s: string) => s.replace(/([\\;,])/g, "\\$1");
/** O formato pede linhas até 75 bytes. */
const fold = (line: string) => { let out = "", n = 0; for (const c of line) { const b = new TextEncoder().encode(c).length; if (n + b > 74) { out += "\r\n "; n = 1; } out += c; n += b; } return out; };

export const GET: APIRoute = ({ params }) => {
  const island = ISLANDS.find((i) => i.id === params.ilha)!, year = new Date().getUTCFullYear(), stamp = `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  const events = [year, year + 1, year + 2].flatMap((y) => FEASTS.filter((f) => !f.costuma && (f.ilhas === "todas" || f.ilhas === island.id)).map((f) => {
    const day = dateOf(f.quando, y), what = f.tipo === "festa" ? "" : f.tipo === "municipal" ? ` (feriado ${inTown(f.concelho!)})` : " (feriado)";
    return ["BEGIN:VEVENT", `UID:${day}-${FEASTS.indexOf(f)}-${island.id}@na-ilha`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(day, 1).replace(/-/g, "")}`,
      `SUMMARY:${clean(f.nome + what)}`, ...(f.nota ? [`DESCRIPTION:${clean(f.nota)}`] : []), "TRANSP:TRANSPARENT", "END:VEVENT"];
  }));
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Na Ilha//Festas//PT", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${clean(`Festas e feriados, ${island.name}`)}`, ...events.flat(), "END:VCALENDAR"];
  return new Response(`${lines.map(fold).join("\r\n")}\r\n`, { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
};
