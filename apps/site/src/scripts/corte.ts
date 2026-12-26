/** Corte vivo da ilha, vista de oeste: norte à esquerda, sul à direita. Decorativo: o texto ao lado diz o mesmo. */
import { CLOUDS, clamp, createStage, css, mix, rand, type Weather } from "./palco.ts";

export type Slice = { alto: number; fatias: number[][] };
/** null: sem dados. O mar fica liso e sem espuma. */
export type Scene = Weather & { north: number | null; south: number | null };

export function createSection(canvas: HTMLCanvasElement, slice: Slice) {
  const stage = createStage(canvas, 0, 0.76, { north: 0, south: 0 }, ({ ctx, W, H, t, sea, now, grey, gold, horizon, day, clouds, rain }) => {
    const { night } = now;
    let g: CanvasGradient;
    clouds(0, 11);

    // Cristas reais, da mais distante para a mais próxima.
    const left = W * 0.21, wide = W * 0.58, scale = (H * (0.2 + 0.34 * Math.sqrt(slice.alto / 2351))) / slice.alto;
    const n = slice.fatias.length;
    slice.fatias.forEach((heights, k) => {
      const near = (k + 1) / n;
      const path = new Path2D();
      path.moveTo(left - 7, sea + 6);
      heights.forEach((m, i) => path.lineTo(left + (i / (heights.length - 1)) * wide, sea + near * 3 - m * scale));
      path.lineTo(left + wide + 7, sea + 6); path.closePath();
      const high = sea - Math.max(...heights) * scale;
      const lit = mix(mix(horizon, day([118, 158, 92], [30, 58, 62]), 0.35 + 0.65 * near), [240, 180, 110], gold * 0.25);
      const dark = mix(horizon, day([28, 78, 58], [9, 30, 38]), 0.45 + 0.55 * near);
      g = ctx.createLinearGradient(0, high, 0, sea);
      g.addColorStop(0, css(mix(lit, [150, 165, 168], grey * 0.25))); g.addColorStop(1, css(dark));
      ctx.fillStyle = g; ctx.fill(path);
      ctx.strokeStyle = css(mix(lit, [255, 252, 235], 0.4 * (1 - night * 0.6)), 0.5); ctx.lineWidth = 0.9; ctx.stroke(path);
    });
    clouds(11, CLOUDS);

    // Rebentação nas duas pontas, só com mar a sério: cada vaga bate, sobe em névoa e desfaz-se atrás da água.
    for (const [x, h, out] of [[left, now.north, -1], [left + wide, now.south, 1]] as const) {
      const force = clamp((h - 1.2) / 5);
      if (force) for (let i = 0; i < 9; i++) {
        const beat = (t * 0.26 + rand(i + 40) * 0.35 + (out > 0 ? 0.5 : 0)) % 1, r = (5 + 13 * force) * (0.5 + 0.8 * rand(i + 8)) * (0.5 + beat);
        const px = x + out * (rand(i + 21) - 0.35) * 30 * (0.4 + beat), py = sea - Math.sin(Math.PI * Math.min(1, beat * 1.25)) * (10 + 42 * force) * rand(i + 71);
        const fog = ctx.createRadialGradient(px, py, 0, px, py, r);
        fog.addColorStop(0, `rgb(244 251 251 / ${0.6 * Math.sin(Math.PI * beat) * (1 - night * 0.5)})`); fog.addColorStop(1, "rgb(244 251 251 / 0)");
        ctx.fillStyle = fog; ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
    // Mar: cada lado com a sua ondulação, a rolar para terra.
    const amp = (x: number) => {
      const k = x / W, side = k < 0.5 ? now.north : now.south;
      return Math.min(34, side * 3.1) * (0.22 + 0.78 * clamp((Math.abs(k - 0.5) - 0.2) / 0.14));
    };
    const water = day(mix([26, 118, 138], [50, 98, 112], grey), [9, 44, 60]);
    for (let l = 0; l < 4; l++) {
      const base = sea + l * H * 0.05, path = new Path2D(), crest: [number, number, number][] = [];
      path.moveTo(0, H);
      for (let x = -3; x <= W + 3; x += 3) {
        const a = amp(x) * (0.75 + l * 0.16), length = 17 + a * 1.5;
        const s = Math.sin(Math.abs(x - W / 2) / length + t * (1.25 - l * 0.1) + l * 2.1 + 0.6 * Math.sin(x * 0.013 + l));
        const lift = ((s + 1) / 2) ** 1.8;
        const y = base - a * 2 * lift + a * 0.7;
        path.lineTo(x, y);
        crest.push([x, y, a > 3 ? clamp((lift - 0.72) * 4) * clamp((a - 3) / 9) : 0]);
      }
      path.lineTo(W + 3, H); path.closePath();
      g = ctx.createLinearGradient(0, base - 20, 0, base + H * 0.2);
      g.addColorStop(0, css(mix(water, horizon, 0.34 - l * 0.08))); g.addColorStop(1, css(mix(water, [6, 32, 44], 0.35 + l * 0.1)));
      ctx.fillStyle = g; ctx.fill(path);
      ctx.lineCap = "butt";
      for (let i = 1; i < crest.length; i++) {
        const [x, y, f] = crest[i]!, [px, py] = crest[i - 1]!;
        ctx.strokeStyle = `rgb(240 250 250 / ${(0.16 + 0.75 * f) * (1 - night * 0.45)})`; ctx.lineWidth = 0.9 + 2.6 * f;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      }
    }
    rain();
  });
  return { set: ({ north, south, ...w }: Scene) => stage.set(w, { north: north ?? 0, south: south ?? 0 }), stop: stage.stop };
}
