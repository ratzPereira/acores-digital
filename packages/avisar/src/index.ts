/**
 * Avisos no telemóvel. Cloudflare Worker com D1.
 * O aviso vai vazio: é só um toque. O telemóvel lê os nossos dados e escreve ele próprio a mensagem, por isso o que cada pessoa segue nunca passa por outra empresa.
 */
import { happening, isTopic } from "@acores/core/follow";
import type { TrailStatus, Warning } from "@acores/core";

type Statement = { bind(...v: unknown[]): Statement; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
export type Env = { DB: { prepare(sql: string): Statement; batch(list: Statement[]): Promise<unknown> }; CHAVE: string; CHAVE_PUBLICA: string; ORIGENS: string; DADOS: string };
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const HOUR = 3_600_000, MOST_TOPICS = 40, PER_LINK = 20;
/** No plano gratuito cada execução pode fazer 50 pedidos para fora. */
export const BATCH = 40;
/** Só os serviços de entrega dos browsers: o servidor nunca chama um endereço escolhido por quem pede. */
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function isDelivery(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try { const u = new URL(value); return u.protocol === "https:" && !u.port && !u.username && SERVICES.some((s) => s.test(u.hostname)); } catch { return false; }
}
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const text = (s: string) => new TextEncoder().encode(s);
const digest = async (s: string) => b64(await crypto.subtle.digest("SHA-256", text(s))).slice(0, 22);

/** A assinatura que os serviços de entrega pedem (VAPID, RFC 8292). */
export async function signature(env: Env, endpoint: string, now: number): Promise<string> {
  const key = await crypto.subtle.importKey("jwk", JSON.parse(env.CHAVE), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const body = [{ typ: "JWT", alg: "ES256" }, { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: env.ORIGENS.split(",")[0] }].map((x) => b64(text(JSON.stringify(x)))).join(".");
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(body)))}, k=${env.CHAVE_PUBLICA}`;
}

export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const origin = req.headers.get("origin") ?? "", ours = env.ORIGENS.split(",").includes(origin);
  const reply = (status: number, body: object | null) => new Response(body && JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", vary: "Origin",
    ...(ours && { "access-control-allow-origin": origin, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" }) } });
  if (new URL(req.url).pathname !== "/seguir") return reply(404, { erro: "nao-existe" });
  if (req.method === "OPTIONS") return reply(204, null);
  if (req.method !== "POST") return reply(405, { erro: "metodo" });
  if (!ours) return reply(403, { erro: "origem" });
  if (!env.CHAVE) return reply(503, { erro: "por-configurar" });
  const raw = await req.text();
  let body: Record<string, unknown> = {};
  try { if (raw.length < 4000) body = Object(JSON.parse(raw)); } catch { /* cai na validação */ }
  const { endereco, temas } = body;
  if (!isDelivery(endereco) || !Array.isArray(temas) || temas.length > MOST_TOPICS || !temas.every(isTopic)) return reply(400, { erro: "invalido" });

  const id = await digest(endereco), wipe = env.DB.prepare("DELETE FROM segue WHERE telemovel = ?1").bind(id);
  if (!temas.length) {
    await env.DB.batch([wipe, ...["fila WHERE telemovel", "telemoveis WHERE id"].map((t) => env.DB.prepare(`DELETE FROM ${t} = ?1`).bind(id))]);
    return reply(200, { temas: [] });
  }
  const link = await digest(`${env.CHAVE}|${req.headers.get("cf-connecting-ip") ?? ""}`);
  const { results: [used] } = await env.DB.prepare("SELECT COUNT(*) AS n FROM telemoveis WHERE ligacao = ?1 AND id <> ?2").bind(link, id).all<{ n: number }>();
  if (used!.n >= PER_LINK) return reply(429, { erro: "demasiados" });
  const topics = [...new Set(temas)];
  await env.DB.batch([env.DB.prepare("INSERT INTO telemoveis (id, endereco, desde, ligacao) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id) DO UPDATE SET desde = ?3, ligacao = ?4").bind(id, endereco, now, link), wipe,
    ...topics.map((t) => env.DB.prepare("INSERT INTO segue (tema, telemovel) VALUES (?1, ?2)").bind(t, id))]);
  return reply(200, { temas: topics });
}

type File<T> = { staleAfter: string; data: T[] };
/** Compara os dados com o que já se viu e põe na fila quem segue o que é novo. */
export async function check(env: Env, now = Date.now(), get: Fetch = fetch): Promise<number> {
  const read = async <T>(name: string): Promise<T[] | null> => {
    try { const r = await get(`${env.DADOS}/${name}`), f = (await r.json()) as File<T>; return r.ok && Array.isArray(f.data) && now <= Date.parse(f.staleAfter) ? f.data : null; } catch { return null; }
  };
  const [warnings, trails] = await Promise.all([read<Warning>("warnings.json"), read<TrailStatus>("trails.json")]);
  // cada fonte tem a sua marca de início: na primeira leitura regista-se o que já lá está, sem avisar ninguém
  const { results } = await env.DB.prepare("SELECT chave FROM visto").all<{ chave: string }>(), known = new Set(results.map((r) => r.chave));
  const events = happening(warnings ?? [], trails ?? [], now), started = (k: string) => known.has(`inicio|${k.split("|")[0]}`);
  const fresh = events.filter((e) => !known.has(e.key) && started(e.key));
  const see = [...events.map((e) => e.key), ...(warnings ? ["inicio|aviso"] : []), ...(trails ? ["inicio|trilho"] : [])];
  await env.DB.batch([
    ...fresh.flatMap((e) => e.topics).map((t) => env.DB.prepare("INSERT INTO fila (telemovel, desde) SELECT telemovel, ?2 FROM segue WHERE tema = ?1 ON CONFLICT (telemovel) DO UPDATE SET desde = ?2, tentativas = 0").bind(t, now)),
    ...see.map((k) => env.DB.prepare("INSERT INTO visto (chave, quando) VALUES (?1, ?2) ON CONFLICT (chave) DO UPDATE SET quando = ?2").bind(k, now)),
    // meio dia sem aparecer: se voltar, já é outro. Só se esquece o que se conseguiu ler.
    ...(warnings ? [env.DB.prepare("DELETE FROM visto WHERE chave LIKE 'aviso|%' AND quando < ?1").bind(now - 12 * HOUR)] : []),
    ...(trails ? [env.DB.prepare("DELETE FROM visto WHERE chave LIKE 'trilho|%' AND quando < ?1").bind(now - 12 * HOUR)] : []),
    env.DB.prepare("UPDATE telemoveis SET ligacao = NULL WHERE desde < ?1").bind(now - HOUR),
  ]);
  return fresh.length;
}

/** Envia uma parte da fila. Um telemóvel que já não existe é apagado; uma falha passageira tenta-se três vezes. */
export async function deliver(env: Env, now = Date.now(), send: Fetch = fetch): Promise<number> {
  const { results } = await env.DB.prepare("SELECT f.telemovel AS id, t.endereco, f.tentativas FROM fila f JOIN telemoveis t ON t.id = f.telemovel ORDER BY f.desde LIMIT ?1").bind(BATCH).all<{ id: string; endereco: string; tentativas: number }>();
  if (!results.length) return 0;
  const drop = (table: string, id: string) => env.DB.prepare(`DELETE FROM ${table} = ?1`).bind(id);
  const after = await Promise.all(results.map(async ({ id, endereco, tentativas }) => {
    const status = await send(endereco, { method: "POST", headers: { authorization: await signature(env, endereco, now), ttl: "21600", urgency: "high", topic: "na-ilha" } }).then((r) => r.status, () => 0);
    if (status === 404 || status === 410) return [drop("segue WHERE telemovel", id), drop("fila WHERE telemovel", id), drop("telemoveis WHERE id", id)];
    if ((status >= 200 && status < 300) || tentativas >= 2) return [drop("fila WHERE telemovel", id)];
    return [env.DB.prepare("UPDATE fila SET tentativas = tentativas + 1, desde = ?2 WHERE telemovel = ?1").bind(id, now)];
  }));
  await env.DB.batch(after.flat());
  return results.length;
}

export default {
  fetch: (req: Request, env: Env) => handle(req, env).catch(() => new Response('{"erro":"servidor"}', { status: 503, headers: { "content-type": "application/json" } })),
  async scheduled(event: { scheduledTime: number }, env: Env) {
    if (!env.CHAVE) return;
    if (new Date(event.scheduledTime).getUTCMinutes() % 5 === 0) await check(env);
    await deliver(env);
  },
};
