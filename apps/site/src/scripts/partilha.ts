/** O postal distingue o instante das leituras, a fotografia de arquivo e a hora da montagem. */
import { LOCALE, ROOT, tr } from "@acores/core/lang";
import { azoresDay, feastText, feastsToday } from "@acores/core/calendar";
import { ISLANDS, type IslandId } from "@acores/core/islands";
import { AZORES_TZ, azoresTime } from "@acores/core/time";
import { skyText, warningType, warningsFor, windForce } from "@acores/core/view";
import { decimal, el } from "./dom.ts";
import { LEVEL, NIGHT, capital, weatherAt, type Data } from "./painel.ts";
import { css, mix, rand, type RGB } from "./palco.ts";

const W = 1080, H = 1350, FONT = '"Schibsted Grotesk Variable", system-ui, sans-serif';
type Archive = { id: string; author: string; title: string; terms: string; licence: string; alt: string; position: number };
export type Card = {
  name: string; day: string; created: string; reading: string; checked: string; temp: string; sky: string;
  lines: { label: string; text: string }[]; warning: { text: string; colour: string }; night: number; grey: number;
};

function stamp(at: string) {
  return `${new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(at))} · ${azoresTime(at)}`;
}

export function cardFor(data: Data, id: IslandId, now: number): Card {
  const { w, light, sea, source, hourly } = weatherAt(data, id, 0, now);
  const view = warningsFor(data.warnings, id, now), top = view.kind === "ativos" ? view.active[0]! : null;
  const waves = data.sea && Date.parse(data.sea.fetchedAt) <= now && now < Date.parse(data.sea.staleAfter) ? sea.filter(s => s.height !== null) : [];
  const feast = feastsToday(id, now)[0], sun = data.hours?.data.find(h => h.island === id)?.sun.find(s => azoresDay(Date.parse(s.sunset)) === azoresDay(now));
  const side = (c: string) => waves.find(s => s.coast === c)?.height;
  const active = top && tr(`Aviso ${LEVEL[top.level][0]}: ${warningType(top.type)}`, `${capital(LEVEL[top.level][0])} warning: ${warningType(top.type)}`);
  const warning = view.kind === "ilegivel" ? tr("Avisos do tempo: vê em ipma.pt", "Weather warnings: see ipma.pt")
    : view.stale ? [active, tr("Avisos por confirmar · ipma.pt", "Check warnings · ipma.pt")].filter(Boolean).join(" · ")
    : active ?? tr("Sem avisos para esta ilha", "No warnings for this island");
  const report = hourly ? tr("Previsão", "Forecast") : tr("Estimativa", "Estimate");
  const readings = [
    source && `${report} · ${stamp(source.fetchedAt)}${now >= Date.parse(source.staleAfter) ? tr(" (antiga)", " (old)") : ""}`,
    data.sea && waves.length === 2 && data.sea.fetchedAt !== source?.fetchedAt && `${tr("Mar", "Sea")} · ${stamp(data.sea.fetchedAt)}`,
  ].filter(Boolean);
  return {
    name: ISLANDS.find(i => i.id === id)!.name,
    day: new Intl.DateTimeFormat(LOCALE, { timeZone: AZORES_TZ, weekday: "long", day: "numeric", month: "long" }).format(now),
    created: tr(`Postal criado em ${stamp(new Date(now).toISOString())}`, `Card created ${stamp(new Date(now).toISOString())}`),
    reading: readings.length ? `${tr("Leitura", "Checked")} Open-Meteo · ${readings.join("\n")}` : "",
    checked: data.warnings ? tr(`Leitura IPMA · ${stamp(data.warnings.fetchedAt)}`, `IPMA check · ${stamp(data.warnings.fetchedAt)}`) : "",
    temp: w ? `${Math.round(w.temp)}°` : "", sky: w ? capital(skyText(w)) : tr("Sem dados do tempo", "No weather data"), night: NIGHT[light], grey: w ? w.cloud / 100 : 0.5,
    lines: [w && { label: tr("Vento", "Wind"), text: `${capital(windForce(w.wind))}, ${Math.round(w.wind)} km/h` },
      side("norte") !== undefined && side("sul") !== undefined && { label: tr("Mar", "Sea"), text: tr(`${decimal(side("norte")!)} m a norte, ${decimal(side("sul")!)} m a sul`, `${decimal(side("norte")!)} m north, ${decimal(side("sul")!)} m south`) },
      feast ? { label: tr("Hoje", "Today"), text: feastText(feast.nome) } : sun && { label: tr("Pôr do sol", "Sunset"), text: azoresTime(sun.sunset) }].filter((x): x is { label: string; text: string } => !!x),
    warning: { text: warning, colour: top ? LEVEL[top.level][1] : "#F6F3EC" },
  };
}

function archiveFor(story: HTMLElement): Archive | null {
  const figure = story.querySelector("figure"), img = figure?.querySelector("img");
  if (!img || !figure) return null;
  const { foto, autor, titulo, termos, licenca } = figure.dataset;
  if (!foto || !autor || !titulo || !termos || !licenca) return null;
  const position = ({ topo: 0, horizonte: .13, vinhas: .2 } as Record<string, number>)[img.dataset.enquadramento ?? ""] ?? .5;
  return { id: foto, author: autor, title: titulo, terms: termos, licence: licenca, alt: img.alt, position };
}
const credit = (a: Archive) => [
  `${tr("Fotografia de arquivo · recorte", "Archive photo · crop")} · ${a.author}`,
  a.title, `commons.wikimedia.org/?curid=${a.id} · ${a.licence} · ${a.terms.replace("https://", "")}`,
];
const photo = (url: string) => new Promise<HTMLImageElement | null>(done => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = url;
});

// Carimbos dos postais ilustrados. Na fotografia, este espaço pertence ao autor.
const motifs: Record<IslandId, string> = {
  "santa-maria": "M-45 13 Q-15 -41 44 -12 M-44 24 Q-6 -19 44 0 M-33 33 Q0 4 41 13 M-18 40 Q10 23 32 27",
  "sao-miguel": "M-44 0 L-21 -23 -8 -13 7 -30 43 2 M-39 6 Q-21 -2 0 10 Q22 -2 39 6 M-36 17 Q-22 8 0 22 Q20 9 36 17 M-24 28 Q-10 23 0 34 Q12 24 24 28",
  terceira: "M-45 -8 Q-9 -23 44 -9 M-42 9 Q-5 -3 42 9 M-31 25 Q0 17 31 25 M-20 -13 L-29 5 M13 -15 L21 4 M-7 3 L-11 21 M10 23 L16 36 M-41 -17 L-10 -32 34 -20",
  graciosa: "M-20 36 L-13 -6 0 -18 13 -6 20 36 Z M0 -5 L21 -36 32 -26 0 -5 -21 26 -32 16 Z M0 -5 L-31 -26 -21 -36 0 -5 31 16 21 26 Z",
  "sao-jorge": "M-46 -10 L-17 -23 1 -21 21 9 44 14 M-35 -3 L-13 -12 8 13 27 17 M-42 19 Q-11 13 34 24 M-29 30 L23 33",
  pico: "M-45 5 L-18 -14 -6 -31 2 -31 6 -23 13 -22 44 5 M-41 14 H41 M-32 26 H32 M-21 14 V26 M0 14 V26 M21 14 V26 M-11 26 V38 M11 26 V38",
  faial: "M-43 16 L-12 8 40 14 M-14 8 L-10 -18 10 -18 14 10 M-13 -18 H13 M-8 -18 V-30 H8 V-18 M-8 -30 L0 -37 8 -30 M-19 -22 L-39 -13 M19 -22 L39 -13 M-34 25 Q-13 18 2 25 T34 25",
  flores: "M-40 16 V-9 L-29 -15 V25 M-29 -15 L-18 -11 V32 M-18 -11 V-28 L-6 -33 V35 M-6 -33 L6 -28 V32 M6 -23 L18 -27 V28 M18 -27 L29 -18 V23 M29 -9 L40 -6 V12",
  corvo: "M-44 1 Q-26 -34 0 -25 Q22 -33 44 1 Q11 43 -28 19 Z M-29 0 Q-8 -14 28 -3 Q9 23 -29 0 M-10 0 L-3 -4 5 1 M-21 33 Q0 41 20 33",
};

function seal(ctx: CanvasRenderingContext2D, id: IslandId) {
  ctx.save();
  ctx.translate(948, 706);
  ctx.rotate(-.16);
  ctx.fillStyle = "#0b3241";
  ctx.strokeStyle = "#ffda84";
  ctx.lineWidth = 3.5;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, 69, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.stroke(new Path2D(motifs[id]));
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

async function paint(card: Card, id: IslandId, archive: Archive | null): Promise<Blob | null> {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const [img] = await Promise.all([
    archive ? photo(`/locais/${archive.id}.webp`).then(i => i ?? photo(`/locais/${archive.id}-mini.webp`)) : photo(`/ilhas/${id}-1280.webp`).then(i => i ?? photo(`/ilhas/${id}-640.webp`)),
    document.fonts.load(`800 100px ${FONT}`).catch(() => null),
  ]);
  if (!img) return null;
  const { night, grey } = card, day = (a: RGB, b: RGB) => mix(a, b, night);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, css(day(mix([18, 92, 128], [62, 88, 102], grey * 0.7), [5, 19, 30]))); sky.addColorStop(0.55, css(day(mix([26, 112, 138], [58, 98, 112], grey * 0.7), [10, 42, 58]))); sky.addColorStop(1, css([8, 36, 48]));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (night > 0.3) for (let i = 0; i < 130; i++) { ctx.fillStyle = `rgb(255 250 235 / ${(1 - grey * 0.7) * night * (0.25 + 0.6 * rand(i))})`; const s = 1.5 + 2.5 * rand(i + 300); ctx.fillRect(rand(i + 20) * W, rand(i + 90) * H * 0.6, s, s); }
  if (archive) {
    const scale = Math.max(W / img.width, 360 / img.height), w = W / scale, h = 360 / scale;
    ctx.drawImage(img, (img.width - w) / 2, (img.height - h) * archive.position, w, h, 0, 318, W, 360);
  } else {
    ctx.strokeStyle = "rgb(246 243 236 / 0.10)"; ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(W / 2, 550, 385 + k * 62, 160 + k * 42, 0, 0, 7); ctx.stroke(); }
    const s = Math.min(900 / img.width, 405 / img.height), w = img.width * s, h = img.height * s;
    ctx.save(); ctx.shadowColor = "rgb(3 16 22 / 0.65)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26; if (night) ctx.filter = `brightness(${1 - night * 0.45})`;
    ctx.drawImage(img, (W - w) / 2, 550 - h / 2, w, h); ctx.restore();
    seal(ctx, id);
  }
  const text = (s: string, x: number, y: number, size: number, weight: number, colour = "#F6F3EC", max = W - 144, align: CanvasTextAlign = "left") => {
    ctx.textAlign = align; ctx.fillStyle = colour;
    for (let k = size; ; k -= 2) { ctx.font = `${weight} ${k}px ${FONT}`; if (k < 24 || ctx.measureText(s).width <= max) break; }
    ctx.fillText(s, x, y, max);
  };
  text(capital(card.day), 72, 84, 44, 500, "#D5E4E6", 640);
  text(card.name, 68, 208, 138, 850, "#F6F3EC", card.temp ? 630 : 940);
  if (card.temp) text(card.temp, W - 60, 208, 190, 800, "#FFD36B", 330, "right");
  text(card.sky, 72, 282, 56, 650);
  if (archive) credit(archive).forEach((line, i) => text(line, 72, 716 + 32 * i, i ? 25 : 30, 550));
  ctx.fillStyle = card.warning.colour; ctx.beginPath(); ctx.roundRect(60, 806, W - 120, 78, 20); ctx.fill();
  text(card.warning.text, 96, 860, 44, 750, "#0B2530", W - 192);
  let y = 938;
  for (const l of card.lines) {
    text(l.label, 72, y, 42, 500, "#B9D0D6", 270); text(l.text, 350, y, 46, 700, "#F6F3EC", W - 422);
    ctx.fillStyle = "rgb(246 243 236 / 0.18)"; ctx.fillRect(72, y + 20, W - 144, 2); y += 67;
  }
  const readings = card.reading.split("\n");
  readings.forEach((value, i) => text(value, 72, 1172 - (readings.length - i - 1) * 37, 34, 550));
  text(card.checked, 72, 1221, 37, 550);
  text("Na Ilha", 72, 1300, 52, 800);
  text(card.created, W - 72, 1300, 36, 500, "#D5E4E6", 710, "right");
  return new Promise(done => canvas.toBlob(done, "image/jpeg", 0.9));
}

export const inWords = (c: Card) => [
  `${c.name}, ${c.day}.`, `${[c.temp, c.sky].filter(Boolean).join(", ")}.`, `${c.warning.text}.`,
  ...c.lines.map(l => `${l.label}: ${l.text}.`), c.reading, c.checked, c.created,
].filter(Boolean).join(" ");

export function createShare(id: IslandId) {
  const img = el("img", { width: "1080", height: "1350", alt: "" }) as HTMLImageElement;
  const send = el("button", { type: "button", class: "mandar" }, tr("Mandar a alguém", "Send to someone"));
  const save = el("a", { class: "toque" }, tr("Guardar a imagem", "Save the image"));
  const chat = el("a", { class: "toque" }, tr("Só texto pelo WhatsApp", "Text only on WhatsApp"));
  const said = el("p", { class: "nota", role: "status" });
  const illustration = el("button", { type: "button" }, tr("Relevo", "Relief"));
  const picture = el("button", { type: "button" }, tr("Fotografia", "Photo"));
  const options = el("div", { class: "formatos", role: "group", "aria-label": tr("Imagem do postal", "Card image") }, illustration, picture);
  const caption = el("p", { class: "nota" });
  const node = el("section", { id: "cartao", tabindex: "-1", "aria-labelledby": "t-cartao", hidden: "" },
    el("div", { class: "titulo-postal" }, el("h2", { id: "t-cartao" }, tr("O teu postal", "Your postcard")),
      el("a", { href: "#resumo-hoje" }, tr("Fechar", "Close"))),
    options, el("div", { class: "cartao" }, img, el("div", {}, caption, said, send, save, chat)));

  let data: Data, archive: Archive | null, photographic = false, generation = 0;
  function clear() {
    generation++;
    if (img.src) URL.revokeObjectURL(img.src);
    img.removeAttribute("src");
    save.removeAttribute("href");
    send.hidden = save.hidden = chat.hidden = true;
  }
  async function render() {
    clear();
    const version = generation;
    const now = Date.now(), card = cardFor(data, id, now), words = inWords(card);
    const chosen = photographic ? archive : null;
    const name = `${id}-${azoresDay(now)}${chosen ? "-foto" : ""}.jpg`;
    const url = `${location.origin}${ROOT}/hoje/${id}`;
    const message = `${words}\n${url}`;
    illustration.setAttribute("aria-pressed", String(!chosen));
    picture.setAttribute("aria-pressed", String(!!chosen));
    options.hidden = !archive;
    img.hidden = false;
    img.alt = "";
    caption.textContent = "";
    said.textContent = tr("A preparar o postal…", "Preparing your postcard…");
    const blob = await paint(card, id, chosen).catch(() => null);
    if (version !== generation) return;
    chat.setAttribute("href", `https://wa.me/?text=${encodeURIComponent(message)}`);
    chat.hidden = false;
    if (!blob) {
      img.hidden = true;
      caption.textContent = words;
      said.textContent = tr("A imagem não está disponível. Podes enviar o texto.", "The image is unavailable. You can send the text.");
      return;
    }
    const credits = chosen ? [chosen.alt, ...credit(chosen)].join(" · ") : "";
    img.alt = [words, credits].filter(Boolean).join(" ");
    img.src = URL.createObjectURL(blob);
    caption.textContent = [card.reading, card.checked, card.created].filter(Boolean).join("\n");
    if (chosen) caption.append("\n", el("a", { href: `https://commons.wikimedia.org/?curid=${chosen.id}` }, tr("Fotografia de arquivo", "Archive photo"), ` · ${chosen.author}`),
      " · ", el("a", { href: chosen.terms }, chosen.licence));
    said.textContent = "";
    save.setAttribute("href", img.src);
    save.setAttribute("download", name);
    save.hidden = false;
    const files = [new File([blob], name, { type: "image/jpeg" })];
    if (!navigator.share || !navigator.canShare?.({ files })) return;
    send.hidden = false;
    send.onclick = async () => {
      said.textContent = "";
      try { await navigator.share({ files, text: credits ? `${words}\n${credits}\n${url}` : message }); }
      catch (e) {
        if (version === generation && !(e instanceof DOMException && e.name === "AbortError")) {
          said.textContent = tr("Não deu para partilhar. Guarda a imagem e manda-a tu.", "Sharing did not work. Save the image and send it yourself.");
        }
      }
    };
  }
  illustration.onclick = () => { photographic = false; void render(); };
  picture.onclick = () => { photographic = true; void render(); };
  function show(open: boolean) {
    node.hidden = !open;
    if (open) void render();
    else clear();
  }
  return { node, show, update(current: Data, story: HTMLElement) {
    data = current;
    archive = archiveFor(story);
    if (!node.hidden) void render();
  } };
}
