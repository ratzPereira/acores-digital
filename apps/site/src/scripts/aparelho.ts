/** Em todas as páginas: guarda o site no aparelho, para abrir sem rede, e trata do botão de instalar. */
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
let ask: InstallEvent | null = null;

const button = () => document.querySelector<HTMLButtonElement>("#instalar");
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e as InstallEvent; const b = button(); if (b) b.hidden = false; });
addEventListener("appinstalled", () => { ask = null; const b = button(), done = document.querySelector<HTMLElement>("#instalado"); if (b) b.hidden = true; if (done) done.hidden = false; });
button()?.addEventListener("click", async () => { const a = ask; if (!a) return; await a.prompt(); if ((await a.userChoice).outcome === "accepted") button()!.hidden = true; });

// só depois de a página estar pronta, para não lhe tirar rede
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const save = () => void navigator.serviceWorker.register("/sw.js").catch(() => { /* sem isto o site continua a funcionar com rede */ });
  if (document.readyState === "complete") save(); else addEventListener("load", save);
}
