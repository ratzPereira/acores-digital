import { JOB_IDS, type JobId, type Status } from "@acores/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { syncIssues, type Tracker } from "./issues.ts";
import { runJobs, runWithLease, type Collectors } from "./runner.ts";
import type { Store } from "./store.ts";

const at = (min: number) => () => new Date(Date.UTC(2026, 11, 25, 12, min));
const fail = async () => { throw new Error("api.ipma.pt respondeu 503"); };
const good = (): Collectors => Object.fromEntries(JOB_IDS.map((id) => [id, async () => []])) as unknown as Collectors;
let files: Map<string, string>;
let store: Store;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  files = new Map();
  store = { read: async (f) => files.get(f) ?? null, write: async (f, b) => void files.set(f, b) };
});

describe("runJobs", () => {
  it("o GitHub só reserva o R2 quando há trabalho e continua a ver o estado durante uma ronda do cron", async () => {
    const options = { store, collectors: good() };
    const { status } = await runJobs({ ...options, now: at(0) });
    const acquire = vi.fn(async () => false);
    store.acquire = acquire;
    expect(await runWithLease({ ...options, now: at(24) })).toEqual({ status, ran: [] });
    expect(acquire).not.toHaveBeenCalled();
    expect(await runWithLease({ ...options, now: at(30) })).toEqual({ status, ran: [] });
    expect(acquire).toHaveBeenCalledTimes(1);
    expect(JSON.parse(files.get("status.json")!)).toEqual(status);
    acquire.mockResolvedValue(true);
    expect((await runWithLease({ ...options, now: at(31) }))?.ran).toHaveLength(5);
  });
  it("uma fonte em baixo não afeta as outras nem apaga a última versão boa", async () => {
    await runJobs({ store, collectors: good(), now: at(0) });
    const before = files.get("warnings.json");
    const { status } = await runJobs({ store, collectors: { ...good(), "ipma-warnings": fail }, now: at(30) });
    expect(files.get("warnings.json")).toBe(before);
    expect(status.jobs["ipma-warnings"]).toEqual({
      lastSuccessAt: at(0)().toISOString(), consecutiveFailures: 1,
      lastError: { at: at(30)().toISOString(), message: "api.ipma.pt respondeu 503" },
    });
    expect(status.jobs["openmeteo-now"]!.lastSuccessAt).toBe(at(30)().toISOString());
  });
  it("com tudo em baixo, publica o estado e nenhum dado", async () => {
    const down = Object.fromEntries(JOB_IDS.map((id) => [id, fail])) as unknown as Collectors;
    await runJobs({ store, collectors: down, now: at(0) });
    expect([...files.keys()]).toEqual(["status.json"]);
  });
  it("não publica o que não passa no schema", async () => {
    const bad = { ...good(), "ipma-warnings": async () => [{ level: "green" }] };
    const { status } = await runJobs({ store, collectors: bad, now: at(0) });
    expect(files.has("warnings.json")).toBe(false);
    expect(status.jobs["ipma-warnings"]!.lastError!.message).toContain("formato inesperado");
  });
  it("respeita as frequências e repete logo quem falhou", async () => {
    await runJobs({ store, collectors: { ...good(), "ipma-forecast": fail }, now: at(0) });
    expect((await runJobs({ store, collectors: good(), now: at(10) })).ran).toEqual(["ipma-forecast"]);
    expect((await runJobs({ store, collectors: good(), now: at(30) })).ran).toEqual(["ipma-warnings", "ipma-seismic", "prociv-felt", "openmeteo-now", "noaa-metar"]);
  });
  it("a ronda local respeita os intervalos e só recolhe as fontes selecionadas", async () => {
    const options = { store, collectors: good(), scheduled: ["ipma-warnings", "ipma-forecast"] as const };
    expect((await runJobs({ ...options, now: at(0) })).ran).toEqual(options.scheduled);
    expect((await runJobs({ ...options, now: at(10) })).ran).toEqual([]);
    expect((await runJobs({ ...options, now: at(30) })).ran).toEqual(["ipma-warnings"]);
  });
  it("se não consegue ler o estado, para sem escrever nada", async () => {
    await expect(runJobs({ store: { ...store, read: fail }, collectors: good() })).rejects.toThrow();
    expect(files.size).toBe(0);
  });
});

describe("issues", () => {
  const status = (id: JobId, consecutiveFailures: number): Status => ({
    updatedAt: "2026-12-25T12:00:00Z",
    jobs: { [id]: { lastSuccessAt: "2026-12-25T10:00:00Z", lastError: { at: "2026-12-25T12:00:00Z", message: "x" }, consecutiveFailures } },
  });
  const tracker = (open: { number: number; title: string }[]) =>
    ({ open: async () => open, create: vi.fn(), close: vi.fn() }) satisfies Tracker;
  const issue = { number: 7, title: "Fonte em baixo: ipma-warnings" };
  it.each([[2, [], 0, 0], [3, [], 1, 0], [9, [issue], 0, 0], [0, [issue], 0, 1], [1, [issue], 0, 0]] as const)(
    "%i falhas com %j", async (n, open, created, closed) => {
      const t = tracker([...open]);
      await syncIssues(status("ipma-warnings", n), t);
      expect([t.create.mock.calls.length, t.close.mock.calls.length]).toEqual([created, closed]);
    });
});
