/** A praia vista de lado: mar à esquerda, terra à direita, e uma pessoa ao lado das ondas, tudo à mesma escala. */
import { tr } from "@acores/core/lang";
import { decimal } from "./dom.ts";
import { CLOUDS, clamp, createStage, css, mix, rand, type RGB, type Weather } from "./palco.ts";

const PERSON = 1.7;

export function createPostcard(canvas: HTMLCanvasElement, facing: number, sand: boolean) {
  let known = false;
  const stage = createStage(canvas, facing, 0.82, { wave: 0 }, ({ ctx, W, H, t, sea, now, grey, gold, horizon, day, clouds, rain }) => {
    const { night, wave, drift } = now;
    // a escala encolhe para as ondas grandes caberem: a pessoa encolhe com elas
    const metre = Math.min(H * 0.23, (H * 0.6) / Math.max(wave, 0.1)), tall = wave * metre;
    const shore = W * 0.7, person = W * 0.79;
    clouds(0, CLOUDS);

    // costa ao fundo, para dar distância
    ctx.fillStyle = css(mix(horizon, day([70, 118, 112], [16, 44, 54]), 0.5));
    ctx.beginPath(); ctx.moveTo(W * 0.45, sea);
    for (let i = 0; i <= 40; i++) ctx.lineTo(W * (0.45 + 0.55 * (i / 40)), sea - H * (0.24 * (i / 40) ** 1.5 + 0.012 * rand(i + 4)));
    ctx.lineTo(W, sea); ctx.fill();

    const water = day(mix([26, 118, 138], [50, 98, 112], grey), [26, 82, 102]);
    const length = 95 + tall * 1.9, speed = 26 + tall * 0.22;
    /** 0 na cava, 1 na crista. As ondas morrem ao chegar a terra. */
    const lift = (x: number, k: number) => {
      const p = (((x - t * speed * (1 - k * 0.2)) / length + k * 0.37) % 1 + 1) % 1;
      const crest = p < 0.74 ? Math.sin((p / 0.74) * (Math.PI / 2)) ** 3 : Math.cos(((p - 0.74) / 0.26) * (Math.PI / 2)) ** 1.4;
      return crest * clamp((shore + 14 - x) / (46 + tall * 0.8)) ** 1.1;
    };
    // três filas de ondas; a da frente é a que tem a altura certa
    for (const k of [2, 1, 0]) {
      const base = sea - k * H * 0.028, size = tall * (1 - k * 0.24) + (known ? 1.5 : 0);
      const path = new Path2D(); path.moveTo(0, H);
      const line: [number, number, number][] = [];
      for (let x = 0; x <= shore + 16; x += 3) { const l = lift(x, k); line.push([x, base - l * size, l]); path.lineTo(x, base - l * size); }
      path.lineTo(shore + 16, H); path.closePath();
      const g = ctx.createLinearGradient(0, base - tall, 0, H);
      g.addColorStop(0, css(mix(mix(water, [120, 214, 206], 0.34 * (1 - night * 0.7)), horizon, k * 0.18 + gold * 0.12)));
      g.addColorStop(0.55, css(water)); g.addColorStop(1, css(mix(water, [6, 32, 44], 0.45)));
      ctx.fillStyle = g; ctx.fill(path);
      for (let i = 1; i < line.length; i++) {
        const [x, y, l] = line[i]!, [px, py] = line[i - 1]!, foam = clamp((l - 0.62) * 2.6) * clamp(tall / 26);
        ctx.strokeStyle = `rgb(244 251 251 / ${(0.2 + 0.75 * foam) * (1 - night * 0.4)})`; ctx.lineWidth = 1 + foam * (2 + tall * 0.03);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        // salpicos soltos na crista
        if (foam > 0.75 && i % 3 === 0) { ctx.fillStyle = `rgb(244 251 251 / ${0.5 * foam})`; ctx.beginPath(); ctx.arc(x + 5 * rand(i), y - 4 * rand(i + 9 + Math.floor(t * 5)), 1 + tall * 0.012, 0, 7); ctx.fill(); }
      }
    }

    // terra: areia lisa ou rocha de lava
    const light: RGB = sand ? day([176, 158, 128], [58, 66, 72]) : day([74, 80, 82], [24, 38, 46]), dark = mix(light, [12, 24, 30], 0.55);
    ctx.beginPath(); ctx.moveTo(shore - 26 - H * 0.42, H);
    if (sand) { ctx.lineTo(shore - 34, sea + 9); ctx.quadraticCurveTo(shore + 8, sea, person - 20, sea); ctx.lineTo(person + 22, sea); ctx.quadraticCurveTo(W * 0.93, sea - 3, W, sea - H * 0.07); }
    else {
      for (let i = 0; i <= 5; i++) ctx.lineTo(shore - 26 + i * ((person - 16 - shore + 26) / 5), sea + 10 * (1 - i / 5) - (i % 2) * 5);
      ctx.lineTo(person - 14, sea); ctx.lineTo(person + 16, sea);
      for (let i = 1; i <= 6; i++) ctx.lineTo(person + 16 + (i / 6) * (W - person - 16), sea - H * 0.018 * i * (0.7 + 0.8 * rand(i + 31)));
    }
    ctx.lineTo(W, H); ctx.closePath();
    const soil = ctx.createLinearGradient(0, sea - 10, 0, H); soil.addColorStop(0, css(light)); soil.addColorStop(1, css(dark));
    ctx.fillStyle = soil; ctx.fill();

    const ink = css(night > 0.6 ? [236, 240, 236] : [11, 37, 48]), y = (m: number) => sea - m * metre, x = (m: number) => person + m * metre;
    if (known) {
      // a linha da crista atravessa até à pessoa: vê-se logo onde lhe chegaria
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.setLineDash([2, 6]); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(W * 0.08, y(wave)); ctx.lineTo(person + metre * 0.55, y(wave)); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineCap = ctx.lineJoin = "round";
    const limb = (width: number, ...p: [number, number][]) => { ctx.lineWidth = width * metre; ctx.beginPath(); p.forEach(([a, b], i) => (i ? ctx.lineTo(x(a), y(b)) : ctx.moveTo(x(a), y(b)))); ctx.stroke(); };
    // de costas, a olhar para o mar, com o peso numa perna
    limb(0.13, [-0.07, 0.84], [-0.075, 0.46]); limb(0.095, [-0.075, 0.46], [-0.07, 0.05], [-0.11, 0.03]);
    limb(0.13, [0.07, 0.84], [0.1, 0.45]); limb(0.095, [0.1, 0.45], [0.13, 0.05], [0.17, 0.03]);
    limb(0.075, [-0.17, 1.35], [-0.235, 1.1]); limb(0.06, [-0.235, 1.1], [-0.2, 0.86]);
    limb(0.075, [0.17, 1.35], [0.26, 1.13]); limb(0.06, [0.26, 1.13], [0.15, 0.97]);
    ctx.beginPath(); ctx.moveTo(x(-0.06), y(1.47)); ctx.bezierCurveTo(x(-0.12), y(1.42), x(-0.21), y(1.44), x(-0.205), y(1.32)); ctx.bezierCurveTo(x(-0.18), y(1.18), x(-0.11), y(1.12), x(-0.135), y(0.82));
    ctx.lineTo(x(0.135), y(0.82)); ctx.bezierCurveTo(x(0.11), y(1.12), x(0.18), y(1.18), x(0.205), y(1.32)); ctx.bezierCurveTo(x(0.21), y(1.44), x(0.12), y(1.42), x(0.06), y(1.47)); ctx.closePath(); ctx.fill();
    limb(0.085, [0, 1.42], [0, 1.52]);
    ctx.beginPath(); ctx.ellipse(x(0), y(PERSON - 0.115), metre * 0.082, metre * 0.115, 0, 0, 7); ctx.fill();
    // calções, para se ler como gente na praia e não como um sinal
    ctx.fillStyle = css(night > 0.6 ? [111, 187, 216] : [246, 243, 236]);
    ctx.beginPath(); ctx.moveTo(x(-0.14), y(0.95)); ctx.lineTo(x(0.14), y(0.95)); ctx.lineTo(x(0.185), y(0.56)); ctx.lineTo(x(0.025), y(0.55)); ctx.lineTo(x(0), y(0.74)); ctx.lineTo(x(-0.02), y(0.55)); ctx.lineTo(x(-0.16), y(0.56)); ctx.closePath(); ctx.fill();

    // riscos de vento, para o lado para onde sopra
    const blow = clamp((Math.abs(drift) - 6) / 50);
    if (blow) {
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        const l = 30 + 60 * blow, dir = Math.sign(drift), at = ((rand(i + 2) * (W + 200) + dir * t * (40 + Math.abs(drift) * 3) * (0.7 + 0.5 * rand(i))) % (W + 200) + W + 200) % (W + 200) - 100, h = H * (0.12 + 0.5 * rand(i + 60));
        const g = ctx.createLinearGradient(at, 0, at + dir * l, 0); g.addColorStop(0, "rgb(255 255 255 / 0)"); g.addColorStop(1, `rgb(255 255 255 / ${0.25 + 0.45 * blow})`);
        ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(at, h); ctx.quadraticCurveTo(at + (dir * l) / 2, h - 5, at + dir * l, h); ctx.stroke();
      }
    }
    rain();

    if (!known) return;
    const label = (text: string, lx: number, ly: number, align: CanvasTextAlign) => {
      ctx.font = '700 15px "Schibsted Grotesk Variable", sans-serif'; ctx.textAlign = align; ctx.textBaseline = "middle";
      const w = ctx.measureText(text).width + 18, left = align === "left" ? lx : align === "right" ? lx - w : lx - w / 2;
      ctx.fillStyle = "#0B2530E6"; ctx.beginPath(); ctx.roundRect(left, ly - 13, w, 26, 13); ctx.fill();
      ctx.textAlign = "left"; ctx.fillStyle = "#F6F3EC"; ctx.fillText(text, left + 9, ly + 1);
    };
    label(wave < 0.1 ? tr("menos de 0,1 m", "less than 0.1 m") : tr(`ondas de ${decimal(wave)} m`, `${decimal(wave)} m waves`), W * 0.08, Math.max(16, y(wave) - 20), "left");
    label(tr("pessoa de 1,70 m", "1.70 m person"), Math.min(person, W - 76), Math.min(H - 15, sea + 21), "center");
  });
  return { set(w: Weather, wave: number | null) { known = wave !== null; stage.set(w, { wave: wave ?? 0 }); }, stop: stage.stop };
}
