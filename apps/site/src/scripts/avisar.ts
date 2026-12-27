/** "Avisa-me": pede licença ao telemóvel e diz ao nosso serviço o que esta pessoa segue. Desligado enquanto `data-avisar` estiver vazio. */
import { EN, tr, ROOT } from "@acores/core/lang";
import type { IslandId } from "@acores/core/islands";
import { el } from "./dom.ts";

const box = document.querySelector<HTMLElement>(".app"), url = box?.dataset.avisar ?? "", key = box?.dataset.chave ?? "";
export const alerting = url !== "" && key !== "";
/** O que se segue fica num sítio que o programa sem rede (sw.js) também lê, para escrever a mensagem. */
const STORE = "preferencias", AT = "/seguir";
type Saved = { temas: string[]; en: boolean };
const read = async (): Promise<string[]> => { try { return ((await (await (await caches.open(STORE)).match(AT))?.json()) as Saved | undefined)?.temas ?? []; } catch { return []; } };
const write = async (temas: string[]) => (await caches.open(STORE)).put(AT, Response.json({ temas, en: EN } satisfies Saved));

const able = () => "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
const apple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Muda o que se segue. Só fica escolhido depois de o serviço o confirmar. */
async function change(topic: string, on: boolean): Promise<string | null> {
  if (on && (await Notification.requestPermission()) !== "granted") return tr("O telemóvel não deixa mostrar avisos deste site. Muda isso nas definições do telemóvel, em Notificações.", "Your phone does not allow notifications from this site. You can change this in your phone's settings.");
  try {
    const manager = (await navigator.serviceWorker.ready).pushManager;
    const sub = (await manager.getSubscription()) ?? (await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    const now = await read(), temas = on ? [...new Set([...now, topic])] : now.filter((t) => t !== topic);
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endereco: sub.endpoint, temas }) });
    if (!res.ok) throw 0;
    await write(temas);
    if (!temas.length) await sub.unsubscribe();
    return null;
  } catch { return tr("Não conseguimos guardar. Vê se tens rede e tenta outra vez.", "We could not save this. Check your connection and try again."); }
}

function toggle(topic: string, text: string): HTMLElement[] {
  const input = el("input", { type: "checkbox", role: "switch" }) as HTMLInputElement, status = el("p", { class: "resposta", role: "status" });
  void read().then((t) => { input.checked = t.includes(topic); });
  input.addEventListener("change", async () => {
    const on = input.checked;
    input.disabled = true;
    const failed = await change(topic, on);
    input.disabled = false;
    if (failed) input.checked = !on;
    status.textContent = failed ?? (on ? tr("Está ligado neste telemóvel.", "On for this phone.") : tr("Já não te avisamos.", "Turned off."));
  });
  return [el("label", { class: "interruptor" }, el("span", {}, text), input), status];
}
function block(...rows: HTMLElement[]) {
  const body = able() ? rows : [el("p", {}, apple() ? tr("No iPhone, os avisos só funcionam depois de pores o Na Ilha no ecrã principal. ", "On iPhone, alerts only work after you add Na Ilha to your Home Screen. ") : tr("Este browser não recebe avisos. Experimenta no Chrome do telemóvel. ", "This browser cannot receive alerts. Try Chrome on your phone. "), el("a", { href: `${ROOT}/instalar` }, tr("Ver como se faz", "See how")))];
  return el("div", { class: "bloco avisar" }, el("h3", {}, tr("Avisos no teu telemóvel", "Alerts on your phone")), ...body);
}
export const alertsFor = (id: IslandId, name: string) => (alerting ? block(...toggle(`aviso/${id}`, tr(`Avisos laranja e vermelhos: ${name}`, `Orange and red warnings: ${name}`)), ...toggle(`amarelo/${id}`, tr("Também os amarelos", "Yellow ones too")),
  el("p", { class: "nota" }, tr("Pode chegar atrasado ou não chegar. Numa emergência, segue a Proteção Civil e liga 112.", "It may arrive late or not at all. In an emergency, follow Civil Protection and call 112."))) : null);
export const alertsForTrail = (code: string) => (alerting ? block(...toggle(`trilho/${code}`, tr("Avisa-me se este trilho fechar", "Tell me if this trail closes"))) : null);
