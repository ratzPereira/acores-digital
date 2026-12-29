const env = typeof process === "undefined" ? {} : process.env;
const contact = env.CONTACT_EMAIL?.trim();
const about = env.SITE_URL ? `${env.SITE_URL}/sobre` : "https://na-ilha.pages.dev/sobre/";
export const USER_AGENT = `AcoresDigital/1.0 (+${about}${contact ? `; ${contact}` : ""})`;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Repete só falhas passageiras. Uma recusa (4xx) respeita-se à primeira. */
export async function getText(url: string, retryMs = 2000): Promise<string> {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    try {
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
      if (res.ok) {
        const body = await res.text();
        if (/cf-chl-|<title>\s*Just a moment|verify you are human|verifique que é humano|<title>[^<]*captcha/i.test(body.slice(0, 12000)))
          throw new Refused(`Recolha suspensa: ${host} pediu verificação humana`);
        return body;
      }
      failure = `${host} respondeu ${res.status}`;
      if ([401, 403].includes(res.status)) throw new Refused("Recolha suspensa: " + failure);
      if (res.status < 500) throw new Refused(failure);
    } catch (e) {
      if (e instanceof Refused) throw e;
      failure = `${host} não respondeu (${e instanceof Error ? e.name : "erro"})`;
    }
    if (attempt === 3 || typeof process === "undefined") throw new Error(failure);
    await wait(retryMs * attempt);
  }
}

class Refused extends Error {}

export const getJson = async (url: string, retryMs?: number) => parseJson(await getText(url, retryMs), new URL(url).host);

export function parseJson(body: string, host: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`${host} não devolveu JSON`);
  }
}
