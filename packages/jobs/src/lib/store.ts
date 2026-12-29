import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AwsClient } from "aws4fetch";
import { acquireLease, lockFile } from "./lease.ts";

export type Store = {
  acquire?(): Promise<boolean>;
  /** null só quando o ficheiro não existe. Qualquer outra falha lança erro. */
  read(file: string): Promise<string | null>;
  write(file: string, body: string): Promise<void>;
};

export const diskStore = (dir: string): Store => ({
  read: (file) => readFile(join(dir, file), "utf8").catch((e: NodeJS.ErrnoException) => {
    if (e.code === "ENOENT") return null;
    throw e;
  }),
  async write(file, body) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${file}.tmp`), body);
    await rename(join(dir, `${file}.tmp`), join(dir, file));
  },
});

export function r2Store(c: { accountId: string; bucket: string; accessKeyId: string; secretAccessKey: string }): Store {
  const s3 = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region: "auto" });
  const url = (file: string) => `https://${c.accountId}.r2.cloudflarestorage.com/${c.bucket}/${file}`;
  const limit = () => AbortSignal.timeout(30_000);
  return {
    async acquire() {
      const read = await s3.fetch(url(lockFile), { signal: limit() });
      if (!read.ok && !(read.status === 404 && (await read.text()).includes("NoSuchKey")))
        throw new Error("Falha ao consultar o bloqueio no R2: " + read.status);
      const previous = read.ok ? { etag: read.headers.get("etag")!, text: await read.text() } : null;
      return acquireLease(previous, async (text, headers) => {
        const put = await s3.fetch(url(lockFile), { method: "PUT", headers, body: text, signal: limit() });
        if (put.status === 412 || put.status === 409) return false;
        if (!put.ok) throw new Error("Falha no bloqueio do R2: " + put.status);
        return true;
      });
    },
    async read(file) {
      const res = await s3.fetch(url(file), { signal: limit() });
      if (res.ok) return res.text();
      const body = await res.text();
      // Um bucket mal escrito também dá 404: isso é erro, não é ficheiro em falta.
      if (res.status === 404 && body.includes("NoSuchKey")) return null;
      throw new Error(`R2: leitura de ${file} deu ${res.status}`);
    },
    async write(file, body) {
      const res = await s3.fetch(url(file), {
        method: "PUT", body, signal: limit(),
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
      });
      if (!res.ok) throw new Error(`R2: escrita de ${file} deu ${res.status}`);
    },
  };
}
