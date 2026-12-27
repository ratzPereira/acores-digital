import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { happening } from "@acores/core/follow";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { BATCH, check, deliver, handle, isDelivery, signature, type Env } from "./index.ts";

const T = Date.parse("2027-01-10T12:00:00Z"), H = 3_600_000, SITE = "https://nailha.pt", iso = (h: number) => new Date(T + h * H).toISOString();
let env: Env, db: DatabaseSync, keys: CryptoKeyPair, chave = "", publica = "";
beforeAll(async () => {
  keys = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  chave = JSON.stringify(await crypto.subtle.exportKey("jwk", keys.privateKey));
  publica = Buffer.from(await crypto.subtle.exportKey("raw", keys.publicKey)).toString("base64url");
});
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../esquema.sql", import.meta.url), "utf8"));
  type S = ReturnType<Env["DB"]["prepare"]>;
  const prepare = (sql: string, v: unknown[] = []): S => ({ bind: (...x) => prepare(sql, x), all: async <R>() => ({ results: db.prepare(sql).all(...(v as string[])) as R[] }), run: async () => db.prepare(sql).run(...(v as string[])) });
  env = { DB: { prepare, batch: async (l) => { for (const s of l) await s.run(); } }, CHAVE: chave, CHAVE_PUBLICA: publica, ORIGENS: SITE, DADOS: "https://dados.x" };
});
const phone = (n: number) => `https://fcm.googleapis.com/fcm/send/${n}`;
const follow = (n: number, temas: unknown, { origin = SITE, ip = `1.1.1.${n}`, endereco = phone(n) as unknown } = {}) =>
  handle(new Request("https://x/seguir", { method: "POST", headers: { origin, "cf-connecting-ip": ip }, body: JSON.stringify({ endereco, temas }) }), env, T);
const warning = (level: string, area = "ACE", islands = ["terceira", "faial"]) => ({ area, islands, type: "Vento", level, text: "", start: iso(0), end: iso(10) });
const data = (warnings: object[] | null, closed: string[] | null = [], stale = 200) => async (url: string) => {
  const d = url.endsWith("warnings.json") ? warnings : closed?.map((code) => ({ code, state: "fechado", note: null })) ?? null;
  return d ? Response.json({ staleAfter: iso(stale), data: d }) : new Response("", { status: 500 });
};
const queue = () => db.prepare("SELECT endereco FROM fila JOIN telemoveis ON id = telemovel ORDER BY endereco").all().map((r) => String(r.endereco).split("/").pop());

it("só avisa do que é novo, e só quem segue essa ilha e essa gravidade", async () => {
  await follow(1, ["aviso/terceira"]); await follow(2, ["aviso/terceira", "amarelo/terceira"]); await follow(3, ["aviso/corvo"]);
  await check(env, T, data([warning("yellow")])); // primeira leitura: já lá estava
  expect(queue()).toEqual([]);
  await check(env, T, data([warning("yellow"), warning("orange")]));
  expect(queue()).toEqual(["1", "2"]);
  db.exec("DELETE FROM fila");
  await check(env, T + H, data([{ ...warning("orange"), end: iso(20) }])); // prolongado: é o mesmo
  expect(queue()).toEqual([]);
});
it("um aviso amarelo só chega a quem os pediu", async () => {
  await follow(1, ["aviso/terceira"]); await follow(2, ["amarelo/terceira"]);
  await check(env, T, data([])); await check(env, T, data([warning("yellow")]));
  expect(queue()).toEqual(["2"]);
});
it("o mesmo aviso, passado meio dia, volta a contar; uma falha na leitura não apaga nada", async () => {
  await follow(1, ["aviso/faial"]);
  await check(env, T, data([])); await check(env, T, data([warning("red")])); db.exec("DELETE FROM fila");
  await check(env, T + 14 * H, data(null)); expect(db.prepare("SELECT COUNT(*) n FROM visto WHERE chave LIKE 'aviso|%'").get()).toEqual({ n: 1 });
  await check(env, T + 14 * H, data([])); await check(env, T + 15 * H, data([{ ...warning("red"), end: iso(30) }]));
  expect(queue()).toEqual(["1"]);
});
it("não avisa com dados velhos", async () => {
  await follow(1, ["aviso/faial"]); await check(env, T, data([])); await check(env, T, data([warning("red")], [], -1));
  expect(queue()).toEqual([]);
});
it("avisa quando fecha um trilho seguido, mesmo que os avisos do tempo falhem", async () => {
  await follow(1, ["trilho/PRC01TER"]); await follow(2, ["trilho/PRC02TER"]);
  await check(env, T, data(null, ["PRC02TER"])); await check(env, T, data(null, ["PRC02TER", "PRC01TER"]));
  expect(queue()).toEqual(["1"]);
});
it("entrega, apaga quem já não existe e desiste à terceira falha", async () => {
  for (const n of [1, 2, 3]) await follow(n, ["aviso/faial"]);
  await check(env, T, data([])); await check(env, T, data([warning("orange")]));
  const send = async (url: string) => new Response(null, { status: { "1": 201, "2": 410, "3": 500 }[url.split("/").pop()!]! });
  await deliver(env, T, send); expect(queue()).toEqual(["3"]);
  expect(db.prepare("SELECT COUNT(*) n FROM telemoveis").get()).toEqual({ n: 2 });
  await deliver(env, T, send); await deliver(env, T, send); expect(queue()).toEqual([]);
});
it("a fila esvazia-se aos poucos", async () => {
  for (let n = 0; n < BATCH + 5; n++) await follow(n, ["aviso/faial"]);
  await check(env, T, data([])); await check(env, T, data([warning("orange")]));
  const send = async () => new Response(null, { status: 201 });
  expect([await deliver(env, T, send), await deliver(env, T, send), await deliver(env, T, send)]).toEqual([BATCH, 5, 0]);
});
it("a assinatura confere com a chave pública e só vale para aquele serviço", async () => {
  const s = await signature(env, phone(1), T), [, head, body, sig] = /t=([^.]+)\.([^.]+)\.([^,]+), k=/.exec(s)!;
  expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.publicKey, Buffer.from(sig!, "base64url"), new TextEncoder().encode(`${head}.${body}`))).toBe(true);
  expect(JSON.parse(Buffer.from(body!, "base64url").toString())).toEqual({ aud: "https://fcm.googleapis.com", exp: T / 1000 + 43200, sub: SITE });
  expect(s.endsWith(publica)).toBe(true);
});
it("recusa endereços, temas e origens que não conhece", async () => {
  for (const u of ["http://fcm.googleapis.com/x", "https://exemplo.pt/x", "https://fcm.googleapis.com.exemplo.pt/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "https://push.apple.com.x.pt/", 3]) expect(isDelivery(u), String(u)).toBe(false);
  expect(isDelivery("https://web.push.apple.com/abc")).toBe(true);
  for (const t of ["tudo", ["aviso/madeira"], ["aviso/terceira/x"], ["trilho/x"], Array(41).fill("aviso/faial")]) expect((await follow(1, t)).status).toBe(400);
  expect((await follow(1, ["aviso/faial"], { origin: "https://outro.pt" })).status).toBe(403);
});
it("deixar de seguir tudo apaga o telemóvel", async () => {
  await follow(1, ["aviso/faial"]); await follow(1, []);
  for (const t of ["telemoveis", "segue"]) expect(db.prepare(`SELECT COUNT(*) n FROM ${t}`).get()).toEqual({ n: 0 });
});
it("uma só ligação não enche a base de dados, e o código dela desaparece", async () => {
  for (let n = 0; n < 20; n++) expect((await follow(n, ["aviso/faial"], { ip: "9.9.9.9" })).status).toBe(200);
  expect((await follow(99, ["aviso/faial"], { ip: "9.9.9.9" })).status).toBe(429);
  await check(env, T + 2 * H, data([]));
  expect(db.prepare("SELECT COUNT(ligacao) n FROM telemoveis").get()).toEqual({ n: 0 });
});
it("um aviso que já acabou não conta", () => expect(happening([{ ...warning("red"), end: iso(-1) } as never], [], T)).toEqual([]));
