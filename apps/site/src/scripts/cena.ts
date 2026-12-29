/**
 * O cenário vivo: oceano por baixo das ilhas; rebentação, nuvens e chuva por cima; vento em partículas.
 * Entre ilhas, o céu e o vento são interpolados. Decorativo: tudo o que mostra está escrito na página.
 */
export type Weather = {
  cloud: number; rain: number; wind: number; windFromDeg: number; thunder: boolean;
  /** null quando não há dados do mar: não se desenha ondulação. */
  wave: { height: number; fromDeg: number | null } | null;
  night: number;
};
export type Rect = { x: number; y: number; w: number; h: number };
/** `rect` é a imagem da ilha em píxeis da tela; `label` é o centro do nome, onde as nuvens se afastam. */
export type Item = { coastUrl: string; weather: Weather | null; rect: Rect; label: { x: number; y: number } | null };
/** Canto da tela no mundo e quantas larguras do mundo cabem num píxel. */
export type View = { x: number; y: number; per: number };

/** Iguais a FIELD_PAD e FIELD_REACH em tools/render-islands/render.py. */
const PAD = 0.22;
const REACH = 0.2;
const FRAME_MS = 1000 / 30;
/** Resolução por nível; depois do último, a cena fica parada. */
const SCALES = [1.25, 0.75, 0.4];
/** Sem placa gráfica, cada imagem é feita pelo processador: fica um desenho parado e mais leve. */
const STILL_SCALE = 0.3;
const weak = () => {
  const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
  if (!gl) return true;
  // No Linux o Chrome desenha por software sem o assinalar: só o nome o denuncia.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
};
const SLOW_MS = 55;

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const NOISE = `
precision highp float;
varying vec2 v;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void over(inout vec4 c,vec3 rgb,float a){a=clamp(a,0.,1.);c=vec4(rgb*a+c.rgb*(1.-a),a+c.a*(1.-a));}
`;
/** Coordenadas do mundo com y para cima, e dois níveis de pormenor que se fundem com o zoom. */
const WORLD = `
uniform vec2 res, org;
uniform float per, t;
vec2 world(){return vec2(org.x+v.x*res.x*per,-(org.y+(1.-v.y)*res.y*per));}
void octaves(float px,out float f,out float k){float l=log2(1./(per*px));f=exp2(floor(l));k=smoothstep(.15,.85,fract(l));}
`;

const OCEAN = `${NOISE}${WORLD}
uniform vec2 waveTo, sun;
uniform float height, wind, night, gold, cloud;
uniform vec3 shoal[9];
// Vagas de vários rumos à volta do principal, com crista afiada e cava larga. Devolve o declive e a altura.
vec3 waves(vec2 p,float f){
  vec2 q=p*f;
  float swell=clamp(height/4.,.12,1.),chop=clamp(wind/45.,.10,1.);
  // as vagas andam em grupos: umas zonas mais cavadas do que outras
  float group=mix(.55,1.35,smoothstep(.25,.75,noise(q*.36+vec2(-t*.02,3.))));
  q+=.42*vec2(noise(q*.5+7.),noise(q*.5+21.));
  float w=2.9,amp=1.,sum=0.;vec3 s=vec3(0.);
  for(int i=0;i<9;i++){
    float k=float(i),turn=(fract(k*.618+.31)-.5)*(.55+k*.16);
    vec2 d=vec2(waveTo.x*cos(turn)-waveTo.y*sin(turn),waveTo.x*sin(turn)+waveTo.y*cos(turn));
    float a=amp*mix(swell,chop,clamp(k/5.,0.,1.));
    float x=dot(q,d)*w-t*sqrt(w)*.62+k*1.7,c=exp(sin(x)-1.);
    float slope=c*cos(x)*w*a;
    s+=vec3(d*slope,c*a);
    q-=d*slope*.022;
    // cada vaga ondula ao longo da crista, para não formar grelha
    q+=.10/sqrt(w)*vec2(noise(q*w*.33+k*5.),noise(q*w*.33+k*9.+3.));
    sum+=amp;amp*=.70;w*=1.43;
  }
  return vec3(s.xy*group*.16,s.z/sum*group);
}
void main(){
  vec2 p=world();
  float f,k;octaves(120.,f,k);
  vec3 s=mix(waves(p,f),waves(p,f*2.),k);
  vec3 n=normalize(vec3(-s.xy,1.));
  vec3 deep=mix(vec3(.020,.165,.235),vec3(.014,.080,.122),night),mid=mix(vec3(.040,.290,.365),vec3(.026,.130,.182),night),lit=mix(vec3(.130,.520,.560),vec3(.060,.225,.290),night);
  deep=mix(deep,vec3(.075,.150,.215),gold);mid=mix(mid,vec3(.13,.23,.30),gold);lit=mix(lit,vec3(.34,.35,.38),gold*.7);
  float near=0.;
  for(int i=0;i<9;i++){vec2 q=(p-shoal[i].xy)/shoal[i].z;near=max(near,exp(-dot(q,q)*1.3));}
  // manchas largas, como correntes e fundos vistos do ar
  float field=fbm(p*5.5+vec2(t*.002,1.7));
  vec3 col=mix(deep,mid,clamp(smoothstep(.22,.72,field)*.75+near*.55,0.,1.));
  float facing=dot(n.xy,sun);
  col=mix(col,lit,clamp(facing*.62+.05,0.,.6)+smoothstep(.35,.9,s.z)*.16);
  col*=1.+clamp(facing,-.5,0.)*.45;
  float glint=pow(max(dot(n,normalize(vec3(sun*.62,.78))),0.),64.);
  col+=mix(vec3(.62,.80,.82),vec3(1.,.72,.46),gold)*glint*mix(.36,.12,night)*(1.-.6*cloud);
  // carneirinhos: espuma rendada nas cristas mais altas, só com vento
  float blow=smoothstep(14.,55.,wind);
  if(blow>0.){
    vec2 c=vec2(dot(p,waveTo),dot(p,vec2(-waveTo.y,waveTo.x)))*f*(1.+k);
    float lace=fbm(vec2(c.x*34.-t*.9,c.y*15.)),patch_=smoothstep(.62-.14*blow,.80,noise(c*3.6+vec2(-t*.30,2.)));
    float cap=smoothstep(.34,.60,s.z)*smoothstep(.45,.68,lace)*patch_*blow;
    col=mix(col,mix(vec3(.88,.96,.96),vec3(.42,.54,.60),night),cap*.8);
  }
  col*=1.-.22*length(v-.5);
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;

const COAST = `${NOISE}
uniform sampler2D coast;
uniform vec2 size;      // largura e altura do quadro, em larguras da imagem
uniform float t, wave, night;
uniform vec2 waveFrom;
float dist(vec2 uv){return (1.-texture2D(coast,uv).r)*${REACH.toFixed(2)};}
void main(){
  vec2 p=v*size;
  float d=dist(v),sea=smoothstep(.002,.006,d);
  vec4 c=vec4(0.);
  float h=clamp(wave/6.,0.,1.);
  vec2 e=vec2(.012)/size;
  vec2 g=vec2(dist(v+vec2(e.x,0.))-dist(v-vec2(e.x,0.)),dist(v+vec2(0.,e.y))-dist(v-vec2(0.,e.y)));
  vec2 n=length(g)>1e-4?normalize(g):vec2(0.);
  float facing=length(waveFrom)>.5?mix(.12,1.,smoothstep(-.5,.75,dot(n,waveFrom))):.7;
  float reach=mix(.012,.066,h)*mix(.7,1.2,facing);
  // as vagas apertam e empinam-se ao chegar a terra
  float near=pow(clamp(d/.2,0.,1.),.72)*.2;
  float s=sin(near*mix(330.,190.,h)+t*1.05+fbm(p*9.)*6.);
  float broken=smoothstep(.28,.62,fbm(p*22.+t*.05));
  float crest=smoothstep(mix(.80,.30,h),1.,s)*broken*exp(-d/reach);
  float lace=smoothstep(.40,.72,fbm(p*46.+n*t*.10))*exp(-d/(reach*.55))*smoothstep(-.4,.9,s);
  float wash=exp(-d/(reach*.26))*smoothstep(.22,.7,fbm(p*30.-t*.12))*(.35+.65*h);
  over(c,mix(vec3(.88,.96,.96),vec3(.46,.60,.68),night),sea*facing*(crest*mix(.45,1.,h)+lace*.5*h+wash*.9));
  gl_FragColor=c;
}`;

const SKY = `${NOISE}${WORLD}
uniform vec2 windTo;
uniform vec4 isle[9];   // posição, nuvens, chuva
uniform vec2 ground[9]; // meio tamanho de cada ilha: por cima dela o céu abre um pouco, para se ver a terra
uniform vec4 label[9];  // centro e meio tamanho, em píxeis
uniform float wind, night, gold, flash, moving, frame;
float layer(vec2 p,float f,float mid){
  vec2 q=p*f-windTo*t*(.010+wind*.0011);
  float w=fbm(q*1.6+t*.008);
  float body=fbm(q+.75*w),puffs=fbm(q*4.3+w-windTo*t*.02);
  return body*.80+puffs*.24;
}
float streaks(vec2 p,vec2 dir,float rows,float len,float speed,float rare){
  float along=dot(p,dir),across=dot(p,vec2(-dir.y,dir.x))*rows;
  float row=floor(across),r=hash(vec2(row,3.7)),x=along*len-t*speed*(.7+.6*r)+r*17.;
  float on=step(rare,hash(vec2(row,floor(x)))),s=fract(x);
  return on*smoothstep(.0,.5,s)*smoothstep(.55,.5,s)*smoothstep(.30,.05,abs(fract(across)-.5));
}
void main(){
  vec2 p=world(),px=vec2(v.x,1.-v.y)*res;
  float cloud=0.,rain=0.,sum=0.;
  for(int i=0;i<9;i++){vec2 q=p-isle[i].xy;float w=1./(dot(q,q)+.0009);w*=w;cloud+=w*isle[i].z;rain+=w*isle[i].w;sum+=w;}
  cloud/=sum;rain/=sum;
  float clear=1.;
  for(int i=0;i<9;i++){vec2 q=(px-label[i].xy)/max(label[i].zw,1.);clear=min(clear,mix(1.,smoothstep(.4,2.6,length(q)),step(1.,label[i].z)));}
  clear*=mix(1.,smoothstep(20.,150.,px.y)*smoothstep(10.,150.,res.y-px.y),frame);
  float f,k;octaves(230.,f,k);
  float mid=mix(.80,.41,cloud);
  vec2 o=vec2(-.8,.9)*26.*per;
  float c0=mix(layer(p,f,mid),layer(p,f*2.,mid),k),c1=mix(layer(p+o*.45,f,mid),layer(p+o*.45,f*2.,mid),k),c2=mix(layer(p+o,f,mid),layer(p+o,f*2.,mid),k);
  float light=clamp(.50+(c0-c1)*5.5+(c0-mid)*1.1,0.,1.);
  c0=smoothstep(mid-.05,mid+.19,c0);c2=smoothstep(mid-.05,mid+.19,c2);
  float land=1.;for(int i=0;i<9;i++){vec2 q=(p-isle[i].xy)/ground[i];land=min(land,mix(.62,1.,smoothstep(.55,1.15,length(q))));}
  float on=smoothstep(.02,.18,cloud);
  vec4 c=vec4(0.);
  over(c,vec3(.005,.04,.07),c2*.36*on*(1.-.45*night));
  vec3 white=mix(vec3(.985,.985,.965),vec3(1.,.80,.62),gold*.8),grey=mix(vec3(.60,.68,.73),vec3(.50,.46,.52),gold);
  grey=mix(grey,vec3(.40,.47,.53),clamp(rain*.35,0.,.8));
  vec3 col=mix(mix(grey,white,light),mix(vec3(.10,.17,.23),vec3(.31,.40,.48),light),night);
  col+=flash*vec3(.55,.60,.75)*c0;
  over(c,col,c0*on*mix(.88,.66,cloud)*mix(1.,.60,night)*mix(.38,1.,clear)*land);
  if(moving>.5&&rain>.05){
    float r=clamp(rain/3.,0.,1.);vec2 q=px/900.,fall=normalize(vec2(windTo.x*.45,1.));
    float drops=streaks(q,fall,230.,15.,6.5,mix(.86,.42,r))+.7*streaks(q+.37,fall,150.,10.,5.2,mix(.88,.45,r));
    over(c,vec3(.82,.91,.97),drops*smoothstep(.05,.4,rain)*mix(.22,.5,r)*mix(.35,1.,clear));
  }
  gl_FragColor=c;
}`;

const toward = (fromDeg: number): [number, number] => {
  const a = (fromDeg * Math.PI) / 180;
  return [-Math.sin(a), -Math.cos(a)];
};
type Program = { use(): void; at: Record<string, WebGLUniformLocation | null> };

function context(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const build = (fragment: string): Program | null => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const at: Program["at"] = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(program, i)!.name.replace("[0]", "");
      at[name] = gl.getUniformLocation(program, name);
    }
    return { use: () => gl.useProgram(program), at };
  };
  const fit = (scale: number) => {
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return w > 0 && h > 0;
  };
  return { gl, build, fit };
}

type Options = { ocean: HTMLCanvasElement; sky: HTMLCanvasElement; wind: HTMLCanvasElement; items: Item[]; view(): View; focus(): number | null };

/** Devolve null sem WebGL: as imagens e o texto continuam a dizer tudo. */
export async function createScene({ ocean, sky, wind, items, view, focus }: Options) {
  const low = context(ocean), high = context(sky), air = wind.getContext("2d");
  const sea = low?.build(OCEAN), coast = high?.build(COAST), clouds = high?.build(SKY);
  if (!low || !high || !air || !sea || !coast || !clouds) return null;
  const { gl } = high;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const textures = await Promise.all(items.map(async (item) => {
    const image = new Image();
    image.src = item.coastUrl;
    await image.decode();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return { texture, ratio: image.height / image.width };
  }));

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true, frame = 0, last = 0, time = 40, level = weak() ? SCALES.length : 0, slow = 0, flash = 0;
  /** O que a cena mostra vai atrás do que foi pedido, para a régua das horas deslizar em vez de saltar. */
  const shown = items.map(() => ({ cloud: 0, rain: 0 }));
  const air0 = { wx: 0, wy: -1, wind: 0, sx: 0, sy: -1, height: 0, night: 1, gold: 0, cloud: 0 };
  let first = true;

  function settle(k: number) {
    const f = focus(), use = items.map((it, i) => ({ w: it.weather, i })).filter((x) => x.w && (f === null || x.i === f));
    items.forEach((it, i) => {
      const w = (f === null ? it : items[f]!).weather;
      shown[i]!.cloud += ((w?.cloud ?? 0) / 100 - shown[i]!.cloud) * k;
      shown[i]!.rain += ((w?.rain ?? 0) - shown[i]!.rain) * k;
    });
    if (!use.length) return;
    const goal = { wx: 0, wy: 0, wind: 0, sx: 0, sy: 0, height: 0, night: 0, gold: 0, cloud: 0 };
    for (const { w } of use) {
      const [x, y] = toward(w!.windFromDeg), n = use.length;
      goal.wx += (x * w!.wind) / n; goal.wy += (y * w!.wind) / n; goal.wind += w!.wind / n;
      const [a, b] = w!.wave?.fromDeg == null ? [x, y] : toward(w!.wave.fromDeg);
      goal.sx += a / n; goal.sy += b / n; goal.height += (w!.wave?.height ?? 0) / n;
      goal.night += w!.night / n; goal.cloud += w!.cloud / 100 / n;
      goal.gold += (w!.night > 0.1 && w!.night < 0.9 ? 1 : 0) / n;
    }
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) air0[key] += (goal[key] - air0[key]) * k;
  }
  const unit = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

  function draw() {
    const scale = Math.min(devicePixelRatio, SCALES[level] ?? STILL_SCALE);
    if (!low!.fit(scale) || !high!.fit(scale)) return;
    const W = sky.clientWidth, H = sky.clientHeight, at = view(), px = sky.width / W;
    const centre = (r: Rect) => [at.x + (r.x + r.w / 2) * at.per, -(at.y + (r.y + r.h / 2) * at.per)];
    const windTo = unit(air0.wx, air0.wy);

    const o = low!.gl;
    sea!.use();
    o.viewport(0, 0, ocean.width, ocean.height);
    o.uniform2f(sea!.at.res!, W, H); o.uniform2f(sea!.at.org!, at.x, at.y); o.uniform1f(sea!.at.per!, at.per); o.uniform1f(sea!.at.t!, time);
    o.uniform2f(sea!.at.waveTo!, ...unit(air0.sx, air0.sy)); o.uniform2f(sea!.at.sun!, -0.6, 0.8);
    o.uniform1f(sea!.at.height!, air0.height); o.uniform1f(sea!.at.wind!, air0.wind);
    o.uniform1f(sea!.at.night!, air0.night); o.uniform1f(sea!.at.gold!, air0.gold); o.uniform1f(sea!.at.cloud!, air0.cloud);
    o.uniform3fv(sea!.at.shoal!, items.flatMap(({ rect: r }) => [...centre(r), Math.max(r.w, r.h) * at.per * 0.75]));
    o.drawArrays(o.TRIANGLES, 0, 3);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    coast!.use();
    gl.uniform1f(coast!.at.t!, time);
    const width = 1 + 2 * PAD, only = focus();
    items.forEach(({ weather, rect }, i) => {
      if (!weather?.wave || (only !== null && only !== i)) return;
      const { texture, ratio } = textures[i]!;
      const qw = rect.w * width, qh = qw * ratio;
      const x0 = rect.x + rect.w / 2 - qw / 2, y0 = rect.y + rect.h / 2 - qh / 2;
      if (x0 > W || y0 > H || x0 + qw < 0 || y0 + qh < 0) return;
      gl.viewport(Math.round(x0 * px), Math.round(sky.height - (y0 + qh) * px), Math.round(qw * px), Math.round(qh * px));
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform2f(coast!.at.size!, width, width * ratio);
      gl.uniform1f(coast!.at.wave!, weather.wave.height);
      gl.uniform1f(coast!.at.night!, weather.night);
      const [x, y] = weather.wave.fromDeg == null ? [0, 0] : toward(weather.wave.fromDeg);
      gl.uniform2f(coast!.at.waveFrom!, -x, -y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });

    clouds!.use();
    gl.viewport(0, 0, sky.width, sky.height);
    gl.uniform2f(clouds!.at.res!, W, H); gl.uniform2f(clouds!.at.org!, at.x, at.y); gl.uniform1f(clouds!.at.per!, at.per); gl.uniform1f(clouds!.at.t!, time);
    gl.uniform2f(clouds!.at.windTo!, ...windTo); gl.uniform1f(clouds!.at.wind!, air0.wind);
    gl.uniform1f(clouds!.at.night!, air0.night); gl.uniform1f(clouds!.at.gold!, air0.gold); gl.uniform1f(clouds!.at.flash!, flash);
    gl.uniform1f(clouds!.at.moving!, still.matches || level >= SCALES.length ? 0 : 1);
    gl.uniform1f(clouds!.at.frame!, only === null ? 1 : 0);
    gl.uniform4fv(clouds!.at.isle!, items.flatMap(({ rect }, i) => [...centre(rect), shown[i]!.cloud, shown[i]!.rain]));
    gl.uniform2fv(clouds!.at.ground!, items.flatMap(({ rect: r }) => [(r.w / 2) * at.per, (r.h / 2) * at.per]));
    gl.uniform4fv(clouds!.at.label!, items.flatMap(({ label }) => (label ? [label.x, label.y, 62, 26] : [0, 0, 0, 0])));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* Vento: cada partícula segue o vento interpolado das ilhas à volta e deixa rasto. */
  type Mote = { x: number; y: number; life: number };
  let motes: Mote[] = [], seen: View = { x: 0, y: 0, per: 0 };
  function blow(dt: number) {
    const W = wind.clientWidth, H = wind.clientHeight, at = view();
    if (wind.width !== W || wind.height !== H) { wind.width = W; wind.height = H; }
    const moved = at.x !== seen.x || at.y !== seen.y || at.per !== seen.per;
    seen = at;
    if (moved || level >= 2) { air!.clearRect(0, 0, W, H); if (level >= 2) return; }
    const count = Math.round(((W * H) / 4200) * (level ? 0.5 : 1));
    while (motes.length < count) motes.push({ x: Math.random() * W, y: Math.random() * H, life: Math.random() });
    motes.length = count;
    air!.globalCompositeOperation = "destination-out";
    air!.fillStyle = "rgb(0 0 0 / 0.07)";
    air!.fillRect(0, 0, W, H);
    air!.globalCompositeOperation = "source-over";
    const f = focus();
    const field = items.flatMap(({ rect: r, weather: w }, i) => {
      if (!w || (f !== null && f !== i)) return [];
      const [x, y] = toward(w.windFromDeg);
      return [{ cx: r.x + r.w / 2, cy: r.y + r.h / 2, vx: x * w.wind, vy: -y * w.wind }];
    });
    if (!field.length) return;
    const groups: Path2D[] = [new Path2D(), new Path2D(), new Path2D()];
    for (const m of motes) {
      let vx = 0, vy = 0, sum = 0;
      for (const p of field) { const w = 1 / ((m.x - p.cx) ** 2 + (m.y - p.cy) ** 2 + 2500); vx += p.vx * w; vy += p.vy * w; sum += w; }
      vx /= sum; vy /= sum;
      const speed = Math.hypot(vx, vy), wobble = Math.sin(m.y * 0.012 + time * 0.5) * 0.14 + Math.sin(m.x * 0.017 - time * 0.35) * 0.1;
      const nx = m.x + (vx - vy * wobble) * dt * 2.3, ny = m.y + (vy + vx * wobble) * dt * 2.3;
      const g = groups[speed < 18 ? 0 : speed < 40 ? 1 : 2]!;
      if (speed > 1) { g.moveTo(m.x, m.y); g.lineTo(nx, ny); }
      m.x = nx; m.y = ny; m.life += dt * 0.28;
      if (m.life > 1 || nx < -5 || ny < -5 || nx > W + 5 || ny > H + 5) { m.x = Math.random() * W; m.y = Math.random() * H; m.life = Math.random() * 0.4; }
    }
    groups.forEach((g, i) => { air!.strokeStyle = `rgb(232 246 250 / ${[0.2, 0.34, 0.5][i]})`; air!.lineWidth = [0.8, 1, 1.25][i]!; air!.stroke(g); });
  }

  function loop(now: number) {
    frame = 0;
    if (now - last >= FRAME_MS - 2) {
      // Em aparelhos fracos, a página responder vale mais do que a animação.
      const gap = now - last, dt = Math.min(gap, 100) / 1000;
      if (last) slow = gap > 400 ? slow + 2 : gap > SLOW_MS ? slow + 1 : Math.max(0, slow - 0.25);
      if (slow >= 4) { level = Math.min(SCALES.length, level + (gap > 400 ? 2 : 1)); slow = 0; }
      time += dt;
      last = now;
      const only = focus(), storm = items.some((i, k) => i.weather?.thunder && (only === null || only === k));
      flash = flash > 0.02 ? flash * 0.8 : storm && Math.random() < dt * 0.16 ? 1 : 0;
      settle(0.1);
      draw();
      blow(dt);
    }
    schedule();
  }
  let covered = false;
  /** Só há animação com o separador à vista, o mapa no ecrã e movimento permitido. */
  function schedule() {
    sky.dataset.nivel = String(level);
    const run = visible && !covered && !document.hidden && !still.matches && level < SCALES.length && items.some((i) => i.weather);
    if (run && !frame) frame = requestAnimationFrame(loop);
    if (!run) { cancelAnimationFrame(frame); frame = 0; last = 0; } // uma pausa não conta como atraso
    if (!run) wind.getContext("2d")!.clearRect(0, 0, wind.width, wind.height);
    return run;
  }
  let pending = 0;
  /** Chamar depois de mudar `weather`, `rect` ou a câmara. Junta vários pedidos num só desenho. */
  const refresh = () => {
    if (pending || covered) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const ready = items.some((i) => i.weather);
      if (first || still.matches || level >= SCALES.length) { settle(1); first = !ready; }
      draw();
      schedule();
    });
  };
  new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; schedule(); }).observe(sky);
  new ResizeObserver(refresh).observe(sky);
  document.addEventListener("visibilitychange", schedule);
  still.addEventListener("change", refresh);
  let rest = 0;
  /** Durante o movimento da câmara desenha-se logo, para as camadas não andarem atrás do mapa. No modo parado, o céu esconde-se e volta no fim. */
  const moved = () => {
    if (first) return refresh();
    if (level < SCALES.length) return draw();
    sky.style.visibility = "hidden";
    clearTimeout(rest);
    rest = window.setTimeout(() => { sky.style.visibility = ""; refresh(); }, 140);
  };
  return { refresh, moved, cover(value: boolean) {
    if (covered === value) return;
    covered = value;
    if (!value) { first = true; refresh(); }
    else schedule();
  } };
}
