/** Um sismo sentido, igual no painel da ilha e na página de todos. */
import { LOCALE, tr } from "@acores/core/lang";
import type { Felt } from "@acores/core";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { spelledOut, strength } from "@acores/core/useful";
import { decimal, el } from "./dom.ts";

export type File<T> = { fetchedAt: string; staleAfter: string; data: T[] };
/** "14:20", ou "14:20 de 24 de dezembro" quando não foi hoje. */
export const clock = (at: string, now: number) => { const day = new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, day: "numeric", month: "long" }), d = day.format(new Date(at)); return azoresTime(at) + (d === day.format(now) ? "" : tr(` de ${d}`, ` on ${d}`)); };
export const collected = (f: File<unknown>, now: number) =>
  now > Date.parse(f.staleAfter) ? tr(`dados das ${clock(f.fetchedAt, now)}, pode ter mudado`, `data from ${clock(f.fetchedAt, now)}, may have changed`) : tr(`recolhido às ${clock(f.fetchedAt, now)}`, `collected at ${clock(f.fetchedAt, now)}`);

/** O que as pessoas perguntam depois de um abanão: sentiu-se onde e com que força. */
export function feltItem(f: Felt): HTMLElement {
  const s = strength(f.intensity);
  const when = new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return el("li", {},
    s && el("i", { class: "forca", "aria-hidden": "true" }, ...Array.from({ length: 8 }, (_, i) => el("b", i < s.grade ? { class: "cheio", style: `--k:${i}` } : {}))),
    el("strong", {}, s ? s.word : tr("Sentido", "Felt")),
    el("time", { datetime: f.time }, when.format(new Date(f.time))),
    el("span", {}, `${f.magnitude === null ? "" : `Magnitude ${decimal(f.magnitude)}, `}${f.epicentre ? spelledOut(f.epicentre) : ""}`));
}
