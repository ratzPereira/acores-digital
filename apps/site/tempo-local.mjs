import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const runner = fileURLToPath(new URL("../../packages/jobs/src/run.ts", import.meta.url));

/** Só no astro dev. O programa de recolha decide quais dos JSON já precisam de atualização. */
export const tempoLocal = () => ({
  name: "tempo-local",
  hooks: {
    "astro:server:setup": ({ server, logger }) => {
      if (!server.httpServer || process.env.CI || process.env.PUBLIC_DADOS_URL || server.config.env.PUBLIC_DADOS_URL) return;
      const refresh = () => {
        execFile(process.execPath, [runner, "--tempo-local"], { windowsHide: true, timeout: 120_000 }, (error, stdout, stderr) => {
          if (stderr.trim() || error) logger.error(stderr.trim() || error.message);
          if (stdout) logger.info(stdout.trim());
        });
      };
      refresh();
      const timer = setInterval(refresh, 30 * 60_000);
      server.httpServer.once("close", () => clearInterval(timer));
    },
  },
});
