/** O cartão do dia: uma imagem bonita da ilha, com a hora a que foi feita, pronta para o WhatsApp. */
import { LOCALE, ROOT, tr } from "@acores/core/lang";
import { azoresDay, feastText, feastsToday } from "@acores/core/calendar";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { skyText, warningType, warningsFor, windForce } from "@acores/core/view";
import { decimal, el } from "./dom.ts";
import { LEVEL, NIGHT, capital, weatherAt, type Data } from "./painel.ts";
import { css, mix, rand, type RGB } from "./palco.ts";

const W = 1080, H = 1350, FONT = '"Schibsted Grotesk Variable", system-ui, sans-serif';
export type Card = { name: string; day: string; time: string; temp: string; sky: string; lines: { label: string; text: string }[]; warning: { text: string; colour: string } | null; night: number; grey: number };

export function cardFor(data: Data, id: IslandId, now: number): Card {
  const { w, light, sea } = weatherAt(data, id, 0, now), view = warningsFor(data.warnings, id, now), top = view.kind === "ativos" ? view.active[0]! : null, waves = data.sea && now <= Date.parse(data.sea.staleAfter) ? sea.filter((s) => s.height !== null) : [];
  const feast = feastsToday(id, now)[0], sun = data.hours?.data.find((h) => h.island === id)?.sun.find((s) => azoresDay(Date.parse(s.sunset)) === azoresDay(now));
  const side = (c: string) => waves.find((s) => s.coast === c)?.height;
  return { name: ISLANDS.find((i) => i.id === id)!.name, day: new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, weekday: "long", day: "numeric", month: "long" }).format(now), time: azoresTime(new Date(now).toISOString()),
    temp: w ? `${Math.round(w.temp)}°` : "", sky: w ? capital(skyText(w)) : tr("Sem dados do tempo", "No weather data"), night: NIGHT[light], grey: w ? w.cloud / 100 : 0.5,
    lines: [w && { label: tr("Vento", "Wind"), text: `${capital(windForce(w.wind))}, ${Math.round(w.wind)} km/h` },
      side("norte") !== undefined && side("sul") !== undefined && { label: tr("Mar", "Sea"), text: tr(`${decimal(side("norte")!)} m a norte, ${decimal(side("sul")!)} m a sul`, `${decimal(side("norte")!)} m north, ${decimal(side("sul")!)} m south`) },
      feast ? { label: tr("Hoje", "Today"), text: feastText(feast.nome) } : sun && { label: tr("Pôr do sol", "Sunset"), text: azoresTime(sun.sunset) }].filter((x): x is { label: string; text: string } => !!x),
    warning: view.kind !== "ilegivel" && view.stale ? { text: tr("Avisos por confirmar · ipma.pt", "Check warnings · ipma.pt"), colour: "#FFD36B" } : top ? { text: tr(`Aviso ${LEVEL[top.level][0]}: ${warningType(top.type)}`, `${capital(LEVEL[top.level][0])} warning: ${warningType(top.type)}`), colour: LEVEL[top.level][1] } : view.kind === "ilegivel" ? { text: tr("Avisos do tempo: vê em ipma.pt", "Weather warnings: see ipma.pt"), colour: "#F6F3EC" } : null };
}

const photo = (id: IslandId) => new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = `/ilhas/${id}-1280.webp`; });
async function paint(card: Card, id: IslandId): Promise<Blob | null> {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const [img] = await Promise.all([photo(id), document.fonts.load(`800 100px ${FONT}`).catch(() => null)]);
  const { night, grey } = card, day = (a: RGB, b: RGB) => mix(a, b, night);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, css(day(mix([18, 92, 128], [62, 88, 102], grey * 0.7), [5, 19, 30]))); sky.addColorStop(0.55, css(day(mix([26, 112, 138], [58, 98, 112], grey * 0.7), [10, 42, 58]))); sky.addColorStop(1, css([8, 36, 48]));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (night > 0.3) for (let i = 0; i < 130; i++) { ctx.fillStyle = `rgb(255 250 235 / ${(1 - grey * 0.7) * night * (0.25 + 0.6 * rand(i))})`; const s = 1.5 + 2.5 * rand(i + 300); ctx.fillRect(rand(i + 20) * W, rand(i + 90) * H * 0.6, s, s); }
  // o mar à volta da ilha
  ctx.strokeStyle = "rgb(246 243 236 / 0.10)"; ctx.lineWidth = 3;
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(W / 2, 620, 400 + k * 62, 190 + k * 48, 0, 0, 7); ctx.stroke(); }
  if (img) {
    const s = Math.min(900 / img.width, 440 / img.height), w = img.width * s, h = img.height * s;
    ctx.save(); ctx.shadowColor = "rgb(3 16 22 / 0.65)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26; if (night) ctx.filter = `brightness(${1 - night * 0.45})`;
    ctx.drawImage(img, (W - w) / 2, 620 - h / 2, w, h); ctx.restore();
  }
  const text = (s: string, x: number, y: number, size: number, weight: number, colour = "#F6F3EC", max = W - 144, align: CanvasTextAlign = "left") => {
    ctx.textAlign = align; ctx.fillStyle = colour;
    for (let k = size; ; k -= 2) { ctx.font = `${weight} ${k}px ${FONT}`; if (k < 24 || ctx.measureText(s).width <= max) break; }
    ctx.fillText(s, x, y);
  };
  text(capital(card.day), 72, 112, 44, 500, "#D5E4E6", 640);
  text(card.name, 68, 236, 138, 850, "#F6F3EC", card.temp ? 630 : 940);
  if (card.temp) text(card.temp, W - 60, 236, 190, 800, "#FFD36B", 330, "right");
  text(card.sky, 72, 312, 56, 650);
  let y = 938;
  if (card.warning) {
    ctx.fillStyle = card.warning.colour; ctx.beginPath(); ctx.roundRect(60, y - 62, W - 120, 92, 24); ctx.fill();
    text(card.warning.text, 96, y, 46, 750, "#0B2530", W - 192); y += 112;
  }
  for (const l of card.lines) {
    text(l.label, 72, y, 42, 500, "#B9D0D6", 270); text(l.text, 350, y, 46, 700, "#F6F3EC", W - 422);
    ctx.fillStyle = "rgb(246 243 236 / 0.18)"; ctx.fillRect(72, y + 26, W - 144, 2); y += 88;
  }
  text("Na Ilha", 72, H - 62, 52, 800); text(tr(`Visto às ${card.time}. Pode mudar.`, `As seen at ${card.time}. It may change.`), W - 72, H - 62, 36, 500, "#D5E4E6", 640, "right");
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.9));
}
/** O mesmo que a imagem, para quem não a vê. */
export const inWords = (c: Card) => [`${c.name}, ${c.day}, ${c.time}.`, `${[c.temp, c.sky].filter(Boolean).join(", ")}.`, c.warning && `${c.warning.text}.`, ...c.lines.map((l) => `${l.label}: ${l.text}.`)].filter(Boolean).join(" ");

export function createShare(data: Data, id: IslandId, now: number): HTMLElement {
  const card = cardFor(data, id, now), words = inWords(card), url = `${location.origin}${ROOT}/hoje/${id}`, name = `${id}-${azoresDay(now)}.jpg`, message = `${words}\n${url}`;
  const img = el("img", { alt: words, width: "1080", height: "1350" }) as HTMLImageElement, send = el("button", { type: "button", class: "mandar" }, tr("Mandar a alguém", "Send to someone")) as HTMLButtonElement;
  const save = el("a", { class: "toque", download: name, hidden: "" }, tr("Guardar a imagem", "Save the image")), chat = el("a", { class: "toque", href: `https://wa.me/?text=${encodeURIComponent(message)}` }, tr("Mandar só o texto pelo WhatsApp", "Send just the text on WhatsApp")), said = el("p", { class: "nota", role: "status" });
  const node = el("section", { id: "cartao", "aria-labelledby": "t-cartao" }, el("div", { class: "cartao" }, el("div", {}, el("h2", { id: "t-cartao" }, tr("Manda o dia a quem está longe", "Send the day to someone far away")), el("p", {}, tr("Uma imagem com o que se passa agora na ilha, para o WhatsApp ou onde quiseres.", "A picture of what is happening on the island now, for WhatsApp or anywhere you like.")), send, save, chat, said), img));
  send.hidden = true;
  // a imagem fica pronta antes do toque: o telemóvel só deixa partilhar logo a seguir a ele
  void paint(card, id).then((blob) => {
    if (!blob) { img.remove(); return; }
    img.src = URL.createObjectURL(blob);
    save.setAttribute("href", img.src); save.hidden = false;
    const files = [new File([blob], name, { type: "image/jpeg" })];
    if (!navigator.canShare?.({ files })) return;
    send.hidden = false;
    send.addEventListener("click", () => { said.textContent = ""; navigator.share({ files, text: message }).catch((e: unknown) => { if (!(e instanceof DOMException && e.name === "AbortError")) said.textContent = tr("Não deu para partilhar. Guarda a imagem e manda-a tu.", "Sharing did not work. Save the image and send it yourself."); }); });
  }).catch(() => img.remove());
  return node;
}
