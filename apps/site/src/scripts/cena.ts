/** Camadas vivas por cima da imagem de uma ilha: ondulação, nuvens, vento e chuva. */
export type Weather = {
  cloud: number; rain: number; wind: number; windFromDeg: number;
  /** null quando não há dados do mar: não se desenha ondulação. */
  wave: { height: number; fromDeg: number | null } | null;
  night: number;
};

/** Iguais a FIELD_PAD e FIELD_REACH em tools/render-islands/render.py. */
const PAD = 0.22;
const REACH = 0.2;
const FRAME_MS = 1000 / 30;
/** Resolução por nível; depois do último, a cena fica parada. */
const SCALES = [1.5, 0.9, 0.5];
const SLOW_MS = 55;

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D coast;
uniform vec2 size;      // largura e altura do quadro, em larguras da imagem
uniform float t, cloud, rain, wind, wave, night, moving;
uniform vec2 windTo, waveFrom;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float dist(vec2 uv){return (1.-texture2D(coast,uv).r)*${REACH.toFixed(2)};}
void over(inout vec4 c,vec3 rgb,float a){a=clamp(a,0.,1.);c=vec4(rgb*a+c.rgb*(1.-a),a+c.a*(1.-a));}
float cover(vec2 p){
  vec2 q=p*4.2-windTo*t*wind*.0011;
  float mid=mix(.74,.32,cloud);
  return smoothstep(mid-.09,mid+.13,fbm(q+.6*fbm(q*1.7+t*.01)));
}
float streaks(vec2 p,vec2 dir,float rows,float len,float speed,float rare){
  float along=dot(p,dir),across=dot(p,vec2(-dir.y,dir.x))*rows;
  float row=floor(across),r=hash(vec2(row,3.7)),x=along*len-t*speed*(.7+.6*r)+r*17.;
  float on=step(rare,hash(vec2(row,floor(x)))),s=fract(x);
  float w=abs(fract(across)-.5);
  return on*smoothstep(.0,.45,s)*smoothstep(.55,.45,s)*smoothstep(.22,.05,w);
}
void main(){
  vec2 p=v*size;
  float d=dist(v);
  float sea=smoothstep(.002,.006,d);
  vec4 c=vec4(0.);

  if(wave>0.){
    float h=clamp(wave/6.,0.,1.);
    vec2 e=vec2(.012)/size;
    vec2 g=vec2(dist(v+vec2(e.x,0.))-dist(v-vec2(e.x,0.)),dist(v+vec2(0.,e.y))-dist(v-vec2(0.,e.y)));
    vec2 n=length(g)>1e-4?normalize(g):vec2(0.);
    float facing=length(waveFrom)>.5?mix(.3,1.,smoothstep(-.6,.8,dot(n,waveFrom))):.7;
    float reach=mix(.012,.062,h)*mix(.7,1.15,facing);
    float s=sin(d*mix(330.,170.,h)+t*1.05+fbm(p*9.)*6.);
    float broken=smoothstep(.30,.62,fbm(p*22.+t*.05));
    float crest=smoothstep(mix(.80,.35,h),1.,s)*broken*exp(-d/reach);
    float wash=exp(-d/(reach*.28))*smoothstep(.25,.7,fbm(p*30.-t*.12))*(.35+.65*h);
    over(c,mix(vec3(.86,.95,.95),vec3(.42,.56,.64),night),sea*facing*(crest*mix(.45,.95,h)+wash*.8));
  }

  float near=smoothstep(.15,.015,d);
  float k=cover(p);
  over(c,vec3(.01,.05,.08),cover(p+vec2(-.022,.026))*near*(1.-sea)*.34*cloud*(1.-.5*cloud));
  vec3 lit=mix(vec3(.78,.83,.86),vec3(.97,.97,.95),smoothstep(.0,.35,k-cover(p+vec2(-.012,.014))+.18));
  over(c,mix(lit,vec3(.30,.38,.46),night),k*near*mix(.72,.66,cloud)*mix(.35,1.,smoothstep(.28,.66,fbm(p*7.-windTo*t*wind*.0018+3.)))*smoothstep(0.,.12,cloud));

  if(moving>.5){
    float w=clamp(wind/70.,0.,1.);
    over(c,vec3(.93,.97,1.),streaks(p+.055*vec2(noise(p*3.5+7.),noise(p*3.5)),windTo,84.,2.1,.08+wind*.009,mix(.84,.62,w))*smoothstep(.17,.03,d)*(.14+.40*w)*step(1.,wind));
    if(rain>.1){
      float r=clamp(rain/3.,0.,1.);
      vec2 fall=normalize(vec2(windTo.x*.35,-1.));
      float drops=streaks(p,fall,150.,13.,5.5,mix(.80,.35,r))+streaks(p+.37,fall,95.,9.,4.4,mix(.84,.4,r));
      over(c,vec3(.80,.90,.96),drops*near*mix(.34,.62,r));
    }
  }
  gl_FragColor=c;
}`;

const toward = (fromDeg: number): [number, number] => {
  const a = (fromDeg * Math.PI) / 180;
  return [-Math.sin(a), -Math.cos(a)];
};

/** Devolve null sem WebGL: a imagem e o texto continuam a dizer tudo. */
export async function createScene(canvas: HTMLCanvasElement, coastUrl: string) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const image = new Image();
  image.src = coastUrl;
  await image.decode();
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(["size", "t", "cloud", "rain", "wind", "wave", "night", "moving", "windTo", "waveFrom"].map((n) => [n, u(n)]));
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let weather: Weather | null = null;
  let visible = true, frame = 0, last = 0, time = 40;
  let level = 0, slow = 0;

  function draw() {
    const scale = Math.min(devicePixelRatio, SCALES[Math.min(level, SCALES.length - 1)]!);
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl!.viewport(0, 0, w, h);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    if (!weather) return;
    const width = 1 + 2 * PAD;
    gl!.uniform2f(at.size!, width, (width * image.height) / image.width);
    gl!.uniform1f(at.t!, time);
    gl!.uniform1f(at.cloud!, weather.cloud / 100);
    gl!.uniform1f(at.rain!, weather.rain);
    gl!.uniform1f(at.wind!, weather.wind);
    gl!.uniform1f(at.wave!, weather.wave?.height ?? 0);
    gl!.uniform1f(at.night!, weather.night);
    gl!.uniform1f(at.moving!, still.matches || level >= SCALES.length ? 0 : 1);
    gl!.uniform2f(at.windTo!, ...toward(weather.windFromDeg));
    const from = weather.wave?.fromDeg;
    const [x, y] = from == null ? [0, 0] : toward(from);
    gl!.uniform2f(at.waveFrom!, -x, -y);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  function loop(now: number) {
    frame = 0;
    if (now - last >= FRAME_MS - 2) {
      // Em aparelhos fracos, a página responder vale mais do que a animação.
      const gap = now - last;
      if (gap < 2000) slow = gap > SLOW_MS ? slow + 1 : Math.max(0, slow - 0.25);
      if (slow >= 4) { level++; slow = 0; }
      time += Math.min(now - last, 100) / 1000;
      last = now;
      draw();
    }
    schedule();
  }
  /** Só há animação com o separador à vista, a ilha no ecrã e movimento permitido. */
  function schedule() {
    canvas.dataset.nivel = String(level);
    const run = visible && !document.hidden && !still.matches && level < SCALES.length && weather;
    if (run && !frame) frame = requestAnimationFrame(loop);
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  const refresh = () => { draw(); schedule(); };
  new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; schedule(); }).observe(canvas);
  new ResizeObserver(refresh).observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  still.addEventListener("change", refresh);

  return { set(next: Weather | null) { weather = next; refresh(); } };
}
