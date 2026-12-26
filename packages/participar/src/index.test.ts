import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { current, shownAs, type Reports } from "@acores/core/reports";
import { beforeEach, expect, it } from "vitest";
import { handle, network, purge, type Env } from "./index.ts";

const T = Date.parse("2026-07-10T14:00:00Z"), H = 3_600_000, SITE = "https://nailha.pt";
let env: Env, db: DatabaseSync;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../esquema.sql", import.meta.url), "utf8"));
  const prepare = (sql: string, v: unknown[] = []): ReturnType<Env["DB"]["prepare"]> => ({
    bind: (...x) => prepare(sql, x),
    all: async <R>() => ({ results: db.prepare(sql).all(...(v as string[])) as R[] }),
    run: async () => db.prepare(sql).run(...(v as string[])),
  });
  env = { DB: { prepare }, SEGREDO: "teste", ORIGENS: SITE };
});
const who = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const post = (body: object, { now = T, ip = "1.1.1.1", origin = SITE } = {}) => handle(new Request("https://x/relatos", {
  method: "POST", headers: { origin, "cf-connecting-ip": ip }, body: JSON.stringify({ praia: "faial/porto-pim", tipo: "caravelas", valor: "muitas", quem: who(1), ...body }) }), env, now);
const get = async (now = T) => (await (await handle(new Request("https://x/relatos"), env, now)).json()) as Reports;

it("sem relatos não há nada, e isso não é 'sem caravelas'", async () => expect((await get()).praias).toEqual({}));
it("conta pessoas diferentes e a mesma pessoa só uma vez, com a última resposta", async () => {
  await post({}); await post({ quem: who(2) }, { ip: "2.2.2.2" });
  await post({ valor: "algumas" }, { now: T + 60_000 });
  const got = (await get(T + 60_000)).praias["faial/porto-pim"]!.caravelas!;
  expect(current(got, "caravelas", T + 60_000)).toEqual([{ valor: "muitas", pessoas: 1, ultimo: new Date(T).toISOString() }, { valor: "algumas", pessoas: 1, ultimo: new Date(T + 60_000).toISOString() }]);
});
it("deixa retirar o que se disse", async () => { await post({}); await post({ valor: null }); expect((await get()).praias).toEqual({}); });
it("cada resposta caduca no seu prazo e ao fim de um dia é apagada", async () => {
  await post({}); await post({ tipo: "bandeira", valor: "verde" });
  expect(Object.keys((await get(T + 4 * H)).praias["faial/porto-pim"]!)).toEqual(["caravelas"]);
  expect((await get(T + 6 * H)).praias).toEqual({});
  await purge(env, T + 25 * H);
  expect(db.prepare("SELECT COUNT(*) AS n FROM relatos").get()).toEqual({ n: 0 });
});
it("recusa praias, respostas e origens que não conhece", async () => {
  for (const bad of [{ praia: "terceira/porto-pim" }, { valor: "imensas" }, { tipo: "constructor" }, { tipo: "constructor", valor: null }, { quem: "eu" }]) expect((await post(bad)).status, JSON.stringify(bad)).toBe(400);
  expect((await post({}, { origin: "https://outro.pt" })).status).toBe(403);
  expect((await handle(new Request("https://x/relatos", { method: "POST", headers: { origin: SITE }, body: "{" }), env, T)).status).toBe(400);
  env.SEGREDO = "";
  expect((await post({})).status).toBe(503);
});
it("uma só ligação não consegue fabricar uma multidão", async () => {
  const codes = [];
  for (let i = 1; i <= 5; i++) codes.push((await post({ quem: who(i) })).status);
  expect(codes).toEqual([200, 200, 200, 429, 429]);
  expect((await post({ quem: who(9) }, { ip: "9.9.9.9" })).status).toBe(200);
});
it("não guarda o endereço nem o identificador de quem responde", async () => {
  await post({});
  const row = JSON.stringify(db.prepare("SELECT * FROM relatos").all());
  expect(row).not.toContain("1.1.1.1");
  expect(row).not.toContain(who(1));
});
it("em IPv6 conta a rede da casa", () => {
  expect(network("2001:0db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2");
  expect(network("2001:db8::1")).toBe("2001:db8:0:0");
  expect(network("1.2.3.4")).toBe("1.2.3.4");
});
it("diz as coisas no número certo", () => {
  const one = { valor: "nenhuma", pessoas: 1, ultimo: "" };
  expect([shownAs("caravelas", one), shownAs("caravelas", { ...one, pessoas: 2 })]).toEqual(["Não viu caravelas", "Não viram caravelas"]);
});
