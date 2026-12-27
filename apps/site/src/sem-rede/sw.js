/* O que faz o site abrir sem rede. A lista é preenchida na construção (sem-rede.mjs). Só guarda ficheiros do próprio site e os nossos dados. */
const VERSION = "__VERSAO__", PAGES = "__PAGINAS__", CODE = "__CODIGO__", IMAGES = "__IMAGENS__", DATA_URL = "__DADOS__";
const SITE = `site-${VERSION}`, DATA = "dados";
const DATA_BASE = new URL(DATA_URL + "/", location.origin).href;
const DATA_FILES = ["now", "warnings", "hours", "sea", "forecast", "quakes", "felt", "trails", "status"].map((f) => `${DATA_BASE}${f}.json`);

// uma resposta que passou por um redirecionamento não pode servir para abrir uma página
const clean = (r) => (r.redirected ? new Response(r.body, { status: r.status, headers: r.headers }) : r);
const keep = async (cache, url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(url); await (await caches.open(cache)).put(url, clean(r)); };

self.addEventListener("install", (e) => e.waitUntil((async () => {
  await Promise.all([...PAGES, ...CODE].map((u) => keep(SITE, u)));
  // sem isto o site também abre: quem poupa dados guarda só as fotografias que for vendo
  await Promise.allSettled([...DATA_FILES.map((u) => keep(DATA, u)), ...(navigator.connection?.saveData ? [] : IMAGES.map((u) => keep(SITE, u)))]);
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter((k) => k !== SITE && k !== DATA).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

/** Vai à rede; se falhar, ou demorar e houver uma cópia, dá a cópia. */
async function networkFirst(req, cache, key, find, ms) {
  const net = fetch(req).then(async (r) => { if (r.ok) await (await caches.open(cache)).put(key, clean(r.clone())); return r; });
  net.catch(() => {});
  const slow = new Promise((done) => setTimeout(done, ms, null));
  const first = await Promise.race([net.catch(() => null), slow]);
  if (first && first.status < 500) return first;
  return (await find()) ?? net;
}
/** Diz à página que isto é uma cópia, para ela o dizer às pessoas. */
const marked = async (r) => { if (!r) return null; const headers = new Headers(r.headers); headers.set("x-guardado", "1"); return new Response(await r.blob(), { status: r.status, headers }); };

const bare = (path) => path.replace(/(\/index)?(\.html)?\/?$/, "") || "/";
/** Uma página que nunca se abriu: as ilhas, as praias e os trilhos montam-se todos a partir do mapa. */
async function savedPage(path) {
  const en = /^\/en(\/|$)/.test(path), home = en && PAGES.includes("/en") ? "/en" : "/", rest = en ? path.slice(3) : path;
  return (await caches.match(path)) ?? (await caches.match(/^\/util(\/|$)/.test(rest) ? `${en ? "/en" : ""}/util` : home)) ?? caches.match("/");
}

self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET") return;
  if (url.href.startsWith(DATA_BASE) && url.pathname.endsWith(".json")) {
    const key = url.origin + url.pathname;
    return e.respondWith(networkFirst(request, DATA, key, async () => marked(await caches.match(key)), 8000));
  }
  if (url.origin !== location.origin) return;
  if (request.mode === "navigate") {
    const path = bare(url.pathname);
    return e.respondWith(networkFirst(request, SITE, path, () => savedPage(path), 5000));
  }
  // a fotografia aérea ao pormenor (ilhas/<ilha>/…) ocupa dezenas de megabytes: só com rede
  if (/^\/(_astro|trilhos|paragens)\/|^\/ilhas\/[^/]+$|^\/icone/.test(url.pathname))
    e.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit ?? fetch(request).then(async (r) => { if (r.ok) await (await caches.open(SITE)).put(request, r.clone()); return r; })));
});
