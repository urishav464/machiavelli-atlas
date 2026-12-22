/* The permanent ground of the atlas: one terrain of Europe, the Mediterranean and the Middle East, for every chapter.
   It is never rebuilt. One grid of points follows the camera and reads its heights from the packs in w/ (tools/terrain/world3d.py),
   so moving, zooming and flying between places only changes a few numbers. Everything a chapter adds sits on top:
   a painted sheet (rivers, territories) and a layer of pieces (kit.js).
   Units: the width of the current view is always 100. Map coordinates are Web Mercator, 0..1. */
const World = (() => {
const T = THREE, {clamp, mix, smooth, LANDC} = Kit, R2D = 180 / Math.PI;
const MX = lo => (lo + 180) / 360, MY = la => (1 - Math.asinh(Math.tan(la / R2D)) / Math.PI) / 2, LAT = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * R2D, LON = x => x * 360 - 180;
const kmOf = (w, cy) => w * 40075 * Math.cos(LAT(cy) / R2D), veOf = km => clamp(4.6 * (km / 90) ** .7, 3, 42);   // heights are stretched more when the view is wide
const have = Object.fromEntries(Object.entries(WORLD.tiles).map(([z, s]) => [z, new Set(s.split(' '))])), pics = new Map();
/* tiles come in packs (one script each), so a view loads a few small files. Each tile is two pictures: heights, and relief (light and shadow baked from the full heights) */
const packs = {}, packOf = (z, x, y) => { const n = z === 4 ? '4' : `${z}-${x >> 1}-${y >> 1}`; return packs[n] ||= new Promise(ok => { const s = document.createElement('script'); s.src = World.base + `w/${n}.js`; s.onload = () => ok(PACK[n]); s.onerror = () => { delete packs[n]; ok({}); }; document.head.append(s); }); };
const pic = (z, x, y) => { const k = `${z}/${x}/${y}`; if (!pics.has(k)) { pics.set(k, packOf(z, x, y).then(p => { if (!p[k]) { pics.delete(k); return null; } return Promise.all([['jpeg', k], ['webp', 'r' + k]].map(([m, q]) => { const i = new Image(); i.src = `data:image/${m};base64,` + p[q]; return i.decode().then(() => i); })); })); if (pics.size > 60) for (const q of pics.keys()) if (!q.startsWith('4/')) { pics.delete(q); break; } } return pics.get(k); };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently:true}); g.fillRect(0, 0, w, h); return [c, g]; };
const tex = (c, mip) => { const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = !!mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; return t; };
/* a sheet canvas holds heights in its upper half and relief below; both go to the card as one two-channel texture */
const put = (g, [a, b], ...q) => { const n = q.length; g.drawImage(a, ...q); q[n === 8 ? 5 : 1] += 2048; g.drawImage(b, ...q); };
const pack = g => { const A = new Uint8Array(4194304), B = new Uint8Array(8388608); for (let y = 0; y < 2048; y += 512) { const a = g.getImageData(0, y, 2048, 512).data, b = g.getImageData(0, y + 2048, 2048, 512).data; for (let i = 0, k = y * 2048; i < 1048576; i++, k++) { B[k * 2] = A[k] = a[i * 4]; B[k * 2 + 1] = b[i * 4]; } }
  const t = new T.DataTexture(B, 2048, 2048, T.RGFormat); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return [A, t]; };
/* two height sheets: the whole region, and a close one around the camera */
let base, near = null, want = '';
async function init() { const [c, g] = sheet(2048, 4096), z = 4, x0 = 7, y0 = 4; await Promise.all([...have[4]].map(async k => { const [x, y] = k.split('/').map(Number), i = await pic(4, x, y); if (i) put(g, i, (x - x0) * 512, (y - y0) * 512); })); const [A, t] = pack(g); c.width = 1; base = {A, x:x0 / 16, y:y0 / 16, s:4 / 16}; U.uB.value = t; U.uBR.value.set(base.x, base.y, base.s); }
/* finished close sheets are kept (three at most), so going back to a view, or to one prepared ahead, costs nothing */
const sheets = new Map();
const build = async (k, z, x0, y0, n) => { const [c, g] = sheet(2048, 4096);
  await Promise.all([...Array(16)].map(async (_, i) => { const x = x0 + i % 4, y = y0 + (i >> 2); for (let q = z; q >= 6; q--) { const d = z - q, X = x >> d, Y = y >> d; if (!have[q] || !have[q].has(`${X}/${Y}`)) continue; const im = await pic(q, X, Y); if (!im) continue; const s = 512 >> d; put(g, im, (x - (X << d)) * s, (y - (Y << d)) * s, s, s, (i % 4) * 512, (i >> 2) * 512, 512, 512); break; } }));
  const [A, t] = pack(g); c.width = 1; return {k, A, t, x:x0 / n, y:y0 / n, s:4 / n}; };
async function detail(cx, cy, w, ahead) {
  const lo = w * 360, z = lo <= 1.72 ? 9 : lo <= 3.4 ? 8 : lo <= 7.5 ? 7 : lo <= 18 ? 6 : 0, n = 2 ** z, x0 = Math.round(cx * n) - 2, y0 = Math.round(cy * n) - 2, k = [z, x0, y0].join(); if (!ahead) want = k; if (!z) { if (!ahead) { near = null; U.uDR.value.set(9, 9, 1); } return null; }
  let p = sheets.get(k); if (p) sheets.delete(k); else p = build(k, z, x0, y0, n); sheets.set(k, p);
  for (const [q, o] of sheets) { if (sheets.size <= 3) break; if (q !== want && q !== k && !(near && near.k === q)) { sheets.delete(q); o.then(o => o.t.dispose()); } }
  const o = await p; if (ahead || want !== k) return o; near = o; U.uD.value = o.t; U.uDR.value.set(o.x, o.y, o.s); return o;
}
const val = (S, X, Y) => { const a = (X - S.x) / S.s * 2048 - .5, b = (Y - S.y) / S.s * 2048 - .5; if (a < 0 || b < 0 || a >= 2047 || b >= 2047) return -1; const i = a | 0, j = b | 0, t = a - i, v = b - j, k = j * 2048 + i, A = S.A; return mix(mix(A[k], A[k + 1], t), mix(A[k + 2048], A[k + 2049], t), v); };
const hOf = v => v <= 14 ? 0 : ((v - 14) / 241) ** 2 * 4800, wetOf = v => Kit.sst(4, 11, v);          // metres; 0 = water, 1 = land
/* a view: where the camera looks. For a step it also places things and reads heights */
function view(cx, cy, w, sheetNear) { const km = kmOf(w, cy), ve = veOf(km), q = 100 / km * ve / 1000, V = {cx, cy, w, km, ve, u:100 / km};
  V.xz = (la, lo) => [(MX(lo) - cx) / w * 100, (MY(la) - cy) / w * 100]; V.ll = (x, z) => [LAT(cy + z / 100 * w), LON(cx + x / 100 * w)];
  V.at = (x, z) => { const X = cx + x / 100 * w, Y = cy + z / 100 * w; let v = sheetNear ? val(sheetNear, X, Y) : -1; if (v < 0) v = Math.max(0, val(base, X, Y)); return [hOf(v), wetOf(v)]; }; V.y = (x, z) => { const [h, l] = V.at(x, z); return (h * q + .3) * l; }; return V; }
/* the view that holds a box of land, given the part of the screen that is free for it */
function fit(b, asp, free, min = 42) { const x0 = MX(b[0][1]), x1 = MX(b[1][1]), y0 = MY(b[1][0]), y1 = MY(b[0][0]), w = Math.max(x1 - x0, (y1 - y0) * asp / free, min / 40075); return [(x0 + x1) / 2, (y0 + y1) / 2, w]; }

/* ---------- the ground itself ---------- */
const U = {uB:{value:null}, uD:{value:null}, uO:{value:null}, uBR:{value:new T.Vector3()}, uDR:{value:new T.Vector3(9, 9, 1)}, uOR:{value:new T.Vector3(9, 9, 1)}, uOa:{value:0}, uC:{value:new T.Vector2()}, uW:{value:1}, uQ:{value:1}, uL:{value:new T.Vector3(-.58, .66, -.47).normalize()}, uSky:{value:new T.Color()}, uEye:{value:1}};
const HEAD = `uniform sampler2D uB, uD, uO; uniform vec3 uBR, uDR, uOR, uL, uSky; uniform vec2 uC; uniform float uW, uQ, uOa, uEye;
  float mk(vec2 m){ vec2 d=(m-uDR.xy)/uDR.z, e=min(d,1.-d); return smoothstep(.0,.06,min(e.x,e.y))*smoothstep(.75,1.6,uDR.z/uW); }
  float val(vec2 m, float l){ float k=mk(m), vb=textureLod(uB,clamp((m-uBR.xy)/uBR.z,.001,.999),l).r; return 255.*(k>0.?mix(vb,textureLod(uD,(m-uDR.xy)/uDR.z,l).r,k):vb); }
  float hgt(float v){ float a=max(0.,v-14.)/241.; return a*a*4800.; }  float wet(float v){ return smoothstep(4.,11.,v); }`;
const VERT = HEAD + `varying vec2 vM; varying vec3 vP; varying float vF; uniform float uLod;
  void main(){ vec3 p=position; vM=uC+p.xz/100.*uW; float v=val(vM,uLod); p.y=(hgt(v)*uQ+.3)*wet(v); vP=p; vec4 q=modelViewMatrix*vec4(p,1.); vF=-q.z; gl_Position=projectionMatrix*q; }`;
const FRAG = HEAD + `varying vec2 vM; varying vec3 vP; varying float vF; uniform float uTex;
  float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y*1.7); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
  vec3 ramp(float h){ vec3 c=mix(vec3(.80,.85,.60),vec3(.75,.80,.50),smoothstep(60.,260.,h)); c=mix(c,vec3(.65,.73,.42),smoothstep(260.,600.,h)); c=mix(c,vec3(.68,.71,.49),smoothstep(700.,1200.,h)); c=mix(c,vec3(.84,.80,.66),smoothstep(1300.,2000.,h)); return mix(c,vec3(1.),smoothstep(2200.,3200.,h)); }
  float rel(vec2 m){ float k=mk(m); vec2 b=(m-uBR.xy)/uBR.z, d=(m-uDR.xy)/uDR.z; float a=texture2D(uB,b).g, c=texture2D(uD,d).g; return 2.*mix(a,c,k); }
  void main(){ float e=uTex, v=val(vM,0.), h=hgt(v), land=wet(v);
    e*=3.; float hx=hgt(val(vM+vec2(e,0),2.))-hgt(val(vM-vec2(e,0),2.)), hz=hgt(val(vM+vec2(0,e),2.))-hgt(val(vM-vec2(0,e),2.)); float d=2.*e/uW*100.; float sl=length(vec2(hx,hz))*uQ/d;
    float lat=atan(sinh(3.14159265*(1.-2.*vM.y)))*57.2958; float dry=smoothstep(37.5,30.5,lat+ (ns(vM*400.)-.5)*3.);
    vec3 c=mix(ramp(h),mix(vec3(.91,.83,.63),vec3(.80,.67,.48),smoothstep(200.,1500.,h)),dry*.92);
    float L=floor(log2(1./uW)), fr=fract(log2(1./uW)), s=exp2(L)*8.; vec2 p1=vM*s, p2=vM*s*2.; float n1=mix(ns(p1*2.),ns(p2*2.),fr), n2=mix(ns(p1*11.),ns(p2*11.),fr);
    c=mix(c,vec3(.49,.63,.35),smoothstep(.46,.68,n1*.7+n2*.3)*smoothstep(.05,.28,sl)*(1.-smoothstep(1300.,1800.,h))*.7*(1.-dry));
    c=mix(c,vec3(.93,.86,.60),(1.-smoothstep(.03,.12,sl))*(1.-smoothstep(250.,600.,h))*smoothstep(.5,.62,n2)*.45);
    c=mix(c,vec3(.83,.76,.64),smoothstep(.7,1.5,sl)*.5); c=mix(c,vec3(.93,.86,.66),(1.-smoothstep(11.,17.,v))*.8);
    vec2 o=(vM-uOR.xy)/uOR.z; vec2 oe=min(o,1.-o); float ok=step(0.,min(oe.x,oe.y))*uOa*smoothstep(0.,.05,min(oe.x,oe.y)); vec4 t=ok>0.?texture2D(uO,o)*ok:vec4(0.); 
    c=c*(1.-t.a)+t.rgb; float R=rel(vM); c*=.97+.06*n2;
    c=R<1.?c*mix(vec3(.27,.32,.44),vec3(1.),pow(clamp(R,0.,1.),1.15)):mix(c,c*vec3(1.20,1.16,1.04)+vec3(.05,.045,.02),clamp((R-1.)*2.2,0.,1.));
    float sh=textureLod(uB,(vM-uBR.xy)/uBR.z,2.5).r*6.; vec3 sea=mix(vec3(.17,.50,.60),vec3(.36,.69,.72),clamp(sh,0.,1.)*.85); sea*=.96+.07*ns(p1*vec2(5.,14.)); sea=mix(sea,vec3(.80,.90,.86),smoothstep(.02,.30,land)*.75);
    sea=sea*(1.-t.a*step(.97,t.a)*0.); c=mix(sea,c,smoothstep(.35,.65,land));
    vec2 b=(vM-uBR.xy)/uBR.z; float edge=smoothstep(0.,.03,b.x)*smoothstep(1.,.97,b.x)*smoothstep(0.,.02,b.y)*smoothstep(.75,.735,b.y);
    float far=max(smoothstep(uEye*1.35,uEye*2.3,vF),1.-edge); gl_FragColor=vec4(mix(c,uSky,far),1.); }`;
U.uLod = {value:0}; U.uTex = {value:1e-5};
const grid = (() => { const [nx, nz] = matchMedia('(min-width:900px)').matches ? [340, 420] : [210, 260], g = new T.PlaneGeometry(1, 1, nx, nz), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i) * 2, b = -P.getY(i) * 2; P.setXYZ(i, a * mix(75, 200, a * a), 0, b < 0 ? b * mix(90, 330, b * b) : b * 110); } g.computeBoundingSphere(); return g; })();
const ground = new T.Mesh(grid, new T.ShaderMaterial({uniforms:U, vertexShader:VERT, fragmentShader:FRAG})); ground.frustumCulled = false;
/* put the ground under this view */
function set(cx, cy, w, ve, eye) { const km = kmOf(w, cy); U.uC.value.set(cx, cy); U.uW.value = w; U.uQ.value = 100 / km * ve / 1000; U.uEye.value = eye; const px = w * 360 <= 20 && near ? near.s / 2048 : base.s / 2048; U.uTex.value = Math.max(px * 1.1, w / 900); U.uLod.value = Math.max(0, Math.log2(w / 170 / px)); }

/* ---------- the painted sheet: rivers and territories of one step ---------- */
const [oc, og] = (() => { const c = document.createElement('canvas'); c.width = c.height = 2048; return [c, c.getContext('2d')]; })();
const dash = (() => { const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'); g.strokeStyle = '#33211a'; return g; })();
function paintSheet(V, land, shade) {
  const S = 170, k = 2048 / S, P = (la, lo) => { const [x, z] = V.xz(la, lo); return [(x + S / 2) * k, (z + S / 2) * k]; }, g = og, deg = V.w * 360, rank = deg > 24 ? 3 : deg > 9 ? 5 : deg > 3.5 ? 7 : 11; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.setLineDash([]); g.clearRect(0, 0, 2048, 2048); g.lineCap = g.lineJoin = 'round';
  const box = [V.ll(S / 2, S / 2), V.ll(-S / 2, -S / 2)], inn = p => p.some(([a, b]) => a > box[0][0] && a < box[1][0] && b > box[1][1] && b < box[0][1]), riv = WORLD.rivers.filter(r => r[0] <= rank && inn(r[1])).map(r => [r[0], smooth(r[1], 2).map(p => P(p[0], p[1]))]);
  for (const [r, p] of riv) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#4a9fb2'; g.lineWidth = k * (r <= 3 ? .62 : r <= 6 ? .42 : .26); g.stroke(); }
  if (land && land.states) { const P2 = {}; for (const id in land.states) { if (land.roles && !(id in land.roles) && land.only) continue; const path = P2[id] = new Path2D(); for (const r of land.states[id].p) { (r.length < 400 ? smooth(r, 2) : r).forEach(([la, lo], i) => { const [x, y] = P(la, lo); i ? path.lineTo(x, y) : path.moveTo(x, y); }); path.closePath(); }
      const c = LANDC[land.roles[id] || 'neutral']; if (!land.roles[id]) continue; g.save(); g.clip(path, 'evenodd'); g.fillStyle = c; g.globalAlpha = .27; g.fill(path, 'evenodd'); g.strokeStyle = c; g.globalAlpha = .6; g.lineWidth = 3.4 * k; g.stroke(path); g.restore(); }
    for (const id in P2) { g.strokeStyle = '#fffdf0'; g.globalAlpha = .8; g.lineWidth = .62 * k; g.stroke(P2[id]); } /* two neighbours share a line: the later one wipes the other's dashes, so that it stays dashed */
    const [dc, d] = [dash.canvas, dash]; d.clearRect(0, 0, 2048, 2048); for (const id in P2) { d.globalCompositeOperation = 'destination-out'; d.setLineDash([]); d.lineWidth = 1.1 * k; d.stroke(P2[id]); d.globalCompositeOperation = 'source-over'; d.lineWidth = .42 * k; d.setLineDash([1.5 * k, .9 * k]); d.stroke(P2[id]); } g.globalAlpha = 1; g.drawImage(dc, 0, 0); }
  for (const [x, z, r, f = 1] of shade || []) { const X = (x + r * .35 + S / 2) * k, Y = (z + r * .28 + S / 2) * k, q = g.createRadialGradient(X, Y, 0, X, Y, r * k * 1.25); q.addColorStop(0, 'rgba(40,34,20,.5)'); q.addColorStop(.6, 'rgba(40,34,20,.3)'); q.addColorStop(1, 'rgba(40,34,20,0)'); g.save(); g.translate(0, Y * (1 - f)); g.scale(1, f); g.fillStyle = q; g.fillRect(X - r * k * 1.3, Y - r * k * 1.3, r * k * 2.6, r * k * 2.6); g.restore(); }
  if (!U.uO.value) { U.uO.value = tex(oc, true); U.uO.value.premultiplyAlpha = true; U.uO.value.anisotropy = 4; } U.uO.value.needsUpdate = true; U.uOR.value.set(V.cx - S / 200 * V.w, V.cy - S / 200 * V.w, S / 100 * V.w); }
const mini = () => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), d = g.createImageData(512, 512); for (let i = 0; i < 262144; i++) { const x = i % 512, y = i >> 9; let l = 0; for (const [a, b] of [[1, 1], [2, 1], [1, 2], [2, 2]]) l += base.A[(y * 4 + b) * 2048 + x * 4 + a] > 8; d.data.set([mix(63, 244, l / 4), mix(159, 236, l / 4), mix(176, 210, l / 4), 255], i * 4); } g.putImageData(d, 0, 0); return c; };
return {base:'', init, detail, view, fit, set, paintSheet, ground, U, mini, MX, MY, LAT, LON, kmOf, veOf, BASE:() => base};
})();
