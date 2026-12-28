/** Depois de construir o site, escreve dist/sw.js com a lista do que tem de abrir sem rede. */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const semRede = () => ({ name: "sem-rede", hooks: { "astro:build:done": ({ dir }) => {
  const root = fileURLToPath(dir), all = readdirSync(root, { recursive: true }).map((f) => f.replaceAll("\\", "/"));
  const pages = all.filter((f) => /^(en\/)?(index\.html|(explorar|util|hoje|natureza|sobre|fontes|estado|privacidade|sismos|instalar)\/.*index\.html)$/.test(f)).map((f) => "/" + f.replace(/\/?index\.html$/, ""));
  const code = all.filter((f) => /^_astro\/.*\.(js|css)$/.test(f) || /^_astro\/(nautica|schibsted-grotesk-latin-wght).*\.woff2$/.test(f)).map((f) => "/" + f);
  const images = all.filter((f) => /^ilhas\/[a-z-]+-(320|640)\.avif$|^ilhas\/[a-z-]+-costa\.webp$/.test(f)).map((f) => "/" + f);
  // muda a cada publicação que mude alguma coisa: assim o que está guardado nunca fica preso a uma versão velha
  const version = createHash("sha256").update([...pages.map((p) => readFileSync(`${root}/${p}/index.html`)), ...code, ...images.map((i) => readFileSync(root + i))].join("\n")).digest("hex").slice(0, 10);
  const put = { VERSAO: version, PAGINAS: pages, CODIGO: code, IMAGENS: images, DADOS: process.env.PUBLIC_DADOS_URL || "/dados" };
  const source = readFileSync(new URL("./src/sem-rede/sw.js", import.meta.url), "utf8");
  writeFileSync(`${root}/sw.js`, Object.entries(put).reduce((s, [k, v]) => s.replace(`"__${k}__"`, () => JSON.stringify(v)), source));
} } });
