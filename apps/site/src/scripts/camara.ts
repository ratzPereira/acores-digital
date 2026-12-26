/** Câmara do mapa: voar, arrastar, roda do rato e dois dedos. Não sabe nada de ilhas nem de dados. */
export type View = { cx: number; cy: number; z: number };
/** O mundo é desenhado oito vezes maior e reduzido: o browser arredonda as imagens ao píxel antes de ampliar, e assim o erro não se vê. */
export const HOME = 1 / 8;
export const WHOLE: View = { cx: 0, cy: 0, z: HOME };
type Options = {
  map: HTMLElement; world: HTMLElement;
  onMove(): void;
  /** Até onde se pode aproximar. */
  limit(): number;
  /** Chamado quando o visitante aproxima ou afasta por gesto. */
  onGesture(direction: "aproximar" | "afastar"): void;
};

export function createCamera({ map, world, onMove, limit, onGesture }: Options) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let view: View = WHOLE;
  let raf = 0;

  /** Ponto do mundo (sem zoom) que está no píxel dado do mapa. */
  const toWorld = (x: number, y: number, v = view) => ({ x: (x - world.offsetLeft - v.cx) / v.z, y: (y - world.offsetTop - v.cy) / v.z });
  const toScreen = (x: number, y: number) => ({ x: world.offsetLeft + view.cx + x * view.z, y: world.offsetTop + view.cy + y * view.z });
  const looking = (wx: number, wy: number, sx: number, sy: number, z: number): View =>
    ({ z, cx: sx - world.offsetLeft - wx * z, cy: sy - world.offsetTop - wy * z });

  function apply(v: View) {
    view = v;
    map.style.setProperty("--cx", `${v.cx}px`);
    map.style.setProperty("--cy", `${v.cy}px`);
    map.style.setProperty("--z", String(v.z));
    onMove();
  }
  /** Não deixa perder o arquipélago de vista. */
  function bounded(v: View): View {
    if (v.z <= HOME) return WHOLE;
    const { x, y } = toWorld(map.clientWidth / 2, map.clientHeight / 2, v);
    return looking(Math.min(world.offsetWidth, Math.max(0, x)), Math.min(world.offsetHeight, Math.max(0, y)), map.clientWidth / 2, map.clientHeight / 2, v.z);
  }
  function fly(to: View, ms: number) {
    cancelAnimationFrame(raf);
    if (still.matches || ms === 0) return apply(to);
    const from = view, t0 = performance.now();
    const sx = map.clientWidth / 2, sy = map.clientHeight / 2;
    const a = toWorld(sx, sy, from), b = toWorld(sx, sy, to);
    const near = from.z > 1.5 * HOME && to.z > 1.5 * HOME;
    const ratio = to.z / from.z;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const s = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      // entre duas ilhas, a câmara sobe e volta a descer
      const lift = near ? 1 - (1 - (1.6 * HOME) / Math.min(from.z, to.z)) * 0.85 * Math.sin(Math.PI * s) : 1;
      const z = from.z * ratio ** s * lift;
      const k = near || Math.abs(ratio - 1) < 0.01 ? s : (1 - from.z / z) / (1 - 1 / ratio);
      if (t < 1) { apply(looking(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, sx, sy, z)); raf = requestAnimationFrame(step); }
      else apply(to);
    };
    raf = requestAnimationFrame(step);
  }
  function zoomAt(x: number, y: number, factor: number) {
    cancelAnimationFrame(raf);
    const p = toWorld(x, y);
    apply(bounded(looking(p.x, p.y, x, y, Math.min(limit(), Math.max(HOME, view.z * factor)))));
    onGesture(factor > 1 ? "aproximar" : "afastar");
  }

  map.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = map.getBoundingClientRect();
    const px = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? 0.01 : 0.0024)));
  }, { passive: false });

  const fingers = new Map<number, { x: number; y: number }>();
  let dragged = 0;
  map.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (!fingers.size) dragged = 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  addEventListener("pointermove", (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const r = map.getBoundingClientRect();
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    dragged += Math.hypot(e.clientX - last.x, e.clientY - last.y);
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 10) zoomAt((e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top, after / before);
    } else if (dragged > 6 && view.z > HOME) {
      cancelAnimationFrame(raf);
      map.classList.add("arrasta");
      apply(bounded({ ...view, cx: view.cx + e.clientX - last.x, cy: view.cy + e.clientY - last.y }));
    }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (!fingers.size) map.classList.remove("arrasta"); };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  // arrastar por cima de uma ilha não é escolhê-la
  map.addEventListener("click", (e) => { if (dragged > 6 && e.detail > 0) { e.preventDefault(); e.stopPropagation(); } dragged = 0; }, true);

  return {
    fly, looking, toScreen, toWorld,
    zoom: (factor: number) => zoomAt(map.clientWidth / 2, map.clientHeight / 2, factor),
    get z() { return view.z; },
  };
}
