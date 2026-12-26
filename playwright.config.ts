import { defineConfig } from "@playwright/test";

// portas diferentes, para as duas variantes poderem correr ao mesmo tempo
const port = process.env.SEM_GPU ? 4330 : 4329;

export default defineConfig({
  testDir: "e2e", outputDir: `test-results/${port}`, fullyParallel: true, workers: 3, timeout: 20_000, reporter: "list",
  // SEM_GPU=1 repete os testes como num computador sem placa gráfica, que é o caso do CI.
  use: { baseURL: `http://127.0.0.1:${port}`, channel: "chrome", launchOptions: { args: process.env.SEM_GPU ? ["--disable-gpu"] : [] }, timezoneId: "America/Toronto", locale: "pt-PT" },
  // O site tem de estar construído, sem PUBLIC_DADOS_URL. Os dados são simulados em cada teste.
  webServer: { command: `node apps/site/node_modules/astro/bin/astro.mjs preview --root apps/site --host 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: false },
});
