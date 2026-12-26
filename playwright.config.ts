import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e", fullyParallel: true, workers: 3, timeout: 20_000, reporter: "list",
  // SEM_GPU=1 repete os testes como num computador sem placa gráfica, que é o caso do CI.
  use: { baseURL: "http://127.0.0.1:4329", channel: "chrome", launchOptions: { args: process.env.SEM_GPU ? ["--disable-gpu"] : [] }, timezoneId: "America/Toronto", locale: "pt-PT" },
  // O site tem de estar construído, sem PUBLIC_DADOS_URL. Os dados são simulados em cada teste.
  webServer: { command: "node apps/site/node_modules/astro/bin/astro.mjs preview --root apps/site --host 127.0.0.1 --port 4329", url: "http://127.0.0.1:4329", reuseExistingServer: false },
});
