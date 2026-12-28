import { FILES, JOB_IDS, JOBS } from "@acores/core";

// O bucket é privado. Só os ficheiros das fontes ativas e o estado podem sair.
const allowed = new Set(["status.json", ...JOB_IDS.map(id => JOBS[id].file)]);
const unavailable = status => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, params, env }) {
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
    return new Response(request.method === "HEAD" ? null : JSON.stringify(body.data), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
    });
  } catch {
    // O site pode usar a última leitura boa quando o R2 está indisponível.
    return unavailable(503);
  }
}
