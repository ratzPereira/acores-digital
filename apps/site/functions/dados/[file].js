import { FILES, JOB_IDS, JOBS } from "@acores/core";
import { grace, recover } from "../../../../packages/jobs/src/recovery.ts";

// O bucket é privado. Só os ficheiros das fontes ativas e o estado podem sair.
const allowed = new Set(["status.json", ...JOB_IDS.map(id => JOBS[id].file)]);
const unavailable = status => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, params, env, waitUntil }) {
  const file = params.file;
  if (!allowed.has(file)) return unavailable(404);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  try {
    const object = await env.DADOS.get(file);
    if (!object) return unavailable(404);
    const body = FILES[file].safeParse(await object.json());
    if (!body.success) return unavailable(502);
    // O relógio do Pages continua a detetar atrasos mesmo quando a recolha parou.
    const now = Date.now(), headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" };
    // O pedido continua a receber o último ficheiro validado, sem esperar por terceiros.
    const fetched = file === "status.json" ? body.data.updatedAt : body.data.fetchedAt;
    if (now - Date.parse(fetched) >= grace && env.RECUPERAR_DADOS === "true"
        && new URL(request.url).hostname === "na-ilha.pages.dev") {
      waitUntil(recover(env.DADOS).catch(() => console.error("Falhou a recuperação agendada no Pages")));
    }
    const late = file === "status.json"
      ? now - Date.parse(body.data.updatedAt) > 60 * 60_000
      : now >= Date.parse(body.data.staleAfter) || now < Date.parse(body.data.fetchedAt);
    if (late) {
      headers["X-Dados-Antigos"] = "1";
      if (file === "status.json" || file === "warnings.json") console.warn("Leitura por confirmar", file, body.data.updatedAt ?? body.data.fetchedAt);
    }
    return new Response(request.method === "HEAD" ? null : JSON.stringify(body.data), {
      headers,
    });
  } catch {
    // O site pode usar a última leitura boa quando o R2 está indisponível.
    return unavailable(503);
  }
}
