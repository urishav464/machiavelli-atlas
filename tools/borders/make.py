"""Approximate borders for the 3D atlas, from a checked table of towns (who held which town).
Every spot of land goes to the town that is cheapest to reach over the terrain; the Tiber can be a barrier. Output: 3d/borders/<region>-<set>.js
usage: python3 tools/borders/make.py tools/borders/latium-463.json | tools/borders/tuscany.json"""
import base64, heapq, io, json, os, re, sys
import numpy as np, contourpy
from PIL import Image
from scipy import ndimage as ndi
J = json.load(open(sys.argv[1])); base = os.path.basename(sys.argv[1])[:-5]; root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S = json.loads(re.match(r'.*?=(\{.*\});', open(f'{root}/3d/stage/{J["stage"]}.js').read(), re.S)[1])
im = np.asarray(Image.open(io.BytesIO(base64.b64decode(S['png'].split(',')[1])))).astype(int); h = (im[..., 0] * 256 + im[..., 1]) / 2 - 50; sea = im[..., 2] == 255
K = 3; H, W = [n // K for n in h.shape]; h = h[:H*K, :W*K].reshape(H, K, W, K).mean((1, 3)); sea = sea[:H*K, :W*K].reshape(H, K, W, K).mean((1, 3)) > .6
la0, lo0, la1, lo1 = S['bbox']; res = K * (la1 - la0) / S['h']; rc = lambda la, lo: (int((la1 - la) / res), int((lo - lo0) / res)); km = res * 111; kx = np.cos(np.radians((la0 + la1) / 2))
wall = np.zeros((H, W)); 
for r in J.get('barrier', []):
    p = S['rivers'][r]
    for a, b in zip(p[:-1], p[1:]):
        for t in (0, .33, .66): i, j = rc(a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t); wall[max(i,0):i+2, max(j,0):j+2] = 9 if 0 <= i < H and 0 <= j < W else 0
rough = ndi.gaussian_gradient_magnitude(h, 1) / (km * 1000)                       # slope
step = 1 + 9 * rough + np.maximum(h - 900, 0) / 500 + wall + sea * 6
lab = np.full((H, W), -1); dist = np.full((H, W), np.inf); q = []; ids = list(J['states'])
for n, s in enumerate(ids):
    for name, la, lo in J['states'][s][1]:
        i, j = rc(la, lo)
        if 0 <= i < H and 0 <= j < W: dist[i, j] = 0; lab[i, j] = n; q.append((0, i, j))
        else: print('outside', name)
heapq.heapify(q); D = [(0, 1, kx), (0, -1, kx), (1, 0, 1), (-1, 0, 1), (1, 1, 1.24), (1, -1, 1.24), (-1, 1, 1.24), (-1, -1, 1.24)]
while q:
    d, i, j = heapq.heappop(q)
    if d > dist[i, j]: continue
    for a, b, w in D:
        x, y = i + a, j + b
        if 0 <= x < H and 0 <= y < W and (n := d + w * step[x, y]) < dist[x, y]: dist[x, y] = n; lab[x, y] = lab[i, j]; heapq.heappush(q, (n, x, y))
def out(tag, merge):
    m = {**J.get('default_merge', {}), **merge}; L = np.array([ids.index(m.get(s, s)) for s in ids])[lab]; F = np.stack([ndi.gaussian_filter((L == n).astype(float), 3.4) for n in range(len(ids))]); R = {}
    for n, s in enumerate(ids):
        if not (L == n).any(): continue
        f = F[n] - np.delete(F, n, 0).max(0); f = np.pad(f, 1, constant_values=-1); polys = []
        for c in contourpy.contour_generator(z=f).lines(0):
            if len(c) < 14: continue
            c = c[::2] if len(c) > 40 else c; polys.append([[round(la1 - (y - .5) * res, 3), round(lo0 + (x - .5) * res, 3)] for x, y in c])
        nm = J['states'][s][0]; nm = J['states'][nm][0] if nm in J['states'] else nm; R[s] = {'n': J.get('names', {}).get(s, nm), 'p': polys}
    o = f'{root}/3d/borders/{tag}.js'; os.makedirs(os.path.dirname(o), exist_ok=True); open(o, 'w').write('(window.BORDERS=window.BORDERS||{})[%s]=%s;\n' % (json.dumps(tag), json.dumps(R, ensure_ascii=False, separators=(',', ':')))); print(o, len(R), 'states', os.path.getsize(o) // 1024, 'KB')
if 'sets' in J: [out(f'{base}-{t}', v['merge']) for t, v in J['sets'].items()]
else: out(base, {})
