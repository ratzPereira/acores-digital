/** Uma noite de festa numa freguesia: igreja, casas, cordões de luzes, gente e fogo de artifício. É um desenho, não mostra nenhuma festa em concreto. */
import { clamp, createStage, css, mix, rand, type RGB } from "./palco.ts";

const BULBS = ["#FFD36B", "#FF8A6B", "#9BDCF5", "#F6F3EC"];
const SPARKS: RGB[] = [[255, 211, 107], [255, 138, 107], [155, 220, 245], [246, 243, 236]];
/** Segundos entre dois foguetes. Devagar de propósito: nunca pisca depressa. */
const EVERY = 2.6;

export function createFair(canvas: HTMLCanvasElement) {
  const stage = createStage(canvas, 0, 0.84, {}, ({ ctx, W, H, t, sea: ground }) => {
    const u = H / 200;
    // foguetes: sobem, abrem e caem
    for (let k = Math.floor(t / EVERY) - 1; k <= Math.floor(t / EVERY); k++) {
      const age = t - k * EVERY, x = W * (0.12 + 0.76 * rand(k * 3 + 1)), top = H * (0.13 + 0.16 * rand(k * 3 + 2)), c = SPARKS[Math.floor(rand(k * 3 + 5) * 4)]!;
      if (age < 0.8) {
        const y = ground - 30 * u - (ground - 30 * u - top) * (1 - (1 - age / 0.8) ** 2);
        const g = ctx.createLinearGradient(0, y, 0, y + 26 * u); g.addColorStop(0, css(c, 0.9)); g.addColorStop(1, css(c, 0));
        ctx.fillStyle = g; ctx.fillRect(x - 0.8, y, 1.6, 26 * u);
      } else if (age < 3.6) {
        const s = age - 0.8, fade = clamp(1.35 - s / 2.05), grow = (1 - Math.exp(-s * 2.4)) * (34 + 16 * rand(k + 40)) * u;
        const glow = ctx.createRadialGradient(x, top, 0, x, top, grow * 1.6 + 1); glow.addColorStop(0, css(c, 0.32 * fade)); glow.addColorStop(1, css(c, 0));
        ctx.fillStyle = glow; ctx.fillRect(x - grow * 1.6, top - grow * 1.6, grow * 3.2, grow * 3.2);
        ctx.lineCap = "round"; ctx.lineWidth = 2 * u;
        for (let i = 0; i < 44; i++) {
          const a = i * 2.39996, r = grow * (0.35 + 0.65 * Math.sqrt((i + 0.5) / 44)), tail = r * (0.72 + 0.12 * (1 - fade)), drop = s * s * 5 * u;
          ctx.strokeStyle = css(mix(c, [255, 255, 255], 0.35 * rand(i)), fade * (0.55 + 0.45 * rand(i + 7)));
          ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * tail, top + Math.sin(a) * tail + drop * 0.8); ctx.lineTo(x + Math.cos(a) * r, top + Math.sin(a) * r + drop); ctx.stroke();
        }
      }
    }

    // monte ao fundo, com janelas acesas
    ctx.fillStyle = "#0A2A33"; ctx.beginPath(); ctx.moveTo(0, ground);
    for (let i = 0; i <= 50; i++) ctx.lineTo((i / 50) * W, ground - u * (34 + 20 * Math.sin(i * 0.11 + 0.6) + 7 * Math.sin(i * 0.37)));
    ctx.lineTo(W, ground); ctx.fill();
    for (let i = 0; i < 26; i++) { ctx.fillStyle = `rgb(255 214 130 / ${0.35 + 0.45 * rand(i + 3)})`; ctx.fillRect(rand(i + 11) * W, ground - u * (18 + 20 * rand(i + 31)), 1.6, 1.6); }

    // casas caiadas com cantaria escura, iluminadas de baixo pelas luzes da festa
    const wall = (top: number, height: number) => { const g = ctx.createLinearGradient(0, top, 0, top + height); g.addColorStop(0, "#5E6E70"); g.addColorStop(1, "#D9C49A"); return g; };
    const stone = "#13262C", middle = W * 0.5;
    const house = (x: number, w: number, h: number, seed: number) => {
      const y = ground - h;
      ctx.fillStyle = "#6E3F34"; ctx.beginPath(); ctx.moveTo(x - 2 * u, y); ctx.lineTo(x + 5 * u, y - 9 * u); ctx.lineTo(x + w - 5 * u, y - 9 * u); ctx.lineTo(x + w + 2 * u, y); ctx.fill();
      ctx.fillStyle = wall(y, h); ctx.fillRect(x, y, w, h);
      ctx.fillStyle = stone; ctx.fillRect(x, y, 1.8 * u, h); ctx.fillRect(x + w - 1.8 * u, y, 1.8 * u, h);
      const n = Math.max(2, Math.round(w / (15 * u)));
      for (let i = 0; i < n; i++) {
        const cx = x + ((i + 0.5) / n) * w, door = i === Math.floor(rand(seed) * n), wh = (door ? 17 : 11) * u, wy = door ? ground - wh : y + 9 * u;
        ctx.fillStyle = stone; ctx.fillRect(cx - 4.6 * u, wy - 1.6 * u, 9.2 * u, wh + (door ? 1.6 : 3.2) * u);
        ctx.fillStyle = rand(seed + i * 3 + 1) > 0.35 ? "#FFCF78" : "#2A4650"; ctx.fillRect(cx - 3 * u, wy, 6 * u, wh);
      }
    };
    const side = (dir: number) => { let at = 44 * u; for (let i = 0; at < W * 0.56; i++) { const w = (36 + 24 * rand(i + (dir > 0 ? 80 : 50))) * u, h = (27 + 13 * rand(i + (dir > 0 ? 95 : 65))) * u; house(dir > 0 ? middle + at : middle - at - w, w, h, i * 9 + dir); at += w + 1.5 * u; } };
    side(-1); side(1);

    // igreja com duas torres
    const box = (x: number, w: number, h: number) => { const y = ground - h * u; ctx.fillStyle = wall(y, h * u); ctx.fillRect(middle + x * u, y, w * u, h * u); ctx.fillStyle = stone; ctx.fillRect(middle + x * u, y, 2.2 * u, h * u); ctx.fillRect(middle + (x + w - 2.2) * u, y, 2.2 * u, h * u); ctx.fillRect(middle + (x - 1) * u, y - 1.5 * u, (w + 2) * u, 2.6 * u); };
    const arch = (x: number, y: number, w: number, h: number, fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(middle + (x - w / 2) * u, ground - y * u); ctx.lineTo(middle + (x - w / 2) * u, ground - (y + h - w / 2) * u); ctx.arc(middle + x * u, ground - (y + h - w / 2) * u, (w / 2) * u, Math.PI, 0); ctx.lineTo(middle + (x + w / 2) * u, ground - y * u); ctx.fill(); };
    box(-24, 48, 56);
    ctx.fillStyle = "#8D9385"; ctx.strokeStyle = stone; ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.moveTo(middle - 23 * u, ground - 57 * u); ctx.quadraticCurveTo(middle - 9 * u, ground - 59 * u, middle, ground - 75 * u); ctx.quadraticCurveTo(middle + 9 * u, ground - 59 * u, middle + 23 * u, ground - 57 * u); ctx.fill(); ctx.stroke();
    for (const x of [-40, 24]) {
      box(x, 16, 74);
      ctx.fillStyle = stone; ctx.beginPath(); ctx.moveTo(middle + (x - 1) * u, ground - 75 * u); ctx.quadraticCurveTo(middle + (x + 7) * u, ground - 82 * u, middle + (x + 8) * u, ground - 94 * u); ctx.quadraticCurveTo(middle + (x + 9) * u, ground - 82 * u, middle + (x + 17) * u, ground - 75 * u); ctx.fill();
      arch(x + 8, 53, 8.5, 16, stone); arch(x + 8, 54, 5.5, 13, "#FFCF78"); arch(x + 8, 24, 6, 12, stone);
    }
    arch(0, 0, 17, 29, stone); arch(0, 0, 12, 25, "#FFDD98");
    for (const x of [-15, 0, 15]) { arch(x, 34, 8.5, 14, stone); arch(x, 35.5, 5.5, 11, "#FFCF78"); }
    ctx.strokeStyle = "#F6F3EC"; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(middle, ground - 75 * u); ctx.lineTo(middle, ground - 85 * u); ctx.moveTo(middle - 3.4 * u, ground - 81.5 * u); ctx.lineTo(middle + 3.4 * u, ground - 81.5 * u); ctx.stroke();

    // terreiro com a luz da festa
    const floor = ctx.createLinearGradient(0, ground, 0, H); floor.addColorStop(0, "#8A6F4A"); floor.addColorStop(1, "#12262D");
    ctx.fillStyle = floor; ctx.fillRect(0, ground, W, H - ground);

    // cordões presos na igreja e em mastros, com lâmpadas que respiram devagar
    const span = 92 * u, poles: [number, number][] = [];
    for (let i = -Math.ceil(W / 2 / span) - 1; i <= Math.ceil(W / 2 / span) + 1; i++) if (i) poles.push([middle + i * span, ground - 62 * u]);
    ctx.fillStyle = "#1B3238"; for (const [x, y] of poles) ctx.fillRect(x - 1.2 * u, y, 2.4 * u, H * 0.94 - y);
    const anchors = [...poles.filter(([x]) => x < middle), [middle - 32 * u, ground - 70 * u] as [number, number], [middle + 32 * u, ground - 70 * u] as [number, number], ...poles.filter(([x]) => x > middle)];
    let bulb = 0;
    anchors.slice(1).forEach(([x, y], i) => {
      const [px, py] = anchors[i]!, n = Math.round(Math.abs(x - px) / (8.5 * u)), sag = Math.abs(x - px) * 0.24 + Math.sin(t * 0.8 + i) * u;
      const spot = (k: number): [number, number] => [px + (x - px) * k, py + (y - py) * k + 4 * sag * k * (1 - k)];
      ctx.strokeStyle = "#0B2530"; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(px, py); for (let k = 1; k <= 20; k++) ctx.lineTo(...spot(k / 20)); ctx.stroke();
      for (let k = 1; k < n; k++, bulb++) {
        const [bx, by] = spot(k / n), c = BULBS[bulb % 4]!, on = 0.72 + 0.28 * Math.sin(t * 1.5 + (bulb % 4) * 1.6);
        ctx.fillStyle = c; ctx.globalAlpha = 0.16 * on; ctx.beginPath(); ctx.arc(bx, by + 1.5 * u, 6.5 * u, 0, 7); ctx.fill();
        ctx.globalAlpha = on; ctx.beginPath(); ctx.arc(bx, by + 1.5 * u, 2 * u, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
    });

    // gente à conversa, de costas e de frente, em duas filas
    for (const row of [0, 1]) for (let i = 0; i < W / (13 * u); i++) {
      const n = i + row * 200, x = (i + 0.2 + 0.7 * rand(n)) * 13 * u, tall = (15 + 4 * rand(n + 60)) * u * (1 + row * 0.18);
      if (rand(n + 90) < 0.32) continue;
      const foot = ground + (7 + row * 13) * u, y = foot - tall + Math.sin(t * 1.3 + n) * 0.5 * u;
      ctx.fillStyle = ["#0B2530", "#132F39", "#3A2E33", "#24464C"][Math.floor(rand(n + 120) * 4)]!;
      ctx.beginPath(); ctx.arc(x, y + 2.1 * u, 2.1 * u, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x - 3.1 * u, y + 4.6 * u, 6.2 * u, tall * 0.48, 2.4 * u); ctx.fill();
      ctx.fillRect(x - 2.2 * u, y + tall * 0.55, 1.9 * u, tall * 0.45); ctx.fillRect(x + 0.4 * u, y + tall * 0.55, 1.9 * u, tall * 0.45);
    }
  });
  stage.set({ cloud: 0, rain: 0, wind: 0, windFromDeg: 0, night: 1, sun: null }, {});
}
