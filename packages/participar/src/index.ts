/**
 * A participação: quem está na praia diz o que vê. Cloudflare Worker com D1.
 * Não guarda nomes, endereços IP nem localização: só dois códigos cifrados, apagados com o resto ao fim de 24 horas.
 */
import { KINDS, REPORTS, isAnswer, type ReportKind, type Reports } from "@acores/core/reports";
import beaches from "../../../apps/site/src/data/praias.json" with { type: "json" };

type Statement = { bind(...v: unknown[]): Statement; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
export type Env = { DB: { prepare(sql: string): Statement }; SEGREDO: string; ORIGENS: string };
type Row = { praia: string; tipo: ReportKind; valor: string; pessoas: number; ultimo: number };

const HOUR = 3_600_000;
/** Numa rede móvel muita gente partilha a mesma ligação, por isso o limite não é um. */
const PER_HOUR = 40, PEOPLE_PER_LINK = 3;
const known = new Set(Object.entries(beaches).flatMap(([island, list]) => list.map((b) => `${island}/${b.id}`)));

async function seal(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Em IPv6 cada casa tem uma rede inteira: conta a rede, não o endereço. */
export function network(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.split("::"), left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  const all = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map((p) => p.toLowerCase().replace(/^0+(?=.)/, "")).join(":");
}

async function read(env: Env, now: number, beach?: string): Promise<Reports> {
  const valid = KINDS.map((k) => `(tipo = '${k}' AND quando > ${now - REPORTS[k].hours * HOUR})`).join(" OR ");
  const { results } = await env.DB.prepare(
    `SELECT praia, tipo, valor, COUNT(*) AS pessoas, MAX(quando) AS ultimo FROM relatos WHERE quando > ?1 AND (${valid})${beach ? " AND praia = ?2" : ""} GROUP BY praia, tipo, valor`,
  ).bind(now - 6 * HOUR, ...(beach ? [beach] : [])).all<Row>();
  const praias: Reports["praias"] = {};
  for (const r of results) ((praias[r.praia] ??= {})[r.tipo] ??= []).push({ valor: r.valor, pessoas: r.pessoas, ultimo: new Date(r.ultimo).toISOString() });
  return { agora: new Date(now).toISOString(), praias };
}

/** A última leitura, na memória do servidor: com muita gente no site, a base de dados só é lida de 30 em 30 segundos. */
let memo: { at: number; body: Reports } | null = null;

export async function handle(req: Request, env: Env, now = Date.now(), keep = 0): Promise<Response> {
  const origin = req.headers.get("origin") ?? "", ours = env.ORIGENS.split(",").includes(origin);
  const reply = (status: number, body: unknown, cache = "no-store") => new Response(body === null ? null : JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": cache, vary: "Origin", "x-content-type-options": "nosniff",
    ...(ours ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } : {}) } });
  if (new URL(req.url).pathname !== "/relatos") return reply(404, { erro: "nao-existe" });
  if (req.method === "OPTIONS") return reply(204, null);
  if (req.method === "GET") {
    if (!memo || now - memo.at >= keep) memo = { at: now, body: await read(env, now) };
    return reply(200, memo.body, "public, max-age=30");
  }
  if (req.method !== "POST") return reply(405, { erro: "metodo" });
  if (!ours) return reply(403, { erro: "origem" });
  if (!env.SEGREDO) return reply(503, { erro: "por-configurar" }); // sem segredo os códigos seriam reversíveis

  const text = await req.text();
  let body: Record<string, unknown> = {};
  try { if (text.length < 400) body = Object(JSON.parse(text)); } catch { /* cai na validação */ }
  const { praia, tipo, valor, quem } = body;
  if (typeof praia !== "string" || !known.has(praia) || typeof quem !== "string" || !/^[0-9a-f-]{36}$/.test(quem)
    || !(valor === null ? typeof tipo === "string" && Object.hasOwn(REPORTS, tipo) : isAnswer(tipo, valor))) return reply(400, { erro: "invalido" });

  const link = network(req.headers.get("cf-connecting-ip") ?? "");
  const [pessoa, ligacao] = await Promise.all([seal(env.SEGREDO, `pessoa|${praia}|${quem}`), seal(env.SEGREDO, `ligacao|${link}`)]);
  if (valor === null) await env.DB.prepare("DELETE FROM relatos WHERE praia = ?1 AND tipo = ?2 AND pessoa = ?3").bind(praia, tipo, pessoa).run();
  else {
    const { results: [used] } = await env.DB.prepare(
      "SELECT COUNT(*) AS total, COALESCE(SUM(praia = ?3 AND tipo = ?4), 0) AS aqui FROM relatos WHERE ligacao = ?1 AND quando > ?2 AND NOT (praia = ?3 AND tipo = ?4 AND pessoa = ?5)",
    ).bind(ligacao, now - HOUR, praia, tipo, pessoa).all<{ total: number; aqui: number }>();
    if (used!.total >= PER_HOUR || used!.aqui >= PEOPLE_PER_LINK) return reply(429, { erro: "demasiados" });
    await env.DB.prepare("INSERT INTO relatos (praia, tipo, valor, quando, pessoa, ligacao) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (praia, tipo, pessoa) DO UPDATE SET valor = ?3, quando = ?4, ligacao = ?6")
      .bind(praia, tipo, valor, now, pessoa, ligacao).run();
  }
  memo = null;
  return reply(200, await read(env, now, praia));
}
export const purge = (env: Env, now = Date.now()) => env.DB.prepare("DELETE FROM relatos WHERE quando < ?1").bind(now - 24 * HOUR).run();

export default {
  fetch: (req: Request, env: Env) => handle(req, env, Date.now(), 30_000).catch(() => new Response('{"erro":"servidor"}', { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } })),
  scheduled: (_: unknown, env: Env) => purge(env),
};
