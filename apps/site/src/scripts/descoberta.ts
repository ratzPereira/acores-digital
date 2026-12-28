import type { Hours, TrailStatus, Warning } from "@acores/core";
import type { IslandId } from "@acores/core/islands";
import { daylightFor, trailState, walkWeather } from "@acores/core/trails";
import { warningsFor } from "@acores/core/view";
import type { File } from "./sentidos";

type Story = { key: string; months: number[] };

/** A época tem prioridade. Para duas histórias permanentes, a escolha é estável ao longo do mês. */
export function chooseStory<T extends Story>(pair: T[], month: number, repeated: Set<string>) {
  const available = pair.filter(s => !s.months.length || s.months.includes(month));
  const other = available.filter(s => !repeated.has(s.key));
  const options = other.length ? other : available;
  if (!options.length) return undefined;
  return options.find(s => s.months.length) ?? options[month % options.length];
}

type Readings = { hours: File<Hours> | null; warnings: File<Warning> | null; trails: File<TrailStatus> | null };
type Walk = { codigo: string; minutos?: number };

/** A história é editorial. Só a ligação a uma saída depende das leituras atuais. */
export function canVisit(data: Readings, id: IslandId, now: number, trail?: Walk) {
  const recent = (f: File<unknown> | null) => !!f && Date.parse(f.fetchedAt) <= now && now < Date.parse(f.staleAfter);
  if (!recent(data.warnings) || !recent(data.hours)) return false;
  const warnings = warningsFor(data.warnings, id, now);
  if (warnings.kind !== "nenhum" || warnings.stale) return false;
  const hours = data.hours?.data.find(h => h.island === id);
  if (!hours || daylightFor(hours.sun, now, trail?.minutos ?? 0)?.kind !== "dia") return false;
  if (!trail) return true;
  if (!trail.minutos || !recent(data.trails) || trailState(data.trails, trail.codigo, now).kind !== "livre") return false;
  const end = now + trail.minutos * 60_000;
  if (data.warnings?.data.some(w => w.islands.includes(id) && Date.parse(w.start) < end && Date.parse(w.end) > now)) return false;
  const step = 3_600_000;
  const interval = hours.hours.filter(h => Date.parse(h.time) + step > now && Date.parse(h.time) < end);
  if (interval.some((h, i) => i > 0 && Date.parse(h.time) !== Date.parse(interval[i - 1]!.time) + step)) return false;
  const walk = walkWeather(interval, now, trail.minutos);
  return !!walk && !walk.storm && !walk.rainAt && walk.gust < 50;
}
