import { describe, expect, it, vi } from "vitest";
import { JOB_IDS } from "@acores/core";
import { grace, recover } from "./recovery.ts";
import { acquireLease, lockFile } from "./lib/lease.ts";
import { isDue, type Collectors } from "./lib/runner.ts";
import { getText } from "./lib/http.ts";

const t = Date.now();
function setup(age: number) {
  const files = new Map([["status.json", JSON.stringify({ updatedAt: new Date(t-age).toISOString(), jobs: {} })]]);
  const bucket = {
    async get(k: string) {
      const body = files.get(k);
      return body == null ? null : { text: async () => body, httpEtag: JSON.stringify(body) };
    },
    async put(k: string, value: string, opts: { onlyIf?: Headers }) {
      if (opts.onlyIf?.has("if-none-match") && files.has(k)) return null;
      if (opts.onlyIf?.has("if-match") && opts.onlyIf.get("if-match") !== JSON.stringify(files.get(k))) return null;
      files.set(k,value);
      return {};
    },
  };
  const fn = vi.fn(async () => []);
  const sources = Object.fromEntries(JOB_IDS.map(id => [id, fn])) as unknown as Collectors;
  return { files, bucket, sources, fn };
}

describe("recuperação no Pages", () => {
  it("não consulta terceiros com uma ronda recente", async () => {
    const { bucket, files, fn, sources } = setup(grace - 1);
    await recover(bucket, sources, t);
    expect(fn).not.toHaveBeenCalled();
    expect(files.has(lockFile)).toBe(false);
  });
  it("só uma das 10 páginas em simultâneo consegue recolher", async () => {
    const { bucket, files, fn, sources } = setup(grace);
    await Promise.all(Array.from({ length: 10 }, () => recover(bucket, sources, t)));
    expect(fn).toHaveBeenCalledTimes(JOB_IDS.length);
    expect(files.has("warnings.json")).toBe(true);
    expect(JSON.parse(files.get("status.json")!).jobs["ipma-warnings"].consecutiveFailures).toBe(0);
  });
  it("renova um bloqueio expirado usando a versão lida", async () => {
    const put = vi.fn(async () => true);
    const old = { etag: '"versao"', text: JSON.stringify({ until: new Date(t).toISOString() }) };
    expect(await acquireLease(old, put, t-1)).toBe(false);
    expect(await acquireLease(old, put, t)).toBe(true);
    expect(put).toHaveBeenCalledExactlyOnceWith(expect.any(String), { "If-Match": old.etag });
  });
  it("preserva o último aviso se a resposta for inválida", async () => {
    const { bucket, files, sources } = setup(grace);
    files.set("warnings.json", "anterior");
    sources["ipma-warnings"] = async () => [{ level: "bad" }];
    await recover(bucket, sources, t);
    expect(files.get("warnings.json")).toBe("anterior");
    expect(JSON.parse(files.get("status.json")!).jobs["ipma-warnings"].consecutiveFailures).toBe(1);
  });
  it.each([403, 200])("uma recusa (%i) suspende as rondas seguintes", async status => {
    const { bucket, sources } = setup(grace);
    const mock = vi.fn(async () => new Response("<title>Just a moment...</title>", {status}));
    vi.stubGlobal("fetch", mock);
    try {
      sources["ipma-warnings"] = () => getText("https://example.test/avisos");
      const result = await recover(bucket, sources, t);
      expect(mock).toHaveBeenCalledTimes(1);
      expect(isDue("ipma-warnings", result!.status.jobs["ipma-warnings"], t + 86400000)).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });
});
