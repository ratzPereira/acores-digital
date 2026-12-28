/** As mesmas páginas, outra vez, em /en: cada ficheiro lê a língua no próprio endereço. */
const PAGES = { "": "index", "/explorar": "explorar", "/estado": "estado", "/fontes": "fontes", "/hoje": "hoje/index", "/hoje/[ilha]": "hoje/[ilha]", "/natureza": "natureza", "/instalar": "instalar", "/privacidade": "privacidade", "/sismos": "sismos", "/sobre": "sobre", "/util": "util/index", "/util/[ilha]": "util/[ilha]",
  "/[ilha]": "[ilha]", "/[ilha]/[praia]": "[ilha]/[praia]", "/[ilha]/trilhos/[trilho]": "[ilha]/trilhos/[trilho]", "/[ilha]/viajar/[travessia]": "[ilha]/viajar/[travessia]" };
export const ingles = () => ({ name: "ingles", hooks: { "astro:config:setup": ({ injectRoute }) => {
  for (const [path, file] of Object.entries(PAGES)) injectRoute({ pattern: `/en${path}`, entrypoint: new URL(`./src/pages/${file}.astro`, import.meta.url) });
} } });
