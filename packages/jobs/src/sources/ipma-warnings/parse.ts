import { WARNING_AREAS, ipmaTimeToUtc, islandsInArea, type Warning, type WarningArea } from "@acores/core";
import { z } from "zod";

const Raw = z.array(z.object({
  text: z.string().nullable(), awarenessTypeName: z.string(), idAreaAviso: z.string(),
  startTime: z.string(), endTime: z.string(), awarenessLevelID: z.string(),
}));
const LEVELS = ["yellow", "orange", "red"] as const;

export function parse(raw: unknown): Warning[] {
  const ours = Raw.parse(raw).filter((w) => (WARNING_AREAS as readonly string[]).includes(w.idAreaAviso));
  // O IPMA lista sempre cada grupo, mesmo a verde. Se um faltar, não sabemos: não é "sem avisos".
  for (const area of WARNING_AREAS)
    if (!ours.some((w) => w.idAreaAviso === area)) throw new Error(`a resposta do IPMA não traz o grupo ${area}`);

  return ours.filter((w) => w.awarenessLevelID !== "green").map((w) => {
    const level = LEVELS.find((l) => l === w.awarenessLevelID);
    if (!level) throw new Error(`nível de aviso desconhecido: ${w.awarenessLevelID}`);
    const area = w.idAreaAviso as WarningArea;
    return {
      area, islands: islandsInArea(area), type: w.awarenessTypeName, level, text: w.text ?? "",
      start: ipmaTimeToUtc(w.startTime), end: ipmaTimeToUtc(w.endTime),
    };
  });
}
