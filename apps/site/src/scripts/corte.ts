/** Corte vivo da ilha, vista de oeste: norte à esquerda, sul à direita. Decorativo: o texto ao lado diz o mesmo. */
export type Slice = { alto: number; fatias: number[][] };
export type Scene = {
  cloud: number; rain: number; wind: number; windFromDeg: number;
  /** null: sem dados. O mar fica liso e sem espuma. */
  north: number | null; south: number | null;
  /** 0 dia, 1 noite. */
  night: number;
  /** 0 ao nascer, 1 ao pôr; null com o sol abaixo do horizonte. */
  sun: number | null;
};
type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB, a = 1) => `rgb(${c.map(Math.round).join(" ")} / ${a})`;
const rand = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function createSection(canvas: HTMLCanvasElement, slice: Slice) {
  const ctx = canvas.getContext("2d")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let goal: Scene | null = null;
  let now = { cloud: 0, rain: 0, drift: 0, north: 0, south: 0, night: 0, sun: 0.5, up: 0 };
  let started = false, frame = 0, last = 0, t = 20, alive = true, visible = true;

  // Três nuvens de base achatada e topo em couve-flor, com luz e sombra em cada bolha. Só se repintam quando a luz muda.
  const CW = 420, CH = 170;
  const sprites = [0, 1, 2].map(() => Object.assign(document.createElement("canvas"), { width: CW, height: CH }));
  let painted = "";
  const tint = (c: RGB) => {
    const key = c.map((v) => Math.round(v / 6)).join();
    if (key === painted) return;
    painted = key;
    sprites.forEach((sprite, s) => {
      const q = sprite.getContext("2d")!;
      q.clearRect(0, 0, CW, CH);
      const towers = [0, 1, 2, 3].map((k) => [0.2 + 0.2 * k + 0.1 * (rand(s * 9 + k) - 0.5), 0.45 + 0.55 * rand(s * 9 + k + 4)] as const);
      for (let i = 0; i < 150; i++) {
        const n = i + s * 1000, x = 0.09 + 0.82 * rand(n), depth = i / 150;
        const height = Math.max(...towers.map(([cx, h]) => h * Math.exp(-(((x - cx) / 0.13) ** 2))));
        const up = height * (1 - depth * 0.92) * (0.55 + 0.45 * rand(n + 300)), r = 9 + 21 * height * (0.35 + 0.65 * rand(n + 600));
        const px = x * CW, py = CH * 0.8 - r * 0.55 - up * CH * 0.55;
        const shade = mix(c, [58, 80, 96], 0.5 * (1 - clamp(up * 1.5)));
        const g = q.createRadialGradient(px - r * 0.25, py - r * 0.35, r * 0.1, px, py, r);
        g.addColorStop(0, css(mix(shade, [255, 255, 255], 0.12), 0.5)); g.addColorStop(0.65, css(shade, 0.3)); g.addColorStop(1, css(shade, 0));
        q.fillStyle = g; q.fillRect(px - r, py - r, r * 2, r * 2);
      }
      // base a desfazer-se
      q.globalCompositeOperation = "destination-out";
      const base = q.createLinearGradient(0, CH * 0.66, 0, CH * 0.86);
      base.addColorStop(0, "rgb(0 0 0 / 0)"); base.addColorStop(1, "#000");
      q.fillStyle = base; q.fillRect(0, CH * 0.66, CW, CH);
      q.globalCompositeOperation = "source-over";
    });
  };

  function draw() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
    if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { cloud, rain, drift, night } = now;
    const grey = cloud ** 2 * 0.75, sea = H * 0.76;
    const low = 1 - Math.sin(Math.PI * clamp(now.sun));
    const gold = now.up * low ** 3 * (1 - grey);
    const day = (a: RGB, b: RGB) => mix(a, b, night);
    const top = day(mix([38, 118, 156], [92, 118, 130], grey), [5, 19, 30]);
    const horizon = mix(day(mix([172, 214, 216], [158, 176, 182], grey), [24, 62, 80]), [240, 170, 112], gold * 0.85);

    let g = ctx.createLinearGradient(0, 0, 0, sea);
    g.addColorStop(0, css(top)); g.addColorStop(1, css(horizon));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const stars = night * (1 - cloud) ;
    if (stars > 0.04) for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgb(255 250 235 / ${stars * (0.35 + 0.6 * rand(i + 9)) * (0.75 + 0.25 * Math.sin(t * 1.4 + i))})`;
      const s = 0.7 + 1.1 * rand(i + 500);
      ctx.fillRect(rand(i) * W, rand(i + 200) * sea * 0.8, s, s);
    }
    // O sol anda no lado sul do céu: nasce em frente, a leste, e sobe para a direita.
    if (now.up > 0.02) {
      const up = Math.sin(Math.PI * clamp(now.sun)), x = W * (0.6 + 0.26 * up), y = sea - (sea - H * 0.17) * up, a = now.up * (1 - grey * 0.85);
      g = ctx.createRadialGradient(x, y, 0, x, y, H * 0.62);
      g.addColorStop(0, `rgb(255 236 190 / ${0.85 * a})`); g.addColorStop(0.12, `rgb(255 224 160 / ${0.4 * a})`); g.addColorStop(1, "rgb(255 220 160 / 0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgb(255 248 226 / ${a})`; ctx.beginPath(); ctx.arc(x, y, H * 0.042, 0, 7); ctx.fill();
    }

    tint(day(mix([255, 255, 255], [206, 216, 220], grey), [78, 100, 116]));
    const count = 16;
    const clouds = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const a = clamp(cloud * (count + 2) - i, 0, 1);
        if (!a) continue;
        const w = W * (0.34 + 0.34 * rand(i + 3)), span = W + w;
        const x = ((rand(i + 20) * span + t * (drift * 0.22 + 1.2) * (0.5 + 0.7 * rand(i + 60))) % span + span) % span - w;
        ctx.globalAlpha = a * (0.7 + 0.3 * rand(i + 70));
        ctx.drawImage(sprites[i % 3]!, x, H * (-0.16 + 0.34 * rand(i + 90)), w, w * (CH / CW));
      }
      ctx.globalAlpha = 1;
    };
    // com o céu coberto, um teto contínuo por trás das nuvens
    const lid = clamp((cloud - 0.6) / 0.4);
    if (lid) {
      const c = day(mix([206, 218, 222], [150, 168, 176], grey), [38, 56, 70]);
      g = ctx.createLinearGradient(0, 0, 0, H * 0.6);
      g.addColorStop(0, css(c, 0.75 * lid)); g.addColorStop(1, css(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.6);
    }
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
    clouds(11, count);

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
    if (rain > 0.05) {
      const drops = Math.min(220, 40 + rain * 70), lean = clamp(drift / 60, -0.9, 0.9);
      ctx.strokeStyle = `rgb(222 238 246 / ${0.3 + 0.25 * clamp(rain / 3)})`; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < drops; i++) {
        const l = 9 + 12 * rand(i + 5), y = ((rand(i) + t * (0.9 + 0.5 * rand(i + 11))) % 1) * (H + 30) - 20;
        const x = ((rand(i + 700) * W + y * lean) % W + W) % W;
        ctx.moveTo(x, y); ctx.lineTo(x + lean * l, y + l);
      }
      ctx.stroke();
    }
  }

  function step(ms: number) {
    frame = 0;
    if (!alive || !goal) return;
    if (!canvas.isConnected) { alive = false; return; }
    if (ms - last > 30) {
      t += Math.min(ms - last, 100) / 1000;
      last = ms;
      approach(0.14);
      draw();
    }
    schedule();
  }
  function approach(k: number) {
    const g = goal!, to = {
      cloud: g.cloud / 100, rain: g.rain, drift: g.wind * Math.cos((g.windFromDeg * Math.PI) / 180), north: g.north ?? 0, south: g.south ?? 0,
      night: g.night, sun: g.sun ?? now.sun, up: g.sun === null ? 0 : 1,
    };
    for (const key of Object.keys(to) as (keyof typeof to)[]) now[key] += (to[key] - now[key]) * k;
  }
  function schedule() {
    if (alive && goal && visible && !still.matches && !document.hidden && !frame) frame = requestAnimationFrame(step);
  }
  const redraw = () => { if (goal && alive) draw(); };
  const sizes = new ResizeObserver(redraw), views = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; schedule(); });
  sizes.observe(canvas); views.observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  return {
    set(next: Scene) {
      goal = next;
      if (!started || still.matches) { approach(1); started = true; draw(); }
      schedule();
    },
    stop() { alive = false; cancelAnimationFrame(frame); sizes.disconnect(); views.disconnect(); document.removeEventListener("visibilitychange", schedule); },
  };
}
