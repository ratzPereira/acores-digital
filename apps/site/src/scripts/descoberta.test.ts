import { expect, test } from "vitest";
import { ISLAND_IDS } from "@acores/core/islands";
import type { Hours, Warning, TrailStatus } from "@acores/core";
import { discoveries } from "../data/descobertas";
import { chooseStory, canVisit } from "./descoberta";

test("as nove ilhas têm história todos os meses e as 18 descobertas aparecem ao longo do ano", () => {
  const seen = new Set<string>();
  for (const id of ISLAND_IDS) {
    const pair = discoveries.filter(d => d.place.island === id);
    for (let month = 1; month <= 12; month++) {
      const chosen = chooseStory(pair, month, new Set())!;
      expect(chosen.place.island).toBe(id);
      seen.add(chosen.key);
      const seasonal = pair.find(d => d.months.includes(month));
      if (seasonal) expect(chosen).toBe(seasonal);
      else expect(chosen.months).toEqual([]);
      const alternative = chooseStory(pair, month, new Set([chosen.key]))!;
      if (pair.every(d => !d.months.length || d.months.includes(month))) expect(alternative).not.toBe(chosen);
      else expect(alternative).toBe(chosen);
    }
  }
  expect(seen.size).toBe(18);
});

const now = Date.parse("2026-12-28T12:00:00Z");
const iso = (m: number) => new Date(now + m * 60_000).toISOString();
const file = <T>(data: T[]) => ({ fetchedAt: iso(-10), staleAfter: iso(60), data });
const readings = {
  hours: file<Hours>([{ island:"santa-maria", sun:[{sunrise:iso(-90),sunset:iso(225)}],
    hours: [0,60,120].map(m => ({time:iso(m),temp:16,rain:0,gust:20,wind:12,windDirDeg:0,cloud:40,uv:1,code:2})) }]),
  warnings: file<Warning>([]), trails: file<TrailStatus>([]),
};
const walk = { codigo:"PR05SMA", minutos:180 };

test("a ligação ao percurso requer leituras válidas e luz para o terminar", () => {
  const link = (data: Parameters<typeof canVisit>[0]) => canVisit(data,"santa-maria",now,walk);
  expect(link(readings)).toBe(true);
  for (const key of ["hours", "warnings", "trails"] as const) {
    expect(link({...readings, [key]:null})).toBe(false);
    expect(link({...readings, [key]:{...readings[key], staleAfter:iso(-1)}})).toBe(false);
  }
  for (const state of ["parcial", "fechado", "manutencao"] as const) {
    expect(link({...readings, trails:file([{code:walk.codigo, state, note:null}])})).toBe(false);
  }
  const h = readings.hours.data[0]!;
  expect(link({...readings,hours:file([{...h,hours:[h.hours[0]!,h.hours[2]!]}])})).toBe(false);
  expect(link({...readings,hours:file([{...h,sun:[{sunrise:iso(-90),sunset:iso(170)}]}])})).toBe(false);
  expect(link({...readings,hours:file([{...h,hours:h.hours.map(v=>({...v,rain:1}))}])})).toBe(false);
  const warning: Warning = {area:"AOR",islands:["santa-maria","sao-miguel"],type:"Vento",level:"yellow",start:iso(30),end:iso(50),text:""};
  expect(link({...readings,warnings:file([warning])})).toBe(false);
});
