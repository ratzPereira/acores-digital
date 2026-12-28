import { execFile } from "node:child_process";
import { EventEmitter } from "node:events";
import { afterEach, expect, it, vi } from "vitest";
import { tempoLocal } from "./tempo-local.mjs";

vi.mock("node:child_process", () => ({ execFile: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function start(url = "") {
  const httpServer = new EventEmitter();
  tempoLocal().hooks["astro:server:setup"]({ server: { httpServer, config: { env: { PUBLIC_DADOS_URL: url } } } });
  return httpServer;
}

it("recolhe o tempo local ao arrancar e a cada meia hora até fechar o servidor", () => {
  vi.useFakeTimers();
  vi.stubEnv("CI", "").stubEnv("PUBLIC_DADOS_URL", "");
  const server = start();
  expect(execFile).toHaveBeenCalledWith(process.execPath, [expect.stringMatching(/run\.ts$/), "--tempo-local"], expect.any(Object), expect.any(Function));
  vi.advanceTimersByTime(30 * 60_000);
  expect(execFile).toHaveBeenCalledTimes(2);
  server.emit("close");
  vi.advanceTimersByTime(30 * 60_000);
  expect(execFile).toHaveBeenCalledTimes(2);
});

it("não recolhe no CI ou com dados remotos", () => {
  vi.useFakeTimers();
  vi.stubEnv("CI", "").stubEnv("PUBLIC_DADOS_URL", "");
  start("https://dados.example.org");
  vi.stubEnv("CI", "true");
  start();
  vi.advanceTimersByTime(30 * 60_000);
  expect(execFile).not.toHaveBeenCalled();
});
