import { defineConfig } from "astro/config";
import { ingles } from "./ingles.mjs";
import { semRede } from "./sem-rede.mjs";
import { tempoLocal } from "./tempo-local.mjs";

// PUBLIC_SITIO é o endereço final (https://…). Sem ele, as páginas não dizem aos motores de busca qual é a versão na outra língua.
export default defineConfig({ output: "static", site: process.env.PUBLIC_SITIO || undefined, integrations: [ingles(), semRede(), tempoLocal()] });
