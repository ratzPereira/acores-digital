import { expect, it, vi } from "vitest";
import { onRequest } from "./functions/dados/[file].js";
import { FILES, JOB_IDS, JOBS } from "@acores/core";

const state = { updatedAt: "2026-12-28T13:00:00Z", jobs: {} };
const request = (file, get, method = "GET") => onRequest({
  params: { file }, request: new Request("https://example.org/dados/" + file, { method }), env: { DADOS: { get } },
});

it("o Pages deteta uma ronda em atraso sem depender de outra recolha", async () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse(state.updatedAt) + 3600001);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const get = async () => ({ json: async () => state });
    expect((await request("status.json", get, "HEAD")).headers.get("x-dados-antigos")).toBe("1");
    clock.mockReturnValue(Date.parse(state.updatedAt) + 500);
    expect((await request("status.json", get)).headers.has("x-dados-antigos")).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
  } finally { clock.mockRestore(); warn.mockRestore(); }
});

it("só lê os JSON das fontes ativas e o estado", async () => {
  const get = vi.fn(async () => null);
  for (const id of JOB_IDS) {
    const file = JOBS[id].file;
    expect(FILES[file]).toBeDefined();
    expect((await request(file, get)).status).toBe(404);
    expect(get).toHaveBeenLastCalledWith(file);
  }
  get.mockClear();
  for (const file of ["../status.json", "outra.json", "news.json", "constructor"]) {
    expect((await request(file, get)).status).toBe(404);
  }
  expect((await request("now.json", get, "PUT")).status).toBe(405);
  expect(get).not.toHaveBeenCalled();
});

it("entrega a leitura validada e não confunde uma falha com uma lista vazia", async () => {
  const get = async () => ({ json: async () => state });
  const response = await request("status.json", get);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(state);
  expect(await (await request("status.json", get, "HEAD")).text()).toBe("");
  expect((await request("warnings.json", get)).status).toBe(502);
  const error = await request("warnings.json", async () => { throw new Error("interno"); });
  expect(error.status).toBe(503);
  expect(error.headers.get("cache-control")).toBe("no-store");
  expect(await error.text()).toBe("");
});
