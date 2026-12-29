import { execFileSync } from "node:child_process";
import { z } from "zod";
import { pdf } from "./fontes.ts";

const codes = ["QUA","LYR","ETA","PER","ORI","LEO","GEM"] as const;
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export function parseCalendar(raw: string, year: number) {
  const text = raw.replace(/\s+/g," ");
  if (!text.includes(year+" Meteor Shower Calendar") || !text.includes("maximum dates accurate only for "+year))
    throw new Error("Confirmar o ano do calendário da IMO");
  const table = text.split("Table 5. Working List of Visual Meteor Showers.").slice(1).at(-1)?.split(/Table 6 (?:\(next page\)|\.)/)[0];
  if (!table) throw new Error("Tabela de máximos ausente");
  return codes.map(code => {
    const rows = table.split(" "+code+") ");
    if (rows.length !== 2) throw new Error("Máximo ausente ou ambíguo para "+code);
    const m = rows[1]!.match(/^[A-Z][a-z]{2} \d{1,2}[–-][A-Z][a-z]{2} \d{1,2} ([A-Z][a-z]{2}) (\d{1,2}) [^()]{1,55}? \d{1,2} \d\.\d (\d{1,4})\+?(?= )/);
    if (!m) throw new Error("Confirmar formato do máximo de "+code);
    const month = String(1+months.indexOf(m[1]!)).padStart(2,"0");
    const peak = z.iso.date().parse([year,month,m[2]!.padStart(2,"0")].join("-"));
    return {code, peak, perHour:z.int().positive().parse(Number(m[3]))};
  });
}
export async function calendar(year: number) {
  const url = "https://www.imo.net/files/data/calendar/cal"+year+".pdf";
  const input = await pdf(url);
  const raw = execFileSync("python",["-X","utf8","-c","import sys,fitz; d=fitz.open(stream=sys.stdin.buffer.read(), filetype='pdf'); print(' '.join(p.get_text() for p in d))"], { input, encoding:"utf8",timeout:20000,env:{PATH:process.env.PATH, SystemRoot:process.env.SystemRoot} });
  return {year,url,data:parseCalendar(raw,year)};
}
