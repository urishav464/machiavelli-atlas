/* Atlas 3D kit: turns one step of ch/NN.js (cities, zones, lines, tl, roles) into a tabletop terrain model.
   Nothing here belongs to a chapter. Per-chapter extras live in 3d/scene/NN.js, terrain in 3d/stage/<region>.js. */
const Kit = (() => {
const T = THREE, V = T.Vector3, UP = new V(0, 1, 0);
const ROLEC = {core:'#1f4e8c', gain:'#6f9bd6', ally:'#e2a21d', enemy:'#b3261e', rival:'#b3261e', neutral:'#8b8f8c', vassal:'#8fb0de', pu:'#8fb0de', crack:'#e2702c', razed:'#55585a', gone:'#777', disp:'#8d6fb0', trad:'#6f9bd6'};
const LANDC = {...ROLEC, core:'#4f8fe8', gain:'#8fc0ff', ally:'#ffc42e', enemy:'#f0523e', rival:'#f0523e', neutral:'#fbfbf4', crack:'#ff8f3d', disp:'#a77fe0', razed:'#8d8d8d'};
const LINEC = {raid:'#b3261e', raid2:'#b3261e', war:'#b3261e', war2:'#b3261e', rwar:'#1f4e8c', rwar2:'#1f4e8c', ow:'#1f4e8c', ow2:'#1f4e8c', army:'#6a3fa0', army2:'#6a3fa0', trek:'#8a5a1e', move:'#5b4a36', flight:'#1b6f8f',
  journey:'#2f7a3b', link:'#2f7a3b', news:'#a8640a', ally:'#c98a10', trade:'#1f4e8c', sale:'#9a3b1e', voyage:'#0e6a80', mole:'#6b5532', canal:'#0e6a80'};
const SURE = new Set(['raid','war','rwar','ow','army','mole']);                       // the source describes the road; everything else is dashed
const TROOP = new Set(['raid','raid2','war','war2','rwar','rwar2','ow','ow2','army','army2','trek','move']);
const rnd = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sst(0, 1, x - i), v = sst(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const smooth = (p, it = 3) => { if (p.length < 3) return p; for (; it--;) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([.75*a[0]+.25*b[0], .75*a[1]+.25*b[1]], [.25*a[0]+.75*b[0], .25*a[1]+.75*b[1]]); } o.push(p[p.length - 1]); p = o; } return p; };

/* ---------- terrain stage ---------- */
const stages = {};
async function borders(name) { if (!(window.BORDERS && BORDERS[name])) await load('borders/' + name); return BORDERS[name]; }
const load = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = Kit.base + f + '.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
async function stage(name) {
  if (stages[name]) return stages[name];
  if (!(window.STAGE && STAGE[name])) await load('stage/' + name);
  const S = STAGE[name], im = new Image(); im.src = S.png; await im.decode();
  const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; const g = c.getContext('2d', {willReadFrequently:true, colorSpace:'srgb'}); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, S.w, S.h).data, h = new Float32Array(S.w * S.h), m = new Uint8Array(S.w * S.h);
  for (let i = 0; i < h.length; i++) { h[i] = (d[i*4] * 256 + d[i*4+1]) / 2 - 50; m[i] = d[i*4+2]; }
  S.png = null; return stages[name] = {...S, H:h, M:m};
}
/* a chapter with no scene file still works: the region is found from the coordinates, the period from the year */
const REGIONS = {latium:[41.2, 11.7, 42.5, 13.65], tuscany:[42.35, 9.6, 45, 12.25]};
const region = m => { const p = [...(m.cities || []), ...(m.pins || []), ...(m.zones || []), ...(m.lines || []).flatMap(l => l.pts)]; return Object.keys(REGIONS).find(k => { const [a, b, c, d] = REGIONS[k]; return p.length && p.every(q => q[0] > a && q[0] < c && q[1] > b && q[1] < d); }); };
/* the piece of land a step stands on: everything in the step, a margin, and the shape of the screen */
function frame(S, map, view) {
  if (map.fit) map = {cities:map.fit, tight:1};
  let [a, b, c, d] = [90, 180, -90, -180]; const add = (y, x) => { a = Math.min(a, y); b = Math.min(b, x); c = Math.max(c, y); d = Math.max(d, x); };
  (map.cities || []).forEach(p => add(p[0], p[1])); (map.pins || []).forEach(p => add(p[0], p[1])); (map.lines || []).forEach(l => l.pts.forEach(p => add(p[0], p[1])));
  (map.zones || []).forEach(z => { const r = z[2] / 111000; add(z[0] - r, z[1] - r * 1.35); add(z[0] + r, z[1] + r * 1.35); }); (map.tl || []).forEach(p => add(p[0], p[1]));
  const kx = 111.32 * Math.cos((a + c) / 2 * Math.PI / 180), ky = 110.95; let cy = (a + c) / 2, cx = (b + d) / 2;
  let w = Math.max((d - b) * kx * (map.tight ? 1 : 1.34), 42), h = Math.max((c - a) * ky * (map.tight ? 1 : 1.3), 34); const want = clamp(1.12 / view, .62, 1.45);
  if (h / w < want) h = w * want; else w = h / want;
  const [la0, lo0, la1, lo1] = S.bbox; w = Math.min(w, (lo1 - lo0) * kx); h = Math.min(h, (la1 - la0) * ky);
  cx = clamp(cx, lo0 + w / 2 / kx, lo1 - w / 2 / kx); cy = clamp(cy + h * .07 / ky, la0 + h / 2 / ky, la1 - h / 2 / ky);
  return {w, h, cy, cx, kx, ky};
}
const slab = r => { const {w, h, cy, cx, kx, ky} = r, u = 100 / w;                  // world units per km; the slab is always 100 wide
  return {w, h, u, W:100, D:h * u, xz:(la, lo) => [(lo - cx) * kx * u, (cy - la) * ky * u], ll:(x, z) => [cy - z / u / ky, cx + x / u / kx]}; };
/* steps that play in the same area share one ground: which steps, from the frames */
function share(S, steps, view) { const fs = steps.map(s => region(s.map) ? frame(S, s.map, view) : null), out = []; let cur = null;
  const uni = L => { const y0 = Math.min(...L.map(f => f.cy - f.h / 2 / f.ky)), y1 = Math.max(...L.map(f => f.cy + f.h / 2 / f.ky)), x0 = Math.min(...L.map(f => f.cx - f.w / 2 / f.kx)), x1 = Math.max(...L.map(f => f.cx + f.w / 2 / f.kx)), {kx, ky} = L[0]; return {cy:(y0 + y1) / 2, cx:(x0 + x1) / 2, w:(x1 - x0) * kx, h:(y1 - y0) * ky, kx, ky}; };
  fs.forEach((f, i) => { if (!f) { cur = null; return; } if (cur) { const u = uni([...cur.fs, f]), m = Math.min(...cur.fs.map(q => q.w), f.w); if (u.w / m > 3.3 || u.h / m > 3.9) cur = null; } if (!cur) out.push(cur = {fs:[], idx:[]}); cur.fs.push(f); cur.idx.push(i); });
  return out.map(g => ({idx:g.idx, fs:g.fs, rect:uni(g.fs), key:g.idx.join()})); }
function terrain(S, F, kav) {
  const N = 320, M = Math.round(N * F.D / F.W), n1 = N + 1, y = new Float32Array(n1 * (M + 1)), hm = new Float32Array(y.length), wet = new Float32Array(y.length);
  const [la0, lo0, la1, lo1] = S.bbox, cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)));
  const px = (A, i, j) => A[clamp(j, 0, S.h - 1) * S.w + clamp(i, 0, S.w - 1)];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const [la, lo] = F.ll((i / N - .5) * F.W, (j / M - .5) * F.D), X = (lo - lo0) / (lo1 - lo0) * S.w - .5, Y = (la1 - la) / (la1 - la0) * S.h - .5, a = Math.floor(X), b = Math.floor(Y), t = X - a, v = Y - b, k = j * n1 + i;
    const r = o => cub(px(S.H, a - 1, b + o), px(S.H, a, b + o), px(S.H, a + 1, b + o), px(S.H, a + 2, b + o), t);
    hm[k] = Math.max(0, cub(r(-1), r(0), r(1), r(2), v)); const s = (i, j) => px(S.M, i, j) === 255 ? 1 : 0; wet[k] = mix(mix(s(a, b), s(a + 1, b), t), mix(s(a, b + 1), s(a + 1, b + 1), t), v);
    if (px(S.M, Math.round(X), Math.round(Y)) === 128) wet[k] = -1;
  }
  const sorted = Float32Array.from(hm).sort(), rel = Math.max(40, sorted[Math.floor(sorted.length * .985)] - sorted[Math.floor(sorted.length * .02)]) / 1000;
  const ve = Math.round(clamp(8.5 / (rel * F.u), 1, 5) * 2) / 2, base = Math.max(0, sorted[Math.floor(sorted.length * .01)] - 20), q = ve * F.u / 1000;
  const sea = wet.some(w => w > .5);
  for (let k = 0; k < y.length; k++) { const l = .35 + Math.max(0, hm[k] - (sea ? 0 : base)) * q; y[k] = wet[k] > 0 ? mix(l, -1.6, sst(.35, .65, wet[k])) : l - (wet[k] < 0 ? .15 : 0); }
  const at = (A, x, z) => { const X = clamp((x / F.W + .5) * N, 0, N - .001), Y = clamp((z / F.D + .5) * M, 0, M - .001), i = X | 0, j = Y | 0, t = X - i, v = Y - j, k = j * n1 + i; return mix(mix(A[k], A[k+1], t), mix(A[k+n1], A[k+n1+1], t), v); };
  const rivers = Object.values(S.rivers || {}).map(r => smooth(r.filter((_, i) => i % 3 === 0 || i === r.length - 1).map(p => F.xz(p[0], p[1])), 2));
  const rw = clamp(.2 * F.u, .5 * kav, 1);                                             // river width in units
  for (const r of rivers) for (const [x, z] of r) { const i0 = (x / F.W + .5) * N, j0 = (z / F.D + .5) * M; for (let j = Math.ceil(j0 - 2); j <= j0 + 2; j++) for (let i = Math.ceil(i0 - 2); i <= i0 + 2; i++) if (i >= 0 && j >= 0 && i <= N && j <= M) { const k = j * n1 + i, c = at(y, x, z) ; if (wet[k] <= 0 && Math.hypot(i - i0, j - j0) < 1.6) y[k] = Math.min(y[k], c); } }
  /* painted skin */
  const TW = 1350, TH = Math.round(TW * F.D / F.W), cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d'), img = g.createImageData(TW, TH), D = img.data;
  const C = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], ramp = [[0,'#c9d694'],[90,'#d3d892'],[260,'#bccb7c'],[520,'#a5bb6b'],[900,'#a9b57a'],[1350,'#cfc49c'],[1900,'#ebe3cf'],[2800,'#ffffff']].map(([h, c]) => [h, C(c)]);
  const fields = ['#eed98a','#dbe09c','#bfce74','#f3e3a4','#e6c98a','#cfd98a'].map(C), wood = C('#7da05a'), rock = C('#d3c2a2'), sand = C('#ead9a4'), water = C('#3f9fb0'), cell = 3.4 * clamp(F.u / 3, .3, 1.2);
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
    const x = ((i + .5) / TW - .5) * F.W, z = ((j + .5) / TH - .5) * F.D, h = at(hm, x, z), w = at(wet, x, z), e = .45, sl = Math.hypot(at(y, x + e, z) - at(y, x - e, z), at(y, x, z + e) - at(y, x, z - e)) / (2 * e);
    let a = 0; while (a < ramp.length - 2 && h > ramp[a + 1][0]) a++; const t = clamp((h - ramp[a][0]) / (ramp[a+1][0] - ramp[a][0]), 0, 1); let c = [0,1,2].map(q => mix(ramp[a][1][q], ramp[a+1][1][q], t)); const put = (k, v) => { c = [mix(c[0], k[0], v), mix(c[1], k[1], v), mix(c[2], k[2], v)]; };
    const big = noise(x * .11 + 40, z * .11 + 9), fine = noise(x * 1.9, z * 1.9), f = (1 - sst(.10, .32, sl)) * (1 - sst(350, 700, h)) * sst(.32, .5, big);
    if (f > .02) { const ang = noise(x * .06, z * .06) * 6, X = (x * Math.cos(ang | 0) + z * Math.sin(ang | 0)) / cell, Y = (z * Math.cos(ang | 0) - x * Math.sin(ang | 0)) / cell * 1.6, ex = X - Math.floor(X), ey = Y - Math.floor(Y); put(fields[Math.floor(hash(Math.floor(X), Math.floor(Y)) * 6)], f * .75); if (ex < .07 || ey < .08) put(wood, f * .3); }
    put(wood, sst(.44, .66, noise(x * .23 + 7, z * .23) * .72 + fine * .28) * sst(.08, .3, sl) * (1 - sst(1200, 1700, h)) * .72); put(rock, sst(.75, 1.5, sl) * .55);
    if (w > .02) put(sand, sst(.02, .3, w)); if (w > .5) c = [92, 176, 178]; if (w < -.5) c = water.slice();
    const s = .93 + fine * .13, k = (j * TW + i) * 4; D[k] = c[0] * s; D[k+1] = c[1] * s; D[k+2] = c[2] * s; D[k+3] = 255;
  }
  g.putImageData(img, 0, 0); g.lineCap = g.lineJoin = 'round'; const PX = TW / F.W;
  for (const [col, w] of [['#e6dcae', 1.7], ['#2f8ea6', 1], ['#6cc0cc', .35]]) { g.strokeStyle = col; g.lineWidth = rw * PX * w; for (const r of rivers) { g.beginPath(); r.forEach(([x, z], i) => { const X = (x + F.W / 2) * PX, Y = (z + F.D / 2) * PX; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); } }
  const skin = document.createElement('canvas'); skin.width = TW; skin.height = TH; const sk = skin.getContext('2d'); sk.drawImage(cv, 0, 0);
  const m = document.createElement('canvas'); m.width = TW >> 1; m.height = TH >> 1; { const mg = m.getContext('2d'), mi = mg.createImageData(m.width, m.height); for (let j = 0; j < m.height; j++) for (let i = 0; i < m.width; i++) mi.data[(j * m.width + i) * 4 + 3] = at(wet, ((i + .5) / m.width - .5) * F.W, ((j + .5) / m.height - .5) * F.D) > .45 ? 0 : 255; mg.putImageData(mi, 0, 0); }
  const paintLand = (land, f) => { const k = f.k;
  /* territories: a tint, a stronger band inside the edge, and a dashed line, because every border here is approximate */
  const spotsOf = {}; sk.globalAlpha = 1; sk.drawImage(cv, 0, 0); tex.needsUpdate = true;
  if (land) { const o = document.createElement('canvas'); o.width = TW; o.height = TH; const q = o.getContext('2d'); q.lineJoin = 'round'; const P2 = {};
    for (const [id, st] of Object.entries(land.states)) { const path = P2[id] = new Path2D(); for (const p of st.p) { smooth(p.map(([la, lo]) => F.xz(la, lo)), 2).forEach(([x, z], i) => { const X = (x + F.W / 2) * PX, Y = (z + F.D / 2) * PX; i ? path.lineTo(X, Y) : path.moveTo(X, Y); }); path.closePath(); }
      const c = LANDC[land.roles[id] || 'neutral']; q.save(); q.clip(path, 'evenodd'); q.fillStyle = c; q.globalAlpha = .3; q.fill(path, 'evenodd'); q.strokeStyle = c; q.globalAlpha = .62; q.lineWidth = 3.4 * k * PX; q.stroke(path); q.restore(); }
    for (const id in P2) { q.setLineDash([]); q.strokeStyle = '#fffdf0'; q.globalAlpha = .85; q.lineWidth = .62 * k * PX; q.stroke(P2[id]); } for (const id in P2) { q.globalAlpha = 1; q.strokeStyle = '#33211a'; q.lineWidth = .42 * k * PX; q.setLineDash([1.5 * k * PX, .9 * k * PX]); q.stroke(P2[id]); }
    q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0, TW, TH); sk.drawImage(o, 0, 0);
    /* the roomiest visible point of each territory, for its name */
    const n = 44, kk = Math.round(n * f.D / 100), win = (X, Y) => [f.x + (X - .5) * 100 * k, f.z + (Y - .5) * f.D * k], who = []; for (let j = 0; j < kk; j++) for (let i = 0; i < n; i++) { const [x, z] = win((i + .5) / n, (j + .5) / kk); who.push(at(wet, x, z) > .45 || Math.abs(x) > 50 || Math.abs(z) > F.D / 2 ? null : Object.keys(P2).find(id => q.isPointInPath(P2[id], (x + F.W / 2) * PX, (z + F.D / 2) * PX, 'evenodd')) || null); }
    for (const id in P2) { let best = [1.4, null], cnt = 0; who.forEach((w, a) => { if (w !== id) return; cnt++; const i = a % n, j = a / n | 0; let d = Math.min((i + 1) * .8, (n - i) * .8, j + 1, kk - j); for (let r = 1; r < d; r++) for (let t = -r; t <= r; t++) for (const [u, v] of [[i + t, j - r], [i + t, j + r], [i - r, j + t], [i + r, j + t]]) if (u >= 0 && v >= 0 && u < n && v < kk && who[v * n + u] !== id) { d = r; break; } const [x, z] = win((i + .5) / n, (j + .5) / kk), near = Math.min(9, ...land.spots.map(s => Math.hypot(s[0] - x, (s[1] - z) * .8) / k)); d = Math.min(d, 7) + near * .45; if (d > best[0]) best = [d, [x, z]]; }); if (best[1] && cnt > n * kk * .012) spotsOf[id] = best[1]; } }
    return spotsOf; };
  const tex = new T.CanvasTexture(skin); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const geo = new T.PlaneGeometry(F.W, F.D, N, M); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position; for (let k = 0; k < y.length; k++) P.setY(k, y[k]); geo.computeVertexNormals();
  const G = new T.Group(), top = new T.Mesh(geo, new T.MeshLambertMaterial({map:tex})); top.castShadow = top.receiveShadow = true; G.add(top);
  /* cut sides: soil, clay, stone */
  const LOW = -6, pos = [], col = [], ring = []; for (let i = 0; i <= N; i++) ring.push(i); for (let j = 1; j <= M; j++) ring.push(j * n1 + N); for (let i = N - 1; i >= 0; i--) ring.push(M * n1 + i); for (let j = M - 1; j >= 0; j--) ring.push(j * n1);
  const layer = [[0,'#6d4f35'],[.9,'#8d6440'],[2.4,'#b88752'],[4,'#a3724a'],[99,'#7c5a42']].map(([d, c]) => [d, new T.Color(c)]);
  for (let r = 0; r < ring.length - 1; r++) { const a = ring[r], b = ring[r + 1], ys = [0, .9, 2.4, 4, 99], g4 = (k, d) => [P.getX(k), Math.max(LOW, P.getY(k) - d - (d && d < 9 ? .5 * noise(k * .09, d) : 0)), P.getZ(k)];
    for (let q = 0; q < 4; q++) { const A = g4(a, ys[q]), B = g4(b, ys[q]), Cc = g4(b, ys[q+1]), E = g4(a, ys[q+1]); pos.push(...A, ...B, ...Cc, ...A, ...Cc, ...E); const c = layer[q][1]; for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b); } }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); sg.computeVertexNormals(); const side = new T.Mesh(sg, new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide})); side.castShadow = true; G.add(side);
  if (sea) { const wa = new T.Mesh(new T.BoxGeometry(F.W - .05, 1.5, F.D - .05), new T.MeshPhongMaterial({color:'#2b8ba0', transparent:true, opacity:.74, shininess:90, specular:'#bfeaf0'})); wa.position.y = -.72; wa.receiveShadow = true; G.add(wa); }
  return {G, paintLand, y:(x, z) => Math.max(at(y, x, z), sea ? 0 : -9), h:(x, z) => at(hm, x, z), wet:(x, z) => at(wet, x, z), ve, rivers, sea};
}

/* ---------- pieces: every model is a list of [geometry, colour, x, y, z, rotY, sx, sy, sz, rotZ] merged into one mesh ---------- */
const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), roof = new T.ConeGeometry(.78, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0), cyl = new T.CylinderGeometry(.5, .5, 1, 9).translate(0, .5, 0), cone = new T.ConeGeometry(.5, 1, 7).translate(0, .5, 0), dome = new T.SphereGeometry(.5, 12, 6, 0, 7, 0, Math.PI / 2), ball = new T.IcosahedronGeometry(.5, 1);
const gable = (() => { const s = new T.Shape(); s.moveTo(-.55, 0); s.lineTo(.55, 0); s.lineTo(0, 1); s.closePath(); return new T.ExtrudeGeometry(s, {depth:1.08, bevelEnabled:false}).translate(0, 0, -.54); })();
function merge(L) {
  const pos = [], nor = [], col = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n = new T.Matrix3(), v = new V(), c = new T.Color();
  for (const [g0, color, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = sx, rz = 0] of L) { const g = g0.index ? (g0.flat ||= g0.toNonIndexed()) : g0; if (!g.fl) { g.computeVertexNormals(); g.fl = 1; } m.compose(new V(x, y, z), q.setFromEuler(e.set(0, ry, rz, 'YZX')), new V(sx, sy, sz)); n.getNormalMatrix(m); c.set(color);
    const P = g.attributes.position, R = g.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(R, i).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
const paint = new T.MeshLambertMaterial({vertexColors:true}), solid = (L, sh = true) => { const m = new T.Mesh(merge(L), paint); m.castShadow = sh; m.receiveShadow = true; return m; };
const WALL = '#fbf1da', STONE = '#eadcb9', TILE = ['#dd7a4d','#d2683f','#e58d5c','#c95c38'], MARB = '#f6f1e6';
/* landmarks: a few recognisable buildings, drawn as game pieces and not to scale; s = town radius */
const MARK = {
  temple:s => [[box, STONE, 0, 0, 0, 0, s*.95, s*.42, s*1.1], [box, '#cbb48c', 0, s*.42, -s*.1, 0, s*.5, s*.42, s*.62], ...[-.32,-.11,.11,.32].flatMap(x => [.44,.2].map(z => [cyl, MARB, x*s, s*.42, z*s, 0, s*.09, s*.44])), [box, MARB, 0, s*.85, 0, 0, s*.8, s*.07, s], [gable, TILE[0], 0, s*.92, 0, 0, s*.78, s*.24, s*.95]],
  duomo:s => [[box, MARB, 0, 0, s*.25, 0, s*.4, s*.5, s*.9], [gable, TILE[2], 0, s*.5, s*.25, 0, s*.42, s*.16, s*.85], [cyl, MARB, 0, 0, -s*.3, 0, s*.68, s*.62], [dome, TILE[0], 0, s*.6, -s*.3, 0, s*.7, s*.95], [cyl, MARB, 0, s*1.05, -s*.3, 0, s*.1, s*.18], [box, MARB, s*.36, 0, s*.6, 0, s*.17, s*1.15], [roof, TILE[0], s*.36, s*1.15, s*.6, 0, s*.17, s*.1]],
  lean:s => { const L = [[box, MARB, -s*.1, 0, 0, 0, s*.75, s*.4, s*.38], [gable, '#8f9aa0', -s*.1, s*.4, 0, Math.PI/2, s*.4, s*.16, s*.72], [dome, '#8f9aa0', s*.12, s*.42, 0, 0, s*.36, s*.5]]; for (let i = 0; i < 7; i++) L.push([cyl, i % 2 ? '#e3dccb' : MARB, s*.62 + i*s*.024, i*s*.18, s*.2, 0, s*(i === 6 ? .2 : .28), s*.17, s*(i === 6 ? .2 : .28), -.09]); return L; },
  mangia:s => [[box, '#b5603c', 0, 0, 0, 0, s*.8, s*.4, s*.4], [box, '#b5603c', s*.3, 0, s*.1, 0, s*.15, s*1.45], [box, MARB, s*.3, s*1.45, s*.1, 0, s*.21, s*.2]],
  towers:s => [[box, '#b8694a', 0, 0, 0, 0, s*.14, s*1.6, s*.14, -.03], [box, '#b8694a', s*.35, 0, s*.1, 0, s*.15, s*.85, s*.15, .07], [box, WALL, -s*.4, 0, 0, 0, s*.5, s*.35, s*.7], [gable, TILE[1], -s*.4, s*.35, 0, 0, s*.5, s*.18, s*.65]],
  rocca:s => [[box, STONE, 0, 0, 0, 0, s*.75, s*.5, s*.75], ...[[-1,-1],[1,-1],[-1,1],[1,1]].flatMap(([a, b]) => [[cyl, STONE, a*s*.38, 0, b*s*.38, 0, s*.26, s*.7], [cone, TILE[1], a*s*.38, s*.7, b*s*.38, 0, s*.32, s*.24]])]
};
const MARKS = {roman:{'רומא':'temple'}, 1500:{'פירנצה':'duomo','פיזה':'lean','סיינה':'mangia','בולוניה':'towers','פיומבינו':'rocca'}};   // by place name, for every chapter
function town(L, x, z, r, id, o, Y) {
  const R = rnd(id), ruin = o.role === 'razed', old = o.era === 'roman', free = o.mark ? r * .5 : 0;
  const n = Math.round(5 + r * (o.small ? 1.8 : 4.2)), b = Math.min(r * .2 + .45, 1.45); for (let i = 0, t = 0; i < n && t < 160; t++) { const a = t * 2.399 + R() * .5, d = Math.sqrt((t + .6) / (n + 4)) * r * .86; if (d < free || d > r * .9) continue; i++; const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, w = b * (.8 + R() * .5), h = b * (.65 + R() * .6) * (ruin ? .5 : 1), ry = Math.round(R() * 4) * .785 + .2, y = Y(X, Z) - .25;
    L.push([box, ruin ? '#77736c' : R() > .5 ? WALL : '#dcc7a0', X, y, Z, ry, w, h + .25, w * 1.35]); if (!ruin || R() > .6) L.push([gable, ruin ? '#5a5048' : TILE[R() * 4 | 0], X, y + h + .25, Z, ry, w * 1.05, w * .5, w * 1.35]);
    if (!old && !ruin && !o.small && R() > .72) L.push([box, '#cfae80', X + w * .6, y, Z, ry, w * .38, h * 2.6]); }
  if (!o.small) { const k = Math.max(10, Math.round(r * 3.2)); for (let i = 0; i < k; i++) { const a = i / k * 6.283, a2 = (i + 1) / k * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, X2 = x + Math.cos(a2) * r, Z2 = z + Math.sin(a2) * r, y = Math.min(Y(X, Z), Y(X2, Z2)) - .3, len = Math.hypot(X2 - X, Z2 - Z); L.push([box, STONE, (X + X2) / 2, y, (Z + Z2) / 2, -Math.atan2(Z2 - Z, X2 - X), len, r * .17 + .3, .26]); if (i % 2 === 0) L.push([old ? box : cyl, '#e4d6b4', X, y, Z, -a, r * .15, r * .29 + .3]); } }
  let top = Y(x, z); if (o.mark && MARK[o.mark]) for (const p of MARK[o.mark](r * .82)) { const q = p.slice(); q[2] = (q[2] || 0) + x; q[3] = (q[3] || 0) + top - (q[3] ? 0 : .3); q[4] = (q[4] || 0) + z; if (!p[3]) q[7] = (q[7] ?? q[6]) + .3; L.push(q); }
  const fx = x + r * .5, fz = z - r * .45, fh = r * (o.mark ? 1.5 : 1.05) + 1; const fy = Y(fx, fz); L.push([cyl, '#5b4630', fx, fy, fz, 0, .14, fh, .14], [box, ROLEC[o.role] || '#888', fx + r * .27 + .3, fy + fh - r * .34 - .3, fz, 0, r * .5 + .6, r * .32 + .3, .1]);
  return Math.max(top + r * (o.mark ? 1.15 : .7), fy + fh);
}
const man = (c, pike, horse) => { const y = horse ? .75 : 0, L = [[cyl, '#6b4a33', 0, y, 0, 0, .34, .42], [cyl, c, 0, y + .36, 0, 0, .52, .62], [ball, '#e2b48c', 0, y + 1.14, 0, 0, .36, .36], [dome, '#c9a24a', 0, y + 1.16, 0, 0, .44, .5], [cyl, '#4a3826', .3, y + .1, .05, 0, .07, pike ? 2.7 : 1.75], [cone, '#dfe3e6', .3, y + (pike ? 2.8 : 1.85), .05, 0, .15, .3]]; if (horse) L.push([box, '#7a5133', 0, .5, 0, 0, .42, .5, 1.3], [box, '#7a5133', 0, .85, .62, 0, .26, .6, .3], ...[[-.14,-.5],[.14,-.5],[-.14,.45],[.14,.45]].map(([a, b]) => [box, '#5c3b25', a, 0, b, 0, .12, .55])); else if (!pike) L.push([cyl, c, -.27, y + .22, .1, 0, .12, .7, .55]); return merge(L); };
const boat = c => merge([[box, '#7a5133', 0, 0, 0, 0, .8, .5, 2.4], [cone, '#7a5133', 0, .25, 1.2, 0, .8, .5, 1.2], [cyl, '#4a3826', 0, .4, 0, 0, .1, 2.2], [box, '#fbf6ea', 0, 1, .06, 0, 1.6, 1.3, .08], [box, c, 0, 2.5, .1, 0, .7, .3, .06]]);
const tent = (x, y, z, s, c) => [[cone, '#f3ead4', x, y, z, .4, s * 1.5, s * 1.1], [cone, c, x, y + s * .78, z, .4, s * .5, s * .4]];
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();

/* ---------- the ground: built once for all the steps that share it ---------- */
function ground(S, g, steps) {
  const F = slab(g.rect), focus = g.fs.map(f => { const [x, z] = F.xz(f.cy, f.cx), k = f.w / g.rect.w; return {x, z, k, D:100 * f.h / f.w}; }), kav = focus.reduce((a, f) => a + f.k, 0) / focus.length, t = terrain(S, F, kav), keep = [];
  g.idx.forEach((i, n) => { const m = steps[i].map, k = focus[n].k; [...(m.cities || []), ...(m.pins || []), ...(m.zones || [])].forEach(c => keep.push([...F.xz(c[0], c[1]), 6 * k])); (m.lines || []).filter(l => !l.arc).forEach(l => smooth(l.pts, 2).forEach(p => keep.push([...F.xz(p[0], p[1]), 2 * k]))); });
  const R = rnd(S.w + g.key), tr = [], sz = clamp(kav, .3, 1); for (let i = 0; i < 9000 && tr.length < 800; i++) { const x = (R() - .5) * (F.W - 2), z = (R() - .5) * (F.D - 2), y = t.y(x, z), sl = Math.hypot(t.y(x + .6, z) - y, t.y(x, z + .6) - y) / .6; if (Math.abs(t.wet(x, z)) > .01 || t.h(x, z) > 1500 || noise(x * .23 + 7, z * .23) * .8 + sl * .5 < .56 || keep.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2]) || t.rivers.some(r => r.some((p, q) => q % 4 === 0 && Math.hypot(p[0] - x, p[1] - z) < 1.2))) continue; tr.push([x, y, z, (.55 + R() * .55) * sz]); }
  if (tr.length) { const im = new T.InstancedMesh(merge([[cyl, '#6b4a2e', 0, 0, 0, 0, .22, .5], [ball, '#6a9a4c', 0, 1, 0, 0, 1.25, 1.35], [ball, '#86b35c', .18, 1.35, .15, 0, .8, .8]]), paint, tr.length), m = new T.Matrix4(); tr.forEach(([x, y, z, s], i) => im.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y - .1, z))); im.castShadow = true; t.G.add(im); }
  return {G:t.G, F, t, focus, idx:g.idx, key:g.key, dispose:() => trash(t.G)};
}
const trash = G => G.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.type !== 'Sprite') o.geometry.dispose(); if (o.material && o.material !== paint) { if (o.material.map && o.material.map !== soft) o.material.map.dispose(); o.material.dispose(); } });

/* ---------- one step, laid on the ground. Inside this group 100 units = the width of the step, whatever the ground's size ---------- */
function layer(gr, i, step, opt) {
  const f = gr.focus[gr.idx.indexOf(i)], k = f.k, map = step.map, G = new T.Group(); G.scale.setScalar(k); G.position.set(f.x, 0, f.z);
  const F = {u:gr.F.u * k, xz:(la, lo) => { const [x, z] = gr.F.xz(la, lo); return [(x - f.x) / k, (z - f.z) / k]; }}, t = {y:(x, z) => gr.t.y(x * k + f.x, z * k + f.z) / k}, L = [], anchors = [], ticks = [], paths = [], keep = [], era = opt.era || 'roman', X = opt.extra || {};
  const land = opt.land && {...opt.land, spots:[...(map.cities || []), ...(map.pins || []), ...(map.zones || [])].map(c => gr.F.xz(c[0], c[1]))}; const nm = gr.t.paintLand(land, f); t.names = Object.fromEntries(Object.entries(nm).map(([a, p]) => [a, [(p[0] - f.x) / k, (p[1] - f.z) / k]]));
  const spots = [...(map.cities || []).map(c => ({la:c[0], lo:c[1], n:c[2], id:c[3], role:c[4], small:!!c[6]})), ...(map.pins || []).map(p => ({la:p[0], lo:p[1], n:p[2], id:p[3], role:'neutral', small:true, pin:true}))].map(c => { [c.x, c.z] = F.xz(c.la, c.lo); return c; }), at = {};
  for (const c of spots) { let nn = 99; for (const o of spots) if (o !== c) nn = Math.min(nn, Math.hypot(o.x - c.x, o.z - c.z)); c.mark = MARKS[era][c.n]; c.r = Math.min(c.pin ? 2 : c.mark ? 7 : c.small ? 3.8 : 5.2, Math.max(1.8, nn * (c.small ? .4 : .55))); at[c.id] = c; keep.push([c.x, c.z, c.r + 1]);
    c.top = town(L, c.x, c.z, c.r, c.id, {...c, era}, t.y); anchors.push({kind:'city', x:c.x, y:c.top, z:c.z, base:t.y(c.x, c.z) + 1, text:c.n, col:ROLEC[c.role], id:c.id, pri:c.mark ? 0 : c.small ? 3 : 1, big:!!c.mark}); }
  for (const zn of map.zones || []) { const [x, z] = F.xz(zn[0], zn[1]), r = Math.max(2.2, zn[2] / 1000 * F.u), n = 22; for (let i = 0; i < n; i++) { const a = i / n * 6.283, X1 = x + Math.cos(a) * r, Z1 = z + Math.sin(a) * r; L.push([box, '#fff7dc', X1, t.y(X1, Z1) + .05, Z1, -a, .34, .3, r * .17]); }
    at[zn[4]] = {x, z, r}; keep.push([x, z, r]); anchors.push({kind:'zone', x, y:t.y(x, z) + 1.5, z, text:zn[3], id:zn[4], pri:2}); }
  for (const id of X.tents || []) { const c = at[id], R = rnd(id); if (c) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i / 9) * c.r * .8, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; L.push(...tent(x, t.y(x, z) - .1, z, 1 + R() * .3, opt.tentc || ROLEC.enemy)); } }
  for (const id in land && land.names || t.names) { if (land.names && !land.names[id]) continue; const nm = land.names && land.names[id], [x, z] = nm ? F.xz(nm[2], nm[3]) : t.names[id], s = nm ? {n:nm[0]} : land.states[id]; anchors.push({kind:'land', x, y:t.y(x, z) + 1, z, text:s.n, sub:nm && nm[1], col:ROLEC[land.roles[id] || 'neutral'], pri:nm ? -2 : 2.7, fixed:!!nm, info:[s.n, 'הגבול משוער. אין קו גבול מתועד: כל שטח צורף לעיר שהכי קל להגיע ממנה, לפי מי החזיק בכל עיר.', land.src]}); }
  for (const l of (map.tl || []).filter(l => !land || !Object.values(land.states).some(s => s.n.includes(l[2])))) { const [x, z] = F.xz(l[0], l[1]); anchors.push({kind:'land', x, y:t.y(x, z) + 1, z, text:l[2], col:ROLEC[l[3]], pri:5}); }
  /* lines: a ribbon on the ground when there is a road, a hop through the air when there is none */
  let T0 = .9; const mats = {};
  (map.lines || []).forEach((l, li) => { const c = LINEC[l.k] || '#555'; let P = smooth(l.pts).map(p => F.xz(p[0], p[1])), len = 0; const cum = [0], pts = []; const air = l.arc;
    if (air) { const a = P[0], b = P[P.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, k = (l.bend || .15) * d * .55; P = [...Array(41)].map((_, i) => { const u = i / 40, s = Math.sin(u * Math.PI); return [mix(a[0], b[0], u) - nx * k * s, mix(a[1], b[1], u) - nz * k * s]; }); const ya = t.y(...a), yb = t.y(...b), H = clamp(d * .2, 3, 11); P.forEach((p, i) => { const u = i / 40; pts.push(new V(p[0], Math.max(t.y(p[0], p[1]) + .8, mix(ya, yb, u) + H * Math.sin(u * Math.PI) + .8), p[1])); }); }
    else { for (let i = 0; i < P.length - 1; i++) { const d = Math.hypot(P[i+1][0] - P[i][0], P[i+1][1] - P[i][1]), n = Math.max(1, Math.ceil(d / .7)); for (let k = 0; k < n; k++) { const x = mix(P[i][0], P[i+1][0], k / n), z = mix(P[i][1], P[i+1][1], k / n); pts.push(new V(x, t.y(x, z), z)); } } const e = P[P.length - 1]; pts.push(new V(e[0], t.y(...e), e[1])); }
    for (let i = 1; i < pts.length; i++) cum.push(len += pts[i].distanceTo(pts[i-1])); const pos = s => { s = clamp(s, 0, len); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; return pts[i-1].clone().lerp(pts[i], (s - cum[i-1]) / ((cum[i] - cum[i-1]) || 1)); };
    const sure = SURE.has(l.k), w = air ? .42 : .72, vtx = [], stepL = sure ? .7 : air ? 1.5 : 2.1, on = sure ? 1 : air ? .55 : .62;
    for (let s = 0; s < len - .2; s += stepL) { const n = air ? 1 : 3; for (let q = 0; q < n; q++) { const a = pos(s + stepL * on * q / n), b = pos(Math.min(len, s + stepL * on * (q + 1) / n)), d = b.clone().sub(a).setY(0).normalize(), o = new V(-d.z * w, 0, d.x * w), lift = air ? 0 : .3; const p = [a.clone().add(o), a.clone().sub(o), b.clone().sub(o), b.clone().add(o)]; p.forEach(v => { v.y = air ? v.y : Math.max(v.y, t.y(v.x, v.z)) + lift; }); vtx.push(...[0,2,1,0,3,2].flatMap(i => p[i].toArray())); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(vtx, 3)); const rib = new T.Mesh(g, mats[c] ||= new T.MeshBasicMaterial({color:c, side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2})), total = vtx.length / 3; G.add(rib); if (air) rib.castShadow = true;
    if (!air) for (let i = 0; i < pts.length; i += 6) keep.push([pts[i].x, pts[i].z, 1.6]);
    const kind = l.k === 'voyage' ? 'boat' : TROOP.has(l.k) ? 'troop' : l.k === 'news' || l.k === 'journey' || l.k === 'link' || l.k === 'flight' ? 'rider' : null, roman = era === 'roman', rows = 5, cols = 3, cnt = kind === 'troop' ? rows * cols : kind ? 1 : 0; let im;
    if (cnt) { im = new T.InstancedMesh(kind === 'boat' ? boat(c) : man(c, !roman && kind === 'troop', kind === 'rider'), paint, cnt); im.castShadow = true; im.frustumCulled = false; G.add(im); }
    const dur = clamp(len * .055, 1.5, 4.2), t0 = T0; T0 += dur + .25; const M4 = new T.Matrix4(), Q = new T.Quaternion(), sc = kind === 'troop' ? 1.7 : 2.6, gap = 1.75, stop = kind === 'troop' ? Math.max(0, len - (at[(spots.find(q => Math.hypot(q.x - pts[pts.length-1].x, q.z - pts[pts.length-1].z) < q.r + .5) || {}).id]?.r || 0) - 1) : len;
    ticks.push(now => { const u = clamp((now - t0) / dur, 0, 1), e = sst(0, 1, u), s = stop * e, moving = u > 0 && u < 1; g.setDrawRange(0, Math.ceil(total * Math.min(1, (s + (u >= 1 ? 99 : 0)) / len) / 6) * 6);
      if (im) { im.visible = u > 0 || li === 0; for (let i = 0; i < cnt; i++) { const row = i / cols | 0, cl = i % cols - (cols - 1) / 2, sb = kind === 'troop' ? s - row * gap : s, a = pos(sb), b = pos(sb + .8), f = pos(sb - .8), d = b.sub(f).setY(0); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize(); if (kind === 'troop') { const back = Math.max(0, -sb); a.x += -d.z * cl * 1.5 - d.x * back; a.z += d.x * cl * 1.5 - d.z * back; a.y = t.y(a.x, a.z); }
          a.y += moving ? Math.abs(Math.sin(now * 9 + i * 1.7)) * (kind === 'troop' ? .28 : .12) : 0; if (kind === 'boat') a.y = .1 + Math.sin(now * 2) * .08; Q.setFromAxisAngle(UP, Math.atan2(d.x, d.z)); im.setMatrixAt(i, M4.compose(a, Q, new V(sc, sc, sc))); } im.instanceMatrix.needsUpdate = true; } });
    paths.push({l, pts, c}); if (l.lbl) { const m = pos(len * clamp(l.la ?? .5, .3, .7)); anchors.push({kind:'line', x:m.x, y:m.y + 1.2, z:m.z, text:l.lbl, col:c, line:l, pri:2.5}); } });
  for (const p of X.troops || []) { const c = p.id ? at[p.id] : (([x, z]) => ({x, z}))(F.xz(...p.ll)), im = new T.InstancedMesh(man(p.c || ROLEC.enemy, era !== 'roman'), paint, 12), M4 = new T.Matrix4(), Q = new T.Quaternion().setFromAxisAngle(UP, p.face || 0); for (let i = 0; i < 12; i++) { const q = p.s || 1, x = c.x + (p.dx || 0) + (i % 4 - 1.5) * 1.6 * q, z = c.z + (p.dz || 0) + ((i / 4 | 0) - 1) * 1.8 * q; im.setMatrixAt(i, M4.compose(new V(x, t.y(x, z), z), Q, new V(1.7 * q, 1.7 * q, 1.7 * q))); } im.castShadow = true; G.add(im); keep.push([c.x + (p.dx || 0), c.z + (p.dz || 0), 3.4]); }
  /* a broad arrow on the ground: who attacks whom. A sketch of the threat, not a road */
  (X.arrows || []).forEach((w, n) => { const a = F.xz(...w.a), b = F.xz(...w.b), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), o = [-d[1] / l, d[0] / l], v = [], N = 26, W = u => u > .7 ? 4.6 * (1 - u) / .3 : 1.1 + 1 * u, pt = (u, q) => { const x = a[0] + d[0] * u + o[0] * q, z = a[1] + d[1] * u + o[1] * q; return [x, t.y(x, z) + .7, z]; };
    for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N; for (let q = 0; q < 6; q++) { const f = (u, k) => pt(u, W(Math.min(u, 1)) * (k / 3 - 1)); const A = f(u0, q), B = f(u0, q + 1), C = f(u1, q + 1), E = f(u1, q); v.push(...A, ...C, ...B, ...A, ...E, ...C); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); G.add(new T.Mesh(g, new T.MeshBasicMaterial({color:w.c, side:T.DoubleSide}))); ticks.push(now => g.setDrawRange(0, Math.round(N * sst(0, 1, (now - .3 - n * .5) / 1.2)) * 36)); });
  for (const g of X.tags || []) { const [x, z] = F.xz(...g.ll); anchors.push({kind:'line', x, y:t.y(x, z) + 2, z, text:g.text, col:g.c, pri:.5, mark:1}); }
  /* what each side says: a bubble tied to its place */
  for (const b of X.say || []) { const c = at[b.id]; anchors.push({kind:'say', x:c.x, y:c.top || t.y(c.x, c.z) + 1.5, z:c.z, text:b.text, who:b.who, col:b.c, dir:b.dir, w:b.w, t:b.t || 0, id:b.id, pri:-1, spot:b.pos && (([x, z]) => [x, t.y(x, z), z])(F.xz(...b.pos))}); }
  for (const id of X.mute || []) for (let i = anchors.length; i--;) if (anchors[i].id === id && anchors[i].kind !== 'say') anchors.splice(i, 1);
  if (L.length) G.add(solid(L));
  /* haze: plague over a town, smoke over a burnt one */
  const haze = (c, col, n, rise, size, op) => { const sp = []; for (let i = 0; i < n; i++) { const m = new T.Sprite(new T.SpriteMaterial({map:soft, color:col, transparent:true, depthWrite:false, opacity:0})); G.add(m); sp.push([m, i / n, i * 2.4]); } ticks.push(now => sp.forEach(([m, p, a]) => { const u = (now * .09 + p) % 1, d = c.r * (rise > 5 ? .15 + u * .5 : .55 + .5 * Math.sin(a * 3)); m.position.set(c.x + Math.cos(a + now * .12) * d + (rise > 5 ? u * 2.5 : 0), t.y(c.x, c.z) + 1 + u * rise, c.z + Math.sin(a + now * .12) * d); m.scale.setScalar(size * (.6 + u * .7)); m.material.opacity = op * Math.sin(u * Math.PI); })); };
  for (const id of X.plague || []) if (at[id]) haze(at[id], '#6f8a12', 26, 5, 9, .6);
  for (const id of [...(X.smoke || []), ...spots.filter(c => c.role === 'razed').map(c => c.id)]) if (at[id]) haze(at[id], '#3d3a38', 12, 10, 3.6, .6);
  const wv = (x, y, z) => [x * k + f.x, y * k, z * k + f.z]; anchors.forEach(a => { [a.x, a.y, a.z] = wv(a.x, a.y, a.z); if (a.spot) a.spot = wv(...a.spot); }); paths.forEach(p => { p.pts = p.pts.map(q => new V(...wv(q.x, q.y, q.z))); });
  return {G, f, anchors, paths, end:T0, tick:now => ticks.forEach(f => f(now)), dispose:() => trash(G)};
}
return {stage, borders, share, ground, layer, region, ROLEC, LINEC, SURE, clamp, sst, base:''};
})();
