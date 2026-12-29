/** Ilustração da fase, com o norte para cima. O relevo é decorativo. */
export function moonDrawing(angle: number) {
  const canvas = document.createElement("canvas");
  canvas.className = "lua";
  canvas.setAttribute("aria-hidden", "true");
  const size = 240;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(size, size);
  const phase = angle * Math.PI / 180, sx = Math.sin(phase), sz = -Math.cos(phase);
  // Textura estável ao mudar a hora ou a ilha.
  let seed = 49;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const grain = Float32Array.from({ length: 65536 }, random);
  const noise = (x: number, y: number) => {
    const i = Math.floor(y) * 256 + Math.floor(x), u = x % 1, v = y % 1;
    return (grain[i]! * (1-u) + grain[i+1]! * u) * (1-v) + (grain[i+256]! * (1-u) + grain[i+257]! * u) * v;
  };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (2*i + 1)/size - 1, y = (2*j + 1)/size - 1, r = x*x + y*y;
    if (r >= 1) continue;
    const z = Math.sqrt(1 - r);
    // O produto escalar separa a face iluminada da sombra, incluindo os quartos.
    const light = Math.max(0, x*sx + z*sz);
    const rock = .5*noise(i/21,j/21) + .27*noise(i/6,j/6) + .13*noise(i/2,j/2) + .1*random();
    const plains = Math.min(1, Math.max(0, (rock - .44 - .13*y) * 5));
    const albedo = (1.02 - .25*plains + .17*(.5-rock)) * (.76 + .24*Math.sqrt(z));
    const sun = Math.pow(light, .29) * albedo, shade = (.48 + .52*z) * albedo;
    const p = 4 * (j * size + i);
    image.data[p] = 51*shade + 230*sun;
    image.data[p+1] = 68*shade + 197*sun;
    image.data[p+2] = 104*shade + 142*sun;
    image.data[p+3] = 255 * Math.min(1, (1-r)*size/4);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
