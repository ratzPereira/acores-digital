import { USER_AGENT } from "../lib/http.ts";

export class Parar extends Error {}
export function verificar(text: string) {
  if (/cf-chl-|<title>\s*just a moment|verify you are human|verifique que é humano|captcha/i.test(text))
    throw new Parar("Desafio de verificação humana");
}

async function obter(url: URL, robots = false) {
  const r = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(25000), redirect: "manual" });
  if ([401,403,429].includes(r.status)) throw new Parar(url.host + " recusou o acesso, HTTP " + r.status);
  if (robots && r.status === 404) return null;
  if (robots && r.status === 301 && url.host === "diariodarepublica.pt" && r.headers.get("location") === "https://diariodarepublica.pt/dr/error")
    return obter(new URL("https://diariodarepublica.pt/dr/error"));
  if (!r.ok) throw new Error(url.host + " HTTP " + r.status);
  return r;
}

export async function verificarPolitica(url: URL) {
  const r = await obter(new URL("/robots.txt", url), true);
  if (!r) return;
  const policy = await r.text();
  verificar(policy);
  // Conservador. Um padrão novo ou ambíguo exige rever a fonte.
  for (const [,rule] of policy.matchAll(/^[ \t]*disallow:[ \t]*([^\s#]+)/gim))
    if (rule && (rule.includes("*") || url.pathname.startsWith(rule.replace(/\$$/,""))))
      throw new Parar("Rever robots.txt de " + url.host);
}

export async function html(url: string) {
  const u = new URL(url);
  await verificarPolitica(u);
  const text = await (await obter(u))!.text();
  verificar(text);
  return text;
}

export async function pdf(url: string) {
  const u = new URL(url);
  await verificarPolitica(u);
  const r = (await obter(u))!;
  const bytes = Buffer.from(await r.arrayBuffer());
  if (!bytes.subarray(0,5).equals(Buffer.from("%PDF-"))) {
    verificar(bytes.toString("utf8",0,16000));
    throw new Error("Não veio um PDF");
  }
  if (bytes.length > 10_000_000) throw new Error("PDF demasiado grande");
  return bytes;
}
