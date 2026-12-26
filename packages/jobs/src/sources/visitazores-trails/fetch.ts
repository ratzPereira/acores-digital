import { getText } from "../../lib/http.ts";
import { parseAlerts, parseGreat } from "./parse.ts";

const SITE = "https://trails.visitazores.com/pt-pt";
/** O robots.txt pede 10 segundos entre pedidos. */
export async function collect() {
  const alerts = parseAlerts(await getText(`${SITE}/alertas`));
  await new Promise((r) => setTimeout(r, 11_000));
  return [...alerts, ...parseGreat(await getText(`${SITE}/grand-routes`))];
}
