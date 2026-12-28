import { expect, test } from "vitest";
import { nextChange } from "./mudanca";

const start = Date.parse("2026-12-27T15:00:00Z");
const hours = [0,1,2,3].map(i => ({time:new Date(start + i * 3600000).toISOString(), rain:0, gust:15, code:2}));

test("usa as horas dos Açores e o intervalo completo de chuva", () => {
  const values = hours.map((h,i) => ({...h,rain:i===1 ? 1 : 0}));
  expect(nextChange(values,start)).toBe("Prevê-se chuva entre as 15:00 e as 16:00.");
  expect(nextChange(values.slice(0,3),start)).toBeNull();
  expect(nextChange([...values.slice(0,2),values[3]!,values[3]!],start)).toBeNull();
});

test("destaca rajadas em subida ou trovoada e omite uma previsão sem mudança", () => {
  expect(nextChange(hours,start)).toBeNull();
  expect(nextChange(hours.map((h,i)=>({...h,gust:i===2?49:20})),start)).toContain("49 km/h");
  expect(nextChange(hours.map((h,i)=>({...h,code:i===1?95:2})),start)).toContain("trovoada");
});
