/** Um sismo sentido, igual no painel da ilha e na página de todos. */
import type { Felt } from "@acores/core";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { spelledOut, strength } from "@acores/core/useful";
import { decimal, el } from "./dom.ts";

export type File<T> = { fetchedAt: string; staleAfter: string; data: T[] };
export const collected = (f: File<unknown>, now: number) =>
  now > Date.parse(f.staleAfter) ? `dados das ${azoresTime(f.fetchedAt)}, pode ter mudado` : `recolhido às ${azoresTime(f.fetchedAt)}`;

/** O que as pessoas perguntam depois de um abanão: sentiu-se onde e com que força. */
export function feltItem(f: Felt): HTMLElement {
  const s = strength(f.intensity);
  const when = new Intl.DateTimeFormat("pt-PT", { timeZone: AZORES_TZ, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return el("li", {},
    s && el("i", { class: "forca", "aria-hidden": "true" }, ...Array.from({ length: 8 }, (_, i) => el("b", i < s.grade ? { class: "cheio", style: `--k:${i}` } : {}))),
    el("strong", {}, s ? s.word : "Sentido"),
    el("time", { datetime: f.time }, when.format(new Date(f.time))),
    el("span", {}, `${f.magnitude === null ? "" : `Magnitude ${decimal(f.magnitude)}, `}${f.epicentre ? spelledOut(f.epicentre) : ""}`));
}
