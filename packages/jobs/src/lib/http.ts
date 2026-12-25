const contact = process.env.CONTACT_EMAIL?.trim();
const about = process.env.SITE_URL ? `${process.env.SITE_URL}/sobre` : "https://github.com/ratzPereira/acores-digital";
export const USER_AGENT = `AcoresDigital/1.0 (+${about}${contact ? `; ${contact}` : ""})`;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Repete só falhas passageiras. Uma recusa (4xx) respeita-se à primeira. */
export async function getJson(url: string, retryMs = 2000): Promise<unknown> {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    try {
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
      if (res.ok) return parseJson(await res.text(), host);
      failure = `${host} respondeu ${res.status}`;
      if (res.status < 500) throw new Refused(failure);
    } catch (e) {
      if (e instanceof Refused || e instanceof NotJson) throw e;
      failure = `${host} não respondeu (${e instanceof Error ? e.name : "erro"})`;
    }
    if (attempt === 3) throw new Error(failure);
    await wait(retryMs * attempt);
  }
}

class Refused extends Error {}
class NotJson extends Error {}

export function parseJson(body: string, host: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new NotJson(`${host} não devolveu JSON`);
  }
}
