/** Serve apps/site/dist tal como a Cloudflare Pages. O `astro preview` só deixa haver um de cada vez; assim as variantes dos testes correm ao mesmo tempo. */
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../apps/site/dist/", import.meta.url)), port = Number(process.argv[2]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ics": "text/calendar" };
const file = (p) => { try { const s = statSync(p); return s.isFile() ? p : s.isDirectory() ? file(join(p, "index.html")) : null; } catch { return null; } };
createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([\\/]|\.\.)+/, ""), found = file(join(root, path));
  res.writeHead(found ? 200 : 404, { "content-type": TYPES[extname(found ?? ".html")] ?? "application/octet-stream" });
  createReadStream(found ?? join(root, "404.html")).pipe(res);
}).listen(port, "127.0.0.1");
