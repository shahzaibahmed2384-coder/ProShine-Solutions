/* ProShine Solutions: scroll-driven 3D house (roof > living room > driveway > city map).
   Everything is generated in code, so there are no model or texture downloads.
   index.html calls ProShine3D.start(canvas) and falls back to photos if it returns null. */
window.ProShine3D = { start(canvas) {
'use strict';
if (!window.THREE) return null;
const T = THREE;
const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer:coarse)').matches;
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !/[?&]force3d/.test(location.search) });
} catch (e) { return null; }
if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return null; }

let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(36, 1, 0.1, 400);
scene.fog = new T.Fog(0x0b1f3a, 30, 110);

/* ---------- helpers ---------- */
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new T.Vector3(x, y, z);
/* smooth curve through [x, y] points */
const curve = pts => x => {
  if (x <= pts[0][0]) return pts[0][1];
  const n = pts.length - 1;
  if (x >= pts[n][0]) return pts[n][1];
  let i = 0; while (x > pts[i + 1][0]) i++;
  const m = k => k <= 0 || k >= n ? 0 : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0]);
  const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
  const m0 = i === 0 ? (pts[1][1] - pts[0][1]) / h : m(i), m1 = i === n - 1 ? (pts[n][1] - pts[n - 1][1]) / h : m(i + 1);
  return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m1;
};
const paint = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
};
const mats = [];
const std = (color, roughness = .8, metalness = 0, more = {}) => { const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...more }); mats.push(m); return m; };
const phys = o => { const m = new T.MeshPhysicalMaterial(o); mats.push(m); return m; };
const add = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true, receive = true) => {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
};
const box = (p, w, h, d, x, y, z, mat, cast, rec) => add(p, new T.BoxGeometry(w, h, d), mat, x, y, z, cast, rec);
/* merge duplicate points so that shading is smooth */
const weld = g => {
  const p = g.attributes.position, idx = g.index.array, map = new Map(), pos = [], re = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 5000)).join();
    if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    re.push(map.get(k));
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  o.setIndex(Array.from(idx, i => re[i])); o.computeVertexNormals(); return o;
};
/* rounded, slightly puffed box: cushions and upholstery */
const soft = (w, h, d, r, puff = 0, n = 14) => {
  const g = new T.BoxGeometry(w, h, d, n, Math.max(6, n >> 1), n), p = g.attributes.position, v = V();
  /* pull grid lines towards the edges so the rounding is well sampled */
  const warp = (a, half) => { const t = clamp(a / half, -1, 1); return half * Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.6)); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); v.set(warp(v.x, w / 2), warp(v.y, h / 2), warp(v.z, d / 2));
    const nx = v.x / (w / 2), ny = v.y / (h / 2), nz = v.z / (d / 2);
    const c = V(clamp(v.x, r - w / 2, w / 2 - r), clamp(v.y, r - h / 2, h / 2 - r), clamp(v.z, r - d / 2, d / 2 - r));
    const o = v.clone().sub(c); if (o.lengthSq() > 1e-9) o.setLength(r);
    v.copy(c).add(o);
    v.y += puff * ny * (1 - nx * nx) * (1 - nz * nz); v.z += puff * .7 * nz * (1 - nx * nx) * (1 - ny * ny);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return weld(g);
};
const join = list => {
  const pos = [], nor = [], uv = [], idx = []; let b = 0;
  for (const g of list) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    if (g.index) for (const i of g.index.array) idx.push(i + b); else for (let i = 0; i < P.count; i++) idx.push(i + b);
    b += P.count;
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o;
};

/* ---------- shader additions: dirt, water, foam ---------- */
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return ns(p)*.5+ns(p*2.03)*.27+ns(p*4.1)*.15+ns(p*8.3)*.08;}
vec3 bumpN(vec3 p,vec3 n,float h,vec2 dh){vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a);
return normalize(abs(d)*n-sign(d)*((dFdx(h)+dh.x)*a+(dFdy(h)+dh.y)*b));}
/* water beads: height, and exact per-pixel slope so they stay round */
float beads(vec2 p,float dens){float aa=1.-smoothstep(.18,.5,max(fwidth(p.x),fwidth(p.y)));if(aa<=0.)return 0.;vec2 i=floor(p),f=fract(p)-.5;vec2 o=vec2(h3(vec3(i,3.)),h3(vec3(i,9.)))-.5;
float r=.12+.24*h3(vec3(i,5.));float d=length(f-o*.45);return h3(vec3(i,1.))<dens?sqrt(max(0.,1.-d*d/(r*r)))*r*aa:0.;}
`;
const SLOPE = `vec2 beadD(vec2 p,float dens){vec2 x=dFdx(p),y=dFdy(p);float h=beads(p,dens);return vec2(beads(p+x,dens)-h,beads(p+y,dens)-h);}
float runs(vec3 q){return fbm(vec3(q.x*7.+ns(vec3(q.xy*2.,q.z))*1.2,q.y*1.4+q.z*2.6,q.z*.4));}
vec2 runD(vec3 q){vec3 x=vec3(dFdx(q.xy),0.),y=vec3(dFdy(q.xy),0.);float h=runs(q);return vec2(runs(q+x)-h,runs(q+y)-h);}
`;
const time = { value: 0 };
const wear = (mat, uniforms, code, bump) => {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { uT: time });
    s.vertexShader = 'varying vec3 vLP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    s.fragmentShader = 'varying vec3 vLP;uniform float uT;\n' + Object.keys(uniforms).map(k => `uniform float ${k};`).join('') + NOISE + SLOPE +
      s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wDirt=0.,wRough=roughness,wBump=0.;vec2 wDh=vec2(0.);\n' + code)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=wRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-wDirt;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? 'normal=bumpN(-vViewPosition,normal,wBump,wDh);' : ''}`)
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normal;\n#endif')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-wDirt;\n#endif');
  };
  mat.customProgramCacheKey = () => code;
  return mat;
};

/* ---------- sky and reflections ---------- */
const skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunC: { value: new T.Color() }, sunD: { value: V(0, 1, 0) } };
const skyGeo = new T.SphereGeometry(180, 32, 20);
const sky = new T.Mesh(skyGeo, new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sunD;${NOISE}
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,h),.62));
  float s=max(dot(n,normalize(sunD)),0.);c+=sunC*(pow(s,900.)*4.+pow(s,60.)*.35+pow(s,8.)*.16);
  float cl=fbm(vec3(n.xz/(n.y+.18)*1.5,2.));c=mix(c,mix(hor,vec3(1.),.35)*1.05,smoothstep(.52,.85,cl)*.3*smoothstep(.02,.3,h));
  gl_FragColor=vec4(c*1.35,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` }));
sky.frustumCulled = false; scene.add(sky);

{ /* reflection environment: soft sky plus studio strips that draw highlights on glass and paint */
  const env = new T.Scene();
  env.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({ side: T.BackSide,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){float h=normalize(d).y;vec3 c=mix(vec3(1.05,.86,.7),vec3(.2,.42,.78),smoothstep(0.,.55,h));
    c=mix(c,vec3(.045,.055,.07),smoothstep(.02,-.06,h));gl_FragColor=vec4(c,1.);}` })));
  const strip = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  strip(26, 3, 0, 24, 12, 7); strip(26, 2.2, 0, 26, -10, 5); strip(3, 16, 28, 12, 8, 4); strip(3, 14, -28, 12, 10, 3);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .015).texture; pm.dispose();
}
const sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
const hemi = new T.HemisphereLight(0xbcd8ff, 0x3a342c, .6);
const lamp = new T.PointLight(0xffc98a, 0, 12, 1.6), ceil = new T.PointLight(0xffe2bd, 0, 11, 1.4), port = new T.PointLight(0xdff4ff, 0, 12, 1.5);
lamp.position.set(-3.7, 1.95, -1.9); ceil.position.set(-.6, 2.8, .4); port.position.set(6.4, 2.7, 1);
scene.add(sun, sun.target, hemi, lamp, ceil, port);

/* ---------- the house ---------- */
const house = new T.Group(); scene.add(house);
const white = std(0xe9ecee, .85), dark = std(0x1b2430, .55, .3), conc = std(0x9aa3ab, .92);
const woodTex = paint(1024, 1024, (c, w, h) => {
  for (let r = 0; r < 8; r++) { const y = r * h / 8, off = (r % 2) * w / 4 + (r * 97) % 120;
    for (let k = -1; k < 3; k++) { const x = off + k * w / 2, l = 40 + rnd() * 12; c.fillStyle = `hsl(${26 + rnd() * 6},${34 + rnd() * 8}%,${l}%)`; c.fillRect(x, y, w / 2, h / 8);
      for (let g = 0; g < 34; g++) { c.fillStyle = `hsla(24,40%,${l - 16}%,${rnd() * .22})`; c.fillRect(x + rnd() * w / 2, y + rnd() * h / 8, 60 + rnd() * 260, 1 + rnd() * 1.6); }
      c.fillStyle = 'rgba(20,10,4,.55)'; c.fillRect(x, y, 2, h / 8); } c.fillStyle = 'rgba(20,10,4,.55)'; c.fillRect(0, y, w, 2); } });
woodTex.wrapS = woodTex.wrapT = T.RepeatWrapping;
const floorTex = woodTex.clone(); floorTex.repeat.set(2.2, 1.7); floorTex.needsUpdate = true;
const slatTex = paint(512, 256, (c, w, h) => { for (let i = 0; i < 16; i++) { const l = 30 + rnd() * 10; c.fillStyle = `hsl(25,42%,${l}%)`; c.fillRect(i * 32, 0, 32, h);
  for (let g = 0; g < 10; g++) { c.fillStyle = `hsla(22,45%,${l - 12}%,.25)`; c.fillRect(i * 32 + rnd() * 28, 0, 1.5, h); } c.fillStyle = '#0c0805'; c.fillRect(i * 32, 0, 4, h); } });
slatTex.wrapS = T.RepeatWrapping;
const slat = n => { const t = slatTex.clone(); t.repeat.set(n, 1); t.needsUpdate = true; return std(0xffffff, .7, 0, { map: t }); };
const windowGlow = new T.MeshStandardMaterial({ color: 0x18222e, roughness: .08, metalness: .2, emissive: 0xffc27a, emissiveIntensity: .8 }); mats.push(windowGlow);
const led = new T.MeshBasicMaterial({ color: 0xfff1d6 });

/* living room shell */
box(house, 8.4, .15, 6.8, -1, .075, 0, conc);
const floor = box(house, 7, .02, 5.6, -1, .16, -.2, std(0xffffff, .42, 0, { map: floorTex }), false);
const wallIn = std(0xdcd6cc, .95);
box(house, 7.4, 3, .2, -1, 1.65, -3.1, wallIn); box(house, .2, 3, 5.8, -4.6, 1.65, -.2, wallIn); box(house, .2, 3, 3.2, 2.6, 1.65, -1.5, wallIn);
box(house, .24, 3, 5.9, -4.72, 1.65, -.2, white); box(house, .2, 3, 3.3, 2.75, 1.65, -1.5, slat(1.6));
box(house, 8.9, .32, 7.2, -1, 3.3, 0, white);
box(house, 8.5, .02, 6.8, -1, 3.47, 0, std(0x7e878f, .95), false);
box(house, 7, .02, 5.6, -1, 3.12, -.2, wallIn, false);
for (const [w, d, x, z] of [[8.9, .12, -1, 3.54], [8.9, .12, -1, -3.54], [.12, 7.2, 3.39, 0], [.12, 7.2, -5.39, 0]]) box(house, w, .16, d, x, 3.53, z, dark);
for (const x of [-4.55, -2.9, 2.55]) box(house, .07, 2.96, .1, x, 1.64, 2.6, dark);
box(house, 7.2, .08, .12, -1, 3.1, 2.6, dark); box(house, 7.6, .025, .04, -1, 3.13, 3.3, led, false, false);
add(house, new T.PlaneGeometry(1.6, 2.92), phys({ color: 0xffffff, roughness: .03, transparent: true, opacity: .14, depthWrite: false }), -3.72, 1.64, 2.6, false, false);
/* upper floor */
box(house, 2.9, 2.5, 4.2, -3.85, 4.7, -1.3, white); box(house, 3.2, .2, 4.6, -3.85, 6.02, -1.25, dark);
box(house, 1.9, 1.5, .06, -3.75, 4.75, .82, windowGlow, false); box(house, .05, 1.5, .1, -3.75, 4.75, .83, dark, false); box(house, .06, 1.3, 1.6, -2.39, 4.75, -1.4, windowGlow, false);
/* carport */
box(house, 6.6, 2.9, .3, 6.6, 1.45, -2.4, slat(5)); box(house, 7.1, .22, 5.2, 6.75, 3.02, -.4, white); box(house, 6.7, .02, 4.9, 6.75, 2.9, -.4, std(0xcfd5da, .9), false);
box(house, .16, 2.95, .16, 10.05, 1.47, 1.9, dark);
box(house, 6, .02, .05, 6.7, 2.885, -.9, led, false, false); box(house, 6, .02, .05, 6.7, 2.885, .9, led, false, false);

/* ground: lawn, paving and a wet driveway that mirrors the car */
const grassTex = paint(512, 512, (c, w, h) => { c.fillStyle = '#2c4a2a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { c.fillStyle = `hsla(${92 + rnd() * 26},${28 + rnd() * 22}%,${16 + rnd() * 20}%,.7)`; c.fillRect(rnd() * w, rnd() * h, 1.4, 2 + rnd() * 4); } });
grassTex.wrapS = grassTex.wrapT = T.RepeatWrapping; grassTex.repeat.set(.35, .35);
const DX = 6.8, DZ = 2.6, DW = 7.2, DD = 8.4;
const hole = new T.Shape([[-90, -90], [90, -90], [90, 90], [-90, 90]].map(p => new T.Vector2(...p)));
hole.holes.push(new T.Path([[DX - DW / 2, -DZ - DD / 2], [DX - DW / 2, -DZ + DD / 2], [DX + DW / 2, -DZ + DD / 2], [DX + DW / 2, -DZ - DD / 2]].map(p => new T.Vector2(...p))));
add(house, new T.ShapeGeometry(hole), std(0xffffff, 1, 0, { map: grassTex }), 0, 0, 0, false).rotation.x = -Math.PI / 2;
const paveTex = paint(1024, 1024, (c, w, h) => { c.fillStyle = '#6d747b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const l = 32 + rnd() * 28; c.fillStyle = `hsla(210,5%,${l}%,.28)`; c.fillRect(rnd() * w, rnd() * h, 2, 2); }
  c.fillStyle = 'rgba(18,22,27,.75)'; for (let i = 0; i <= 4; i++) { c.fillRect(i * w / 4 - 2, 0, 4, h); c.fillRect(0, i * h / 4 - 2, w, 4); } });
paveTex.wrapS = paveTex.wrapT = T.RepeatWrapping;
const wetU = { uWet: { value: 0 } };
const drive = wear(phys({ color: 0xffffff, map: paveTex, roughness: .85, transparent: true, clearcoat: .5, clearcoatRoughness: .12 }), wetU, `
  float pud=fbm(vec3(vLP.xy*.75,4.));float wt=uWet*smoothstep(.36,.56,pud+.10*uWet);
  diffuseColor.rgb*=mix(1.,.5,uWet*.5+wt*.5);wRough=mix(.85,.06,wt);wDirt=1.-wt;
  float fr=length(vLP.xy/vec2(3.6,4.2));diffuseColor.a=1.-wt*.42*smoothstep(1.,.55,fr);
  wBump=wt*.0012*sin(28.*length(vLP.xy-vec2(-.6,-.4))-uT*5.)*ns(vec3(vLP.xy*3.,uT));`, true);
const driveMesh = add(house, new T.PlaneGeometry(DW, DD), drive, DX, .001, DZ, false); driveMesh.rotation.x = -Math.PI / 2;
const pathMat = std(0xb4bbc1, .9); for (let i = 0; i < 6; i++) box(house, 1.5, .06, .62, -.4 + (i % 2) * .12, .03, 4.1 + i * .85, pathMat, false);

/* planting: thousands of instanced leaves instead of cartoon blobs */
{
  const n = small ? 3200 : 8000, leafTex = paint(256, 256, (c, w) => { c.clearRect(0, 0, w, w); for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 100, l = 58 + rnd() * 40; c.save(); c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(rnd() * 6.283); c.fillStyle = `hsl(${88 + rnd() * 30},${24 + rnd() * 18}%,${l}%)`; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(11, -3, 0, 20); c.quadraticCurveTo(-11, -3, 0, -20); c.fill(); c.restore(); } }),
    leaf = new T.InstancedMesh(new T.PlaneGeometry(.36, .36), std(0xffffff, .75, 0, { side: T.DoubleSide, map: leafTex, alphaTest: .4 }), n);
  const m = new T.Object3D(), col = new T.Color();
  const beds = [[-7.6, 3.1, -1, 1.7, 2.3, 1.7, 3], [-9.5, 3.8, -6, 2.3, 3, 2.3, 3], [12.6, 3.4, -4, 2, 2.6, 2, 3], [2.4, 4.4, -8.5, 2.5, 3.2, 2.3, 3], [8, 4.2, -8, 2.4, 3, 2.2, 3],
    [-3.6, .45, 4.1, 1.9, .42, .38, 1.3], [1.75, .42, 4.1, 1, .4, .38, .8], [11.1, .5, 2.6, .4, .5, 3, 1.5]];
  const tot = beds.reduce((a, b) => a + b[6], 0); let k = 0;
  for (const [x, y, z, a, b, c, share] of beds) for (let i = 0, q = Math.floor(n * share / tot); i < q && k < n; i++, k++) {
    const u = rnd() * 2 - 1, f = rnd() * 6.283, s = Math.sqrt(1 - u * u), r = .62 + .38 * Math.sqrt(rnd()), lump = .8 + .2 * Math.sin(f * 3 + u * 5);
    m.position.set(x + a * r * lump * s * Math.cos(f), Math.max(.05, y + b * r * lump * u), z + c * r * lump * s * Math.sin(f));
    m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); m.scale.setScalar(b < 1 ? .5 + rnd() * .35 : 1.1 + rnd() * .9); m.updateMatrix(); leaf.setMatrixAt(k, m.matrix);
    leaf.setColorAt(k, col.setHSL(.27 + rnd() * .06, .34 + rnd() * .16, .17 + rnd() * .15 + u * .05));
  }
  leaf.count = k; leaf.castShadow = true; leaf.receiveShadow = true; leaf.frustumCulled = false; house.add(leaf);
  const bark = std(0x3d2e22, .95); for (const [x, y, z] of beds.slice(0, 5)) add(house, new T.CylinderGeometry(.09, .17, y, 8), bark, x, y / 2, z);
}

{ const g = new T.CylinderGeometry(88, 88, 1, 160, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) > 0 ? 3.4 + 1.5 * Math.sin(a * 5 + 1) + 1 * Math.sin(a * 11) + .7 * Math.sin(a * 23 + 2) + .35 * Math.sin(a * 47) : -1); }
  add(house, g, new T.MeshBasicMaterial({ color: 0x31506b, side: T.BackSide }), 0, 0, 0, false, false); }

/* ---------- 1. solar panels ---------- */
const solarU = { uF: { value: 4 }, uDust: { value: 1 } };
const array = new T.Group(); array.position.set(.75, 4.28, -.15); array.rotation.x = -Math.PI / 2 + .36; house.add(array);
const PW = 1.06, PH = 1.74, COLS = 4, ROWS = 2, AW = COLS * (PW + .03), AH = ROWS * (PH + .03);
{
  const cell = paint(768, 1260, (c, w, h) => {
    c.fillStyle = '#c9d3dd'; c.fillRect(0, 0, w, h); const mx = 14, my = 14, cw = (w - 2 * mx) / 6, ch = (h - 2 * my) / 10;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) {
      const x = mx + i * cw + 3, y = my + j * ch + 3, a = cw - 6, b = ch - 6, k = 13, g = c.createLinearGradient(x, y, x + a, y + b), l = rnd() * 3;
      g.addColorStop(0, `hsl(216,68%,${11 + l}%)`); g.addColorStop(1, `hsl(219,72%,${7 + l}%)`); c.fillStyle = g;
      c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + a - k, y); c.lineTo(x + a, y + k); c.lineTo(x + a, y + b - k); c.lineTo(x + a - k, y + b); c.lineTo(x + k, y + b); c.lineTo(x, y + b - k); c.lineTo(x, y + k); c.fill();
      c.fillStyle = 'rgba(190,206,224,.5)'; for (let q = 1; q < 5; q++) c.fillRect(x + a * q / 5 - .8, y, 1.6, b);
      c.fillStyle = 'rgba(150,175,205,.10)'; for (let q = 4; q < b; q += 5) c.fillRect(x, y + q, a, 1);
    } });
  const glass = wear(phys({ map: cell, roughness: .2, metalness: .25, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1 }), solarU, `
    float e=vLP.y-uF+(fbm(vec3(vLP.x*1.6,vLP.y*.6,uT*.35))-.5)*.75;
    float wet=smoothstep(0.,.05,e),film=wet*(1.-smoothstep(.5,2.1,e))*uDust;
    float grit=fbm(vec3(vLP.xy*3.2,1.)),fine=ns(vec3(vLP.xy*70.,2.));
    wDirt=(1.-wet)*uDust*clamp(-.02+grit*1.45+(fine-.5)*.22+.16*ns(vec3(vLP.x*9.,vLP.y*.8,6.)),.18,.93);
    vec3 dust=mix(vec3(.27,.18,.10),vec3(.50,.37,.23),grit*1.3)*(.85+.3*fine);
    vec2 ci=floor(vLP.xy*2.1),cf=fract(vLP.xy*2.1)-.5;float sp=h3(vec3(ci,7.));
    float drop=step(.84,sp)*smoothstep(.105,.085,length(cf*vec2(1.,.62))+.13*(ns(vec3(vLP.xy*19.,3.))-.5))*(1.-wet)*uDust;
    vec3 rq=vec3(vLP.xy,uT);float run=runs(rq);
    float bd=wet*smoothstep(.5,1.3,e)*(1.-smoothstep(2.6,4.4,e))*uDust;
    wBump=(1.-wet)*uDust*fine*.002;wDh=film*.022*runD(rq)+bd*.03*beadD(vLP.xy*15.,.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,dust,wDirt);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.8),drop);wDirt=max(wDirt,drop);
    float edge=wet*(1.-smoothstep(.0,.22,e))*uDust;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.9,.96),edge*(.35+.5*run));
    wRough=mix(mix(.2,.05,film),.95,wDirt);`, true);
  const faces = [], frames = [], alu = std(0xc6ccd2, .32, .9);
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = (i - (COLS - 1) / 2) * (PW + .03), y = (j - (ROWS - 1) / 2) * (PH + .03);
    faces.push(new T.PlaneGeometry(PW - .05, PH - .05).translate(x, y, .026));
    for (const [w, h, a, b] of [[PW, .03, 0, PH / 2 - .015], [PW, .03, 0, .015 - PH / 2], [.03, PH, PW / 2 - .015, 0], [.03, PH, .015 - PW / 2, 0]]) frames.push(new T.BoxGeometry(w, h, .05).translate(x + a, y + b, .008));
  }
  add(array, join(faces), glass); add(array, join(frames), alu); box(array, AW - .1, AH - .1, .02, 0, 0, -.01, dark);
  for (const x of [-1.9, 0, 1.9]) { const l = box(house, .05, 1.22, .05, .75 + x, 4.06, -1.72, alu); l.rotation.x = -.06; box(house, .05, .06, 3.4, .75 + x, 3.5, -.15, alu); }
}
/* soft brush on a water-fed pole */
const brush = new T.Group(); array.add(brush);
{
  const teal = std(0x0fa394, .45), pole = std(0xd8dde2, .25, .85), black = std(0x15191e, .6);
  add(brush, soft(.62, .11, .16, .035, 0, 8), teal, 0, 0, .15);
  const br = new T.InstancedMesh(new T.CylinderGeometry(.006, .009, .1, 5), std(0x0b7f86, .8), 260), m = new T.Object3D();
  for (let i = 0; i < 260; i++) { m.position.set((rnd() - .5) * .58, (rnd() - .5) * .13, .06); m.rotation.set(Math.PI / 2 + (rnd() - .5) * .35, 0, (rnd() - .5) * .35); m.updateMatrix(); br.setMatrixAt(i, m.matrix); } br.castShadow = true; brush.add(br);
  const p = new T.Group(); p.position.set(0, -.04, .2); p.rotation.x = -.3; brush.add(p);
  add(p, new T.CylinderGeometry(.02, .02, 5.4, 12), pole, 0, -2.7, 0); add(p, new T.CylinderGeometry(.031, .031, .24, 12), black, 0, -.5, 0); add(p, new T.CylinderGeometry(.031, .031, .24, 12), black, 0, -2.2, 0);
}

/* ---------- particles: water, steam and mist ---------- */
const dot = paint(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const particles = (parent, n, size, opacity, spawn, step) => {
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), P = Array.from({ length: n }, () => ({ p: V(0, -50, 0), v: V(), life: -rnd() }));
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ map: dot, size, transparent: true, opacity, depthWrite: false, color: 0xe8f6ff, sizeAttenuation: true }), pts = new T.Points(g, mat);
  pts.frustumCulled = false; pts.visible = false; parent.add(pts);
  return { mat, update(dt, on) {
    pts.visible = on; if (!on) return;
    for (let i = 0; i < n; i++) { const q = P[i]; q.life -= dt; if (q.life <= 0) { spawn(q); } else { step(q, dt); q.p.addScaledVector(q.v, dt); } q.p.toArray(pos, i * 3); }
    g.attributes.position.needsUpdate = true;
  } };
};
const K = small ? .5 : 1;
const splash = particles(array, Math.round(420 * K), .055, .8, q => { q.p.set(brush.position.x + (rnd() - .5) * .66, brush.position.y + (rnd() - .5) * .12, .07); q.v.set((rnd() - .5) * 1.1, -.4 - rnd() * 1.4, .25 + rnd() * .9); q.life = .25 + rnd() * .55; }, (q, dt) => { q.v.z -= 3.2 * dt; q.v.y -= 1.4 * dt; if (q.p.z < .04) q.v.z = Math.abs(q.v.z) * .2; });

/* ---------- 2. sofa and living room ---------- */
const sofaU = { uF: { value: -3 }, uDust: { value: 1 } };
const room = new T.Group(); room.position.set(-.9, .17, -1.35); house.add(room);
{
  const fabric = wear(phys({ color: 0xe4d9c8, roughness: .95, sheen: .6, sheenRoughness: .6, sheenColor: new T.Color(0xfff4e2) }), sofaU, `
    float e=uF-vLP.x+(ns(vec3(vLP.yz*5.,1.))-.5)*.16;float cl=smoothstep(-.02,.04,e);
    float weave=sin(vLP.x*420.)*sin((vLP.y+vLP.z)*420.)*(1.-smoothstep(.5,1.6,fwidth(vLP.x*420.)+fwidth((vLP.y+vLP.z)*420.)));float mott=fbm(vLP*7.);
    float st=smoothstep(.50,.62,fbm(vLP*2.3+4.))*.75+smoothstep(.60,.66,fbm(vLP*3.7+11.))*.6;
    wDirt=(1.-cl)*uDust;
    diffuseColor.rgb*=.93+.10*mott;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.52,.42),wDirt*.85);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.095,.05),clamp(st,0.,.85)*wDirt);
    float damp=cl*(1.-smoothstep(.05,.62,e))*uDust;diffuseColor.rgb*=1.-.22*damp;
    wRough=mix(.95,.6,damp);wBump=weave*.0009+mott*.004;`, true);
  const at = (g, x, y, z, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
  const parts = [at(soft(2.9, .3, .98, .06, 0, 16), 0, .27, 0), at(soft(2.9, .62, .26, .09, .01, 18), 0, .62, -.42, -.1),
    at(soft(.27, .52, 1.02, .09, .012, 14), -1.42, .42, .01), at(soft(.27, .52, 1.02, .09, .012, 14), 1.42, .42, .01)];
  for (const x of [-.86, 0, .86]) { parts.push(at(soft(.85, .2, .8, .06, .03, 18), x, .5, .1)); parts.push(at(soft(.84, .46, .22, .085, .045, 18), x, .79, -.2, -.2)); }
  add(room, join(parts), fabric);
  const navy = std(0x15355c, .9), tl = std(0x1a8f88, .9);
  const c1 = add(room, soft(.46, .44, .17, .06, .05, 14), navy, 1.02, .82, .06); c1.rotation.set(-.32, -.35, .1);
  const c2 = add(room, soft(.4, .38, .15, .055, .045, 14), tl, .74, .78, .17); c2.rotation.set(-.36, -.12, -.12);
  const leg = std(0x3b2617, .5); for (const x of [-1.3, 1.3]) for (const z of [-.36, .4]) add(room, new T.CylinderGeometry(.026, .018, .14, 10), leg, x, .07, z);
  const rug = paint(512, 384, (c, w, h) => { c.fillStyle = '#8d9aa5'; c.fillRect(0, 0, w, h); for (let i = 0; i < 30000; i++) { c.fillStyle = `hsla(205,12%,${45 + rnd() * 35}%,.35)`; c.fillRect(rnd() * w, rnd() * h, 2, 2); } c.strokeStyle = '#eef1f3'; c.lineWidth = 6; c.strokeRect(20, 20, w - 40, h - 40); });
  box(room, 4, .025, 2.5, 0, .012, .75, std(0xffffff, 1, 0, { map: rug }), false);
  /* lamp, table, art, plant */
  const brass = std(0xb08a4a, .3, .9); add(room, new T.CylinderGeometry(.16, .18, .03, 24), brass, -2.65, .015, -.5); add(room, new T.CylinderGeometry(.012, .012, 1.65, 8), brass, -2.65, .83, -.5);
  add(room, new T.CylinderGeometry(.17, .25, .32, 28, 1, true), new T.MeshStandardMaterial({ color: 0xfff0d8, emissive: 0xffc27d, emissiveIntensity: 1.5, side: T.DoubleSide }), -2.65, 1.75, -.5, false);
  const art = paint(512, 340, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f3dcc0'); g.addColorStop(.55, '#e9b48a'); g.addColorStop(1, '#2d6f7c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff3dd'; c.beginPath(); c.arc(350, 120, 34, 0, 7); c.fill(); ['#5c8c93', '#2f6372', '#173b52'].forEach((f, k) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, 190 + k * 42 + Math.sin(x * .013 * (k + 1) + k * 2) * 32); c.lineTo(w, h); c.fill(); }); });
  box(room, 1.7, 1.12, .04, .1, 1.98, -1.62, dark); add(room, new T.PlaneGeometry(1.6, 1.02), std(0xffffff, .6, 0, { map: art }), .1, 1.98, -1.597, false);
  add(room, new T.CylinderGeometry(.17, .13, .34, 24), std(0xf1f1ee, .5), 2.55, .17, -.75);
  const lf = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6), std(0x2c6a3f, .5), 34), m = new T.Object3D();
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = .1 + (i / 34) * .32; m.position.set(2.55 + Math.cos(a) * r, .62 + (1 - i / 34) * 1.02, -.75 + Math.sin(a) * r); m.rotation.set(Math.sin(a) * .7, -a, Math.cos(a) * -.6 - .4); m.scale.set(.2, .012, .075); m.updateMatrix(); lf.setMatrixAt(i, m.matrix); } lf.castShadow = true; room.add(lf);
}
/* extractor: machine, hose and nozzle */
const tool = new T.Group(); room.add(tool); let hose; const hoseMat = std(0x14181d, .5);
const machine = new T.Group(); machine.position.set(-2.05, 0, 1.05); room.add(machine);
{
  const steel = std(0xcfd5da, .22, .95), teal = std(0x0c8f86, .4), black = std(0x13171c, .5);
  add(machine, new T.CylinderGeometry(.21, .21, .36, 32), steel, 0, .28, 0); add(machine, new T.CylinderGeometry(.225, .225, .06, 32), teal, 0, .48, 0); add(machine, new T.SphereGeometry(.215, 28, 14, 0, 6.3, 0, 1.57), black, 0, .5, 0);
  const h = add(machine, new T.TorusGeometry(.12, .017, 10, 24, Math.PI), teal, 0, .68, 0); h.rotation.y = .5;
  for (const a of [0, 1.57, 3.14, 4.71]) { const w = add(machine, new T.CylinderGeometry(.05, .05, .04, 14), black, Math.cos(a) * .19, .05, Math.sin(a) * .19); w.rotation.x = 1.57; }
  const s = new T.Shape([[-.16, 0], [.16, 0], [.045, .24], [-.045, .24]].map(p => new T.Vector2(...p)));
  const clear = add(tool, new T.ExtrudeGeometry(s, { depth: .035, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), phys({ color: 0xdff3f6, roughness: .08, transparent: true, opacity: .5 }), 0, 0, -.018); clear.castShadow = false;
  box(tool, .34, .022, .055, 0, 0, 0, black); add(tool, new T.CylinderGeometry(.026, .03, .3, 16), black, 0, .37, 0); add(tool, new T.CylinderGeometry(.031, .031, .06, 16), teal, 0, .27, 0); tool.rotation.order = 'YXZ';
}
const steam = particles(room, Math.round(110 * K), .3, .11, q => { q.p.set(tool.position.x + (rnd() - .5) * .3, tool.position.y + .02, tool.position.z + (rnd() - .5) * .1); q.v.set((rnd() - .5) * .12, .22 + rnd() * .28, .05 + rnd() * .08); q.life = .7 + rnd() * 1.5; }, () => {});

/* ---------- 3. car ---------- */
const carU = { uA: { value: -3 }, uB: { value: -3 }, uDust: { value: 1 } };
const car = new T.Group(); car.position.set(6.7, 0, 2.5); car.rotation.y = -.42; house.add(car);
const R = .345, WX = [1.42, -1.36];
const H = curve([[-2.32, .84], [-2.2, .98], [-1.9, 1.03], [-1.2, 1.01], [0, .955], [.9, .94], [1.25, .915], [1.75, .83], [2.1, .73], [2.27, .62], [2.34, .53]]);
const W = curve([[-2.34, .7], [-2.22, .82], [-1.9, .9], [-1.36, .935], [-.4, .905], [.5, .905], [1.42, .925], [1.9, .86], [2.18, .72], [2.34, .5]]);
const roof = curve([[-2.05, 1.0], [-1.6, 1.17], [-1.05, 1.36], [-.45, 1.45], [.05, 1.445], [.45, 1.34], [.85, 1.12], [1.22, .915]]);
const spots = [];
{
  const NX = 180, NS = 30, X0 = -2.34, X1 = 2.34;
  const bottom = x => { let b = .2 + .05 * smooth(1.9, 2.34, Math.abs(x)); for (const w of WX) { const d = Math.abs(x - w), r = R + .065; if (d < r) b = Math.max(b, R + Math.sqrt(r * r - d * d)); } return b; };
  /* one half cross-section, sill to bonnet centre line */
  const section = (x, s) => {
    const h = H(x), w = W(x), b = bottom(x), sh = h - .15;
    if (s < .6) { const y = mix(b, Math.max(sh, b + .01), s / .6), v = clamp((y - .2) / (sh - .2)); return [y, w * (.93 + .07 * Math.sin(v * 2.5 + .35) + .012 * smooth(.62, .7, v) - .012 * smooth(.7, .95, v))]; }
    const a = (s - .6) / .4 * Math.PI / 2, base = w * (.93 + .07 * Math.sin(2.85) - .0);
    return [Math.max(sh, b + .01) + (h - Math.max(sh, b + .01)) * Math.pow(Math.sin(a), .75) + .03 * (1 - Math.pow(Math.cos(a), .9)), base * Math.pow(Math.max(0, Math.cos(a)), .5)];
  };
  const loft = (nx, ns, xa, xb, sec, caps) => {
    const pos = [], uv = [], idx = [];
    for (const side of [1, -1]) { const o = pos.length / 3;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ns; j++) { const x = mix(xa, xb, i / nx), [y, z] = sec(x, j / ns); pos.push(x, y, z * side); uv.push(i / nx, j / ns); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ns; j++) { const a = o + i * (ns + 1) + j, b = a + ns + 1; side > 0 ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
      if (caps) for (const e of [0, nx]) { const c = pos.length / 3, x = mix(xa, xb, e / nx) + (e ? .012 : -.012); pos.push(x, .48, 0); uv.push(e ? 1 : 0, .3);
        for (let j = 0; j < ns; j++) { const a = o + e * (ns + 1) + j; (side > 0) === !!e ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); }
        const a = o + e * (ns + 1); pos.push(x, pos[a * 3 + 1], 0); uv.push(e ? 1 : 0, .3); (side > 0) === !!e ? idx.push(c, a, c + 1) : idx.push(c, c + 1, a); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    /* smooth the seam along the centre line */
    const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) < 1e-4) { const n = V(N.getX(i), N.getY(i), 0).normalize(); N.setXYZ(i, n.x, n.y, 0); }
    return g;
  };
  const px = (x, w) => (x - X0) / (X1 - X0) * w, sOf = (x, y) => { let lo = 0, hi = .6; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; section(x, m)[0] < y ? lo = m : hi = m; } return lo; };
  const line = (c, w, h, pts, lw) => { c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](px(x, w), (1 - sOf(x, y)) * h)); c.stroke(); };
  const seg = (x, a, b) => Array.from({ length: 9 }, (_, i) => [x(i / 8), mix(a, b, i / 8)]);
  const bodyMap = paint(2048, 512, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(8,10,14,.92)';
    line(c, w, h, seg(t => .86 - .05 * t, .27, .8), 5); line(c, w, h, seg(t => -.12 + .02 * t, .27, .82), 5); line(c, w, h, seg(t => -.9 - .26 * t * t, .3, .84), 5);
    line(c, w, h, Array.from({ length: 12 }, (_, i) => [mix(-.9, .86, i / 11), .275]), 4);
    c.fillStyle = 'rgba(8,10,14,.92)'; c.fillRect(px(1.2, w), 0, 4, h * .38); c.fillRect(px(-1.98, w), 0, 4, h * .36);           /* bonnet and boot gaps */
    c.fillRect(px(1.2, w), h * .3, px(2.14, w) - px(1.2, w), 3);
    c.fillStyle = '#15181d'; c.fillRect(0, h * .955, w, h * .045);
    c.fillStyle = '#0d1116'; c.beginPath(); c.moveTo(px(1.99, w), h * .455); c.lineTo(px(2.3, w), h * .47); c.lineTo(px(2.3, w), h * .62); c.lineTo(px(2.06, w), h * .54); c.fill();
    c.fillRect(px(-2.34, w), h * .43, px(-2.02, w) - px(-2.34, w), h * .12);
    for (const x of [.0, -.93]) { c.fillStyle = 'rgba(12,15,20,.55)'; c.beginPath(); c.roundRect(px(x, w), (1 - sOf(x, .745)) * h, 92, 13, 6); c.fill(); c.fillStyle = '#e8eef3'; c.beginPath(); c.roundRect(px(x, w) + 2, (1 - sOf(x, .745)) * h + 1, 88, 8, 4); c.fill(); }
  });
  const glowMap = paint(2048, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f3faff'; c.lineWidth = 9; c.beginPath(); c.moveTo(px(1.97, w), h * .465); c.lineTo(px(2.29, w), h * .485); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(px(2.06, w), h * .535); c.lineTo(px(2.29, w), h * .6); c.stroke();
    c.fillStyle = '#ff1b12'; c.fillRect(px(-2.33, w), h * .47, px(-2.05, w) - px(-2.33, w), 11); });
  const wash = `
    float wob=(fbm(vec3(vLP.yz*3.,vLP.x*1.4))-.5)*.55;float ea=uA-vLP.x+wob,eb=uB-vLP.x+wob*.8;
    float foamed=smoothstep(0.,.07,ea),clean=smoothstep(0.,.06,eb);
    float gr=fbm(vLP*vec3(3.,5.,3.)),fi=ns(vLP*60.);float low=smoothstep(1.15,.25,vLP.y);
    float mud=clamp(.16+low*.55+(gr-.45)*1.1+(fi-.5)*.2,0.,.93)*uDust*(1.-foamed);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.14,.085),vec3(.38,.29,.19),gr*1.2),mud);
    float bub=1.-abs(ns(vLP*26.)*2.-1.),bg=fbm(vLP*6.+vec3(0.,uT*.12,0.));
    float foam=foamed*(1.-clean)*smoothstep(.30,.50,bg+.13*smoothstep(.0,.5,ea)+.10*smoothstep(.5,1.1,vLP.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90,.94,.97)*(.80+.2*bub)*(.86+.2*smoothstep(.35,.7,bg)),foam);
    float wetc=clean*(1.-smoothstep(1.6,3.2,eb))*uDust;
    vec2 bp=abs(normalize(cross(dFdx(vLP),dFdy(vLP))).y)>.6?vLP.xz:vLP.xy;float bd=clean*uDust*(1.-smoothstep(2.6,4.6,eb)*.75);
    float run=fbm(vec3(vLP.x*9.,vLP.y*2.+uT*2.2,vLP.z*3.));
    wBump=foam*bg*.03+wetc*(1.-smoothstep(0.,.8,eb))*run*.012;wDh=bd*.022*beadD(bp*24.,.6);
    wDirt=max(mud,foam);wRough=mix(roughness,mix(.92,.75,foam),wDirt);`;
  const paintMat = wear(phys({ color: 0x0f5f7a, map: bodyMap, emissiveMap: glowMap, emissive: 0xffffff, emissiveIntensity: 2.4, roughness: .3, metalness: .55, clearcoat: 1, clearcoatRoughness: .03 }), carU, wash, true);
  add(car, loft(NX, NS, X0, X1, section, true), paintMat);
  /* cabin: the texture marks where glass (black) meets painted pillars and roof */
  const CX0 = -2.02, CX1 = 1.2;
  const cabin = (x, s) => { const a = s * Math.PI / 2, b = H(x) - .035, r = Math.max(roof(x), b + .002), g = .80 * (1 - .10 * smooth(.3, 1.2, x) - .10 * smooth(-1, -2.02, x)); return [b + (r - b) * Math.pow(Math.sin(a), .8), g * Math.pow(Math.max(0, Math.cos(a)), .42) * (1 - .24 * Math.sin(a) * smooth(0, .4, r - b))]; };
  const cabMap = paint(1024, 512, (c, w, h) => {
    const u = x => (x - CX0) / (CX1 - CX0) * w, v = s => (1 - s) * h; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#04070a';
    const poly = p => { c.beginPath(); p.forEach(([x, s], i) => c[i ? 'lineTo' : 'moveTo'](u(x), v(s))); c.fill(); };
    poly([[.42, .60], [1.2, .10], [1.2, 1], [.34, 1]]);                       /* windscreen */
    poly([[-1.02, .64], [-1.92, .30], [-2.0, 1], [-1.0, 1]]);                 /* rear glass */
    poly([[.93, .05], [.40, .50], [-.08, .53], [-.08, .05]]); poly([[-.16, .05], [-.16, .53], [-.88, .50], [-1.42, .24], [-1.3, .05]]);
  });
  add(car, loft(110, 22, CX0, CX1, cabin), wear(phys({ color: 0x0f5f7a, map: cabMap, roughness: .22, metalness: .5, clearcoat: 1, clearcoatRoughness: .02 }), carU, wash + '/*c*/', true));
  /* details */
  const black = std(0x0b0d10, .7), chrome = std(0xdfe5ea, .12, 1);
  box(car, 3.9, .3, 1.35, 0, .36, 0, black); for (const x of WX) { box(car, .84, .55, 1.3, x, .48, 0, black, false); for (const s of [1, -1]) add(car, new T.CylinderGeometry(.408, .408, .34, 36, 1, true, Math.PI / 2, Math.PI), std(0x07090b, .9, 0, { side: T.DoubleSide }), x, R, s * .715, false).rotation.x = Math.PI / 2; }
  box(car, .05, .13, .74, 2.345, .33, 0, black); for (let i = 0; i < 3; i++) box(car, .055, .008, .72, 2.35, .29 + i * .04, 0, chrome, false);
  box(car, .04, .1, .8, -2.33, .33, 0, black);
  for (const s of [1, -1]) { const m = add(car, soft(.15, .12, .2, .05, .01, 8), paintMat, .78, .99, s * .95); m.rotation.y = s * -.15; box(car, .05, .03, .12, .76, .94, s * .84, black); }
  const prof = []; for (const [r, z] of [[.2, -.1], [.3, -.115], [.335, -.1], [.345, -.07], [.345, .07], [.335, .1], [.3, .115], [.235, .105], [.225, .08]]) prof.push(new T.Vector2(r, z));
  const tyre = new T.LatheGeometry(prof, 56), rim = std(0xc4ccd3, .2, .95), rub = std(0x14161a, .88), wheel = [];
  const rimG = [new T.TorusGeometry(.225, .014, 10, 48).translate(0, 0, .1), new T.CylinderGeometry(.045, .05, .03, 24).rotateX(1.5708).translate(0, 0, .092)];
  for (let i = 0; i < 10; i++) { const a = Math.floor(i / 2) * 1.2566 + (i % 2 ? .17 : -.17); const s = new T.BoxGeometry(.19, .022, .026).translate(.125, 0, .088); s.rotateZ(a); rimG.push(s); }
  const rimGeo = join(rimG), barrel = new T.CylinderGeometry(.225, .225, .18, 40, 1, true), disc = new T.CylinderGeometry(.16, .16, .02, 32);
  for (const x of WX) for (const s of [1, -1]) { const g = new T.Group(); g.position.set(x, R, s * .8); if (s < 0) g.rotation.y = Math.PI; car.add(g); wheel.push(g);
    add(g, tyre, rub).rotation.x = Math.PI / 2; add(g, rimGeo, rim); const b = add(g, barrel, std(0x3a4148, .4, .8, { side: T.DoubleSide }), 0, 0, 0, false); b.rotation.x = Math.PI / 2; add(g, disc, std(0x868e96, .35, .9), 0, 0, .02, false).rotation.x = Math.PI / 2; }
  /* where foam clumps can sit */
  for (let i = 0; i < (small ? 420 : 1100); i++) { const c = rnd() < .34, x = c ? mix(-1.9, 1.1, rnd()) : mix(-2.25, 2.25, rnd()), s = c ? .05 + rnd() * .95 : .25 + rnd() * .75; const [y, z] = c ? cabin(x, s) : section(x, s); if (!c && s > .8 && x > -1.9 && x < 1.1) continue; spots.push({ x, y, z: z * (rnd() < .5 ? 1 : -1), r: .018 + Math.pow(rnd(), 2.4) * .05, k: rnd() }); }
}
const foam = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), std(0xf6fafc, .85), spots.length); foam.castShadow = true; foam.frustumCulled = false; car.add(foam);
const mirror = small ? null : car.clone(true); if (mirror) { mirror.scale.y = -1; mirror.traverse(o => { o.castShadow = false; }); house.add(mirror); }
const mirrorFoam = mirror && mirror.children.find(o => o.isInstancedMesh); if (mirrorFoam) mirrorFoam.instanceMatrix = foam.instanceMatrix;
const lance = new T.Group(); house.add(lance);
{ const black = std(0x15191e, .5), steel = std(0xcdd4da, .2, .95), teal = std(0x0fa394, .4);
  const cyl = (r, l, z, m) => { const o = add(lance, new T.CylinderGeometry(r, r, l, 14), m, 0, 0, z); o.rotation.x = Math.PI / 2; }; cyl(.024, .09, .045, teal); cyl(.013, .95, .55, steel); cyl(.03, .34, 1.16, black); }
const aim = V();
const spray = particles(house, Math.round(650 * K), .07, .55, q => { q.p.copy(lance.position); const d = aim.clone().sub(lance.position).normalize(); q.v.copy(d).multiplyScalar(6 + rnd() * 2).add(V((rnd() - .5) * 1.5, (rnd() - .5) * 1.9, (rnd() - .5) * 1.5)); q.life = .16 + rnd() * .34; q.hit = false; },
  (q, dt) => { if (!q.hit && q.p.distanceTo(lance.position) > aim.distanceTo(lance.position) * .97) { q.hit = true; q.v.multiplyScalar(-.12).add(V((rnd() - .5) * 1.6, rnd() * 1.3, (rnd() - .5) * 1.6)); q.life += .25; } if (q.hit) q.v.y -= 5 * dt; });

/* ---------- 4. service-area map ---------- */
const map = new T.Group(); map.position.set(400, 0, 0); scene.add(map);
const pins = [];
{
  /* positions follow the real latitude and longitude of the four cities */
  const cities = [['Wah Cantt', 72.75, 33.77], ['Taxila', 72.84, 33.74], ['Islamabad', 73.05, 33.69], ['Rawalpindi', 73.04, 33.6]];
  const place = (lon, lat) => [(lon - 72.92) * 40, -(lat - 33.685) * 48];
  const hgt = (x, z) => { const f = (a, b) => Math.sin(a * .55 + b * .32) * Math.cos(b * .47 - a * .18), ridge = smooth(-2.5, -9, z - x * .12); return .28 * f(x, z) + .14 * f(x * 2.3, z * 2.1) + ridge * (1.5 + 1.1 * f(x * 1.6, z * 1.3) + .5 * f(x * 4, z * 3.4)); };
  const g = new T.PlaneGeometry(70, 46, small ? 110 : 200, small ? 80 : 140); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const ter = std(0x0d2b4a, .75, .1); wear(ter, { uGlow: { value: 1 } }, `
    float ct=abs(fract(vLP.y*6.)-.5)/fwidth(vLP.y*6.);vec2 gp=abs(fract(vLP.xz*.5)-.5)/fwidth(vLP.xz*.5);
    float ln=(1.-min(ct,1.))*.5+(1.-min(min(gp.x,gp.y),1.))*.16;diffuseColor.rgb+=vec3(.05,.62,.57)*ln*smoothstep(26.,8.,length(vLP.xz));`, false);
  add(map, g, ter, 0, 0, 0, false, false);
  const beam = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(.18,.95,.85,1.)*pow(1.-h,1.8)*.75;}' });
  const ringM = new T.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false }), knob = phys({ color: 0x14b8a6, emissive: 0x14b8a6, emissiveIntensity: .7, roughness: .15, clearcoat: 1 });
  for (const [name, lon, lat] of cities) { const [x, z] = place(lon, lat), y = hgt(x, z), n = new T.Group(); n.position.set(x, y, z); map.add(n);
    add(n, new T.CylinderGeometry(.09, .09, 5, 16, 1, true), beam, 0, 2.5, 0, false, false); const k = add(n, new T.SphereGeometry(.24, 28, 18), knob, 0, .85, 0); add(n, new T.ConeGeometry(.15, .62, 24), knob, 0, .42, 0).rotation.x = Math.PI;
    const r = add(n, new T.RingGeometry(.5, .56, 48), ringM.clone(), 0, .06, 0, false, false); r.rotation.x = -Math.PI / 2; pins.push({ name, n, k, r, at: V() }); }
}
const pinLight = new T.PointLight(0x5eead4, 60, 26, 1.5); pinLight.position.set(400, 6, 3); scene.add(pinLight);

/* ---------- scroll keyframes ----------
   [section, position within its scroll range, look]. p camera, l look-at, f lens, o screen offset of the subject (x, y),
   s shadow span, sky/hor/sun colours, i sun, h fill, e reflections, r room lights, d sun direction */
const DAWN = { sky: 0x245a9c, hor: 0xffc49a, sun: 0xffbf8c, i: 2.8, h: .75, e: .6, r: 1, d: [-9, 4.6, 10] };
const DAY = { sky: 0x2f74c4, hor: 0xcfe4f4, sun: 0xfff0d6, i: 3.6, h: .95, e: 1.25, r: .25, d: [-6, 10, 7] };
const WARM = { sky: 0x4a86c4, hor: 0xe9dccb, sun: 0xffdfb4, i: 2.6, h: .5, e: .42, r: .8, d: [-5, 6.5, 11] };
const EVE = { sky: 0x0a1c3a, hor: 0x5a7fa6, sun: 0xcfe2ff, i: 1.7, h: .55, e: .85, r: 1.2, d: [9, 9, 9] };
const GOLD = { sky: 0x3b78bb, hor: 0xffd2a1, sun: 0xffd09a, i: 3.4, h: .85, e: .85, r: .6, d: [-10, 6, 11] };
const NIGHT = { sky: 0x0a2348, hor: 0x24507e, sun: 0xa9ccff, i: 1.7, h: .75, e: .6, r: 1.4, d: [-8, 9, 6] };
const keys = [
  ['#hero', 0, { p: [13.5, 6.4, 19], l: [1.9, 2.4, 0], f: 34, o: [.17, .04], s: 14, ...DAWN }],
  ['#hero', 1, { p: [8.6, 8.4, 12.5], l: [1.4, 3.2, 0], f: 34, o: [.16, .05], s: 11, ...DAWN }],
  ['#solar', 0, { p: [-2.6, 7.1, 6.1], l: [.75, 4.2, -.1], f: 34, o: [.18, .02], s: 5, ...DAY }],
  ['#solar', .45, { p: [1.6, 6.5, 5.3], l: [.75, 4.25, -.1], f: 34, o: [.17, .02], s: 5, ...DAY }],
  ['#solar', 1, { p: [4.4, 5.9, 4.4], l: [.7, 4.2, -.2], f: 34, o: [.16, .02], s: 5, ...DAY }],
  ['#sofa', -.12, { p: [2.6, 3.2, 9.2], l: [-.7, 1.4, 0], f: 36, o: [-.06, .02], s: 6, ...WARM }],
  ['#sofa', .1, { p: [.7, 1.65, 4.1], l: [-.9, .85, -1.3], f: 36, o: [-.17, .03], s: 5, ...WARM }],
  ['#sofa', .55, { p: [-1.5, 1.5, 3.1], l: [-.9, .8, -1.3], f: 36, o: [-.17, .03], s: 5, ...WARM }],
  ['#sofa', 1, { p: [-2.4, 1.7, 3.4], l: [-.85, .85, -1.4], f: 36, o: [-.17, .03], s: 5, ...WARM }],
  ['#car', -.12, { p: [1.8, 2.9, 11.5], l: [5.2, 1, 1.5], f: 34, o: [.08, .02], s: 7, ...EVE }],
  ['#car', .12, { p: [10.7, 1.7, 9.6], l: [6.7, .72, 2.5], f: 32, o: [.17, .03], s: 5, ...EVE }],
  ['#car', .55, { p: [7.4, 1.35, 10.6], l: [6.7, .72, 2.5], f: 32, o: [.17, .03], s: 5, ...EVE }],
  ['#car', 1, { p: [11.9, 1.05, 7.7], l: [6.8, .72, 2.5], f: 32, o: [.17, .03], s: 5, ...EVE }],
  ['#finale', 0, { p: [13, 4.6, 20.5], l: [1.9, 2.3, 0], f: 36, o: [0, -.09], s: 14, ...GOLD }],
  ['#finale', 1, { p: [3, 4.2, 23], l: [1.9, 2.5, 0], f: 36, o: [0, -.08], s: 14, ...GOLD }],
  ['#how', 0, { p: [-9, 7.5, 18], l: [1.5, 2.4, 0], f: 36, o: [0, 0], s: 14, ...NIGHT }],
  ['#why', 1, { p: [11, 9, 17], l: [1.5, 2.6, 0], f: 36, o: [0, 0], s: 14, ...NIGHT }],
  ['#locations', -.3, { p: [400, 30, 24], l: [400, 0, -1], f: 38, o: [.14, 0], s: 14, ...NIGHT }],
  ['#locations', .5, { p: [398, 15, 21], l: [399.4, .4, 0], f: 38, o: [.22, .02], s: 14, ...NIGHT }],
  ['#locations', 1.2, { p: [402, 12, 20.5], l: [399.4, .4, 0], f: 38, o: [.22, .02], s: 14, ...NIGHT }]
].map(([q, f, k]) => ({ el: document.querySelector(q), f, k: { ...k, sky: new T.Color(k.sky), hor: new T.Color(k.hor), sun: new T.Color(k.sun) } }));

const stories = ['solar', 'sofa', 'car'].map(id => ({ id, el: document.getElementById(id), p: 0 }));
const covers = [...document.querySelectorAll('[data-cover]')];
let vw = 1, vh = 1, ranges = [], covered = [];
const measure = () => {
  vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
  const span = el => { const r = el.getBoundingClientRect(), top = r.top + scrollY; return [top, Math.max(1, r.height - innerHeight), r.height]; };
  for (const k of keys) { const [t, len, h] = span(k.el); k.y = t + k.f * (h > innerHeight * 1.2 ? len : innerHeight * .8); }
  for (let i = 1; i < keys.length; i++) keys[i].y = Math.max(keys[i].y, keys[i - 1].y + 1);
  ranges = stories.map(s => span(s.el)); covered = covers.map(e => { const [t, , h] = span(e); return [t, t + h - innerHeight]; });
  renderer.setSize(vw, vh, false); camera.aspect = vw / vh;
};

const cur = { p: V(), l: V(), d: V() }, a3 = (a, b, t, o) => o.set(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
if (!small) addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5; }, { passive: true });
const M = new T.Object3D(), right = V(), tmp = V(), veil = document.getElementById('veil');
const snap = /[?&]snap/.test(location.search);                         /* for testing */
let lastFoam = '', y = scrollY, slow = 0, frames = 0, acc = 0, running = true, raf = 0, last = 0, drawn = false, lastHose = '';

const pose = (sy, dt) => {
  let i = 0; while (i < keys.length - 2 && sy > keys[i + 1].y) i++;
  const A = keys[i], B = keys[i + 1], raw = clamp((sy - A.y) / (B.y - A.y)), t = raw * raw * (3 - 2 * raw), a = A.k, b = B.k;
  a3(a.p, b.p, t, cur.p); a3(a.l, b.l, t, cur.l); a3(a.d, b.d, t, cur.d);
  const far = (a.p[0] > 200) !== (b.p[0] > 200);                      /* house to map: cut behind a short fade */
  if (far) { const q = t < .5 ? a : b; cur.p.fromArray(q.p); cur.l.fromArray(q.l); cur.p.y += (t < .5 ? t : 1 - t) * 8; }
  veil.style.opacity = far ? 1 - Math.abs(t - .5) * 2 > .3 ? 1 : (1 - Math.abs(t - .5) * 2) / .3 : 0;
  const onMap = cur.p.x > 200; map.visible = pinLight.visible = onMap; house.visible = !onMap;
  const inside = cur.p.z < 4.4 && cur.p.y < 3 && cur.p.x < 3;
  /* gentle parallax with the mouse */
  pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4);
  tmp.copy(cur.l).sub(cur.p); const dist = tmp.length(); right.crossVectors(tmp, camera.up).normalize();
  camera.position.copy(cur.p).addScaledVector(right, pointer.sx * dist * .09); camera.position.y -= pointer.sy * dist * .05;
  camera.lookAt(cur.l);
  const tall = camera.aspect < 1, base = mix(a.f, b.f, t), wide = Math.min(2.05, Math.max(1, 1.45 / camera.aspect));
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(base) / 2) * wide)); if (inside) camera.fov = Math.min(camera.fov, 66);
  const ox = tall ? 0 : mix(a.o[0], b.o[0], t) * clamp((camera.aspect - .8) / .6), oy = tall ? .17 : mix(a.o[1], b.o[1], t);
  camera.setViewOffset(vw, vh, -ox * vw, oy * vh, vw, vh); camera.updateProjectionMatrix();
  /* light and sky */
  skyU.top.value.lerpColors(a.sky, b.sky, t); skyU.hor.value.lerpColors(a.hor, b.hor, t); skyU.sunC.value.lerpColors(a.sun, b.sun, t); skyU.sunD.value.copy(cur.d);
  sky.position.set(cur.p.x, 0, cur.p.z); scene.fog.color.copy(skyU.hor.value); scene.fog.near = 26; scene.fog.far = onMap ? 56 : 135;
  const span = mix(a.s, b.s, t); sun.color.copy(skyU.sunC.value); sun.intensity = mix(a.i, b.i, t); sun.target.position.copy(cur.l); sun.position.copy(cur.l).addScaledVector(cur.d, 30 / cur.d.length());
  const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 62; c.updateProjectionMatrix();
  hemi.intensity = mix(a.h, b.h, t); const e = mix(a.e, b.e, t), r = mix(a.r, b.r, t); for (const m of mats) m.envMapIntensity = e;
  lamp.intensity = 9 * r; ceil.intensity = 11 * r; port.intensity = 13 * r; windowGlow.emissiveIntensity = .9 * r;
  renderer.toneMappingExposure = 1.02;
};

const act = (dt) => {
  const [ps, pf, pc] = stories.map(s => s.p);
  /* solar: water and brush work down the roof in passes */
  { const w = smooth(.1, .82, ps), top = AH / 2 + .5; solarU.uF.value = mix(top, -AH / 2 - .5, w); const on = ps > .06 && ps < .88;
    brush.visible = ps > .005 && ps < .97; const lift = smooth(.08, .02, ps) + smooth(.84, .95, ps);
    brush.position.set(Math.sin(w * Math.PI * 5.5) * (AW / 2 - .35), clamp(solarU.uF.value, -AH / 2 + .1, AH / 2 - .1), .0 + lift * 1.6); splash.update(dt, house.visible && on); }
  /* sofa: the nozzle strokes back and forth while moving along the seats */
  { const w = smooth(.12, .84, pf), x = mix(-1.62, 1.72, w); sofaU.uF.value = x; const on = pf > .1 && pf < .86, stroke = Math.sin(w * Math.PI * 13), up = smooth(.1, .03, pf) + smooth(.86, .97, pf);
    tool.position.set(clamp(x, -1.15, 1.15), .635 + up * .5, .16 + stroke * .2 + up * .4); tool.rotation.set(.62 + stroke * .1, 0, 0); const near = house.visible && pf > -.01 && pf <= 1 && cur.p.x < 5 && cur.p.y < 6;
    const key = tool.position.toArray().map(v => v.toFixed(3)).join(); if (near && key !== lastHose) { lastHose = key; const q = V(0, .52, 0).applyEuler(tool.rotation).add(tool.position), back = V(0, 1, 0).applyEuler(tool.rotation);
      const path = new T.CatmullRomCurve3([q, q.clone().addScaledVector(back, .16).add(V(0, 0, .12)), V(mix(q.x, -2, .3), .5, 1.2), V(mix(q.x, -2, .65), .06, 1.5), V(-1.72, .2, 1.2), V(-1.86, .34, 1.1)]);
      const g = new T.TubeGeometry(path, 60, .024, 10); if (hose) { hose.geometry.dispose(); hose.geometry = g; } else hose = add(room, g, hoseMat); }
    steam.update(dt, near && on); }
  /* car: foam travels from boot to bonnet, then the rinse follows */
  { const fA = smooth(.08, .46, pc), fB = smooth(.5, .88, pc), a = mix(-2.9, 2.9, fA), b = mix(-2.9, 2.9, fB); carU.uA.value = a; carU.uB.value = b; wetU.uWet.value = Math.max(.35, smooth(.05, .6, pc));
    const key = a.toFixed(2) + b.toFixed(2); if (key !== lastFoam) { lastFoam = key; spots.forEach((s, i) => { const k = smooth(0, .5, a - s.x - s.k * .25) * (1 - smooth(-.1, .3, b - s.x + s.k * .1)); M.position.set(s.x, s.y - .1 * smooth(-.4, .3, b - s.x), s.z); M.scale.setScalar(Math.max(1e-4, s.r * k)); M.updateMatrix(); foam.setMatrixAt(i, M.matrix); }); foam.instanceMatrix.needsUpdate = true; }
    const on = (pc > .07 && pc < .47) || (pc > .49 && pc < .89), hx = clamp(pc < .48 ? a : b, -2.1, 2.1); aim.set(hx, .75 + Math.sin(time.value * 1.7) * .28, .8); car.localToWorld(aim);
    lance.visible = on; lance.position.set(hx + .95, 1.3, 2.15); car.localToWorld(lance.position); if (on) { lance.lookAt(aim); lance.rotateY(Math.PI); }
    spray.mat.color.set(pc < .48 ? 0xffffff : 0xcfeaff); spray.update(dt, house.visible && on); if (mirror) { mirror.position.copy(car.position); mirror.rotation.y = car.rotation.y; } }
  if (map.visible) for (const [i, p] of pins.entries()) { const w = (time.value * .45 + i * .25) % 1; p.r.scale.setScalar(.7 + w * 2.6); p.r.material.opacity = .85 * (1 - w); p.k.position.y = .85 + Math.sin(time.value * 1.6 + i) * .05; }
};

const labels = [...document.querySelectorAll('[data-pin]')];
const placeLabels = () => { for (const el of labels) { const p = pins.find(q => q.name === el.dataset.pin); if (!map.visible || !p) { el.style.opacity = 0; continue; }
  p.k.getWorldPosition(p.at); p.at.y += .5; p.at.project(camera); el.style.opacity = p.at.z < 1 ? 1 : 0; el.style.transform = `translate(-50%,-100%) translate(${((p.at.x + 1) / 2 * vw).toFixed(1)}px,${((1 - p.at.y) / 2 * vh).toFixed(1)}px)`; } };

const frame = now => {
  raf = running ? requestAnimationFrame(frame) : 0;
  const dt = Math.min(.05, (now - last) / 1000 || .016), real = now - last; last = now; time.value += dt;
  const target = scrollY, reach = innerHeight * 2.2;                  /* long menu jumps start close to the target instead of racing through every scene */
  y = clamp(y, target - reach, target + reach); y += (target - y) * (1 - Math.exp(-dt * 7)); if (Math.abs(target - y) < .4 || snap) y = target;
  stories.forEach((s, i) => { const [t, len] = ranges[i]; s.p = clamp((y - t) / len); });
  if (drawn && covered.some(([a, b]) => y > a && y < b)) return;       /* nothing visible: save the battery */
  pose(y, dt); act(dt); renderer.render(scene, camera); placeLabels(); drawn = true;
  /* lower the resolution, then shadows, if the device cannot keep up */
  if (real < 400) { acc += real; if (++frames === 50) { const ms = acc / 50; if (ms > 30) { if (dpr > .8) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); } else if (++slow === 2) { sun.castShadow = false; } } frames = acc = 0; } }
};
measure(); renderer.compile(scene, camera);
addEventListener('resize', measure); addEventListener('load', measure); if (document.fonts) document.fonts.ready.then(measure);
if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; cancelAnimationFrame(raf); raf = 0; dispatchEvent(new Event('proshine3d-lost')); });
raf = requestAnimationFrame(frame);
return { stop() { running = false; cancelAnimationFrame(raf); raf = 0; renderer.dispose(); } };
} };
