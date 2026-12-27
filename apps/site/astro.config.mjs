import { defineConfig } from "astro/config";
import { semRede } from "./sem-rede.mjs";

export default defineConfig({ output: "static", integrations: [semRede()] });
