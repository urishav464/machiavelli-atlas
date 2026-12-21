"""Arno from the Casentino bend to the sea for the 3D stage: Natural Earth 10m line snapped to the lowest ground (SRTM) inside a 2.5 km corridor,
joined to florence-rivers.json between 10.95E and 11.43E. Approximate backdrop, not a checked claim.  usage: arno_full.py ne_10m_rivers_europe.geojson"""
import heapq, json, os, sys
import numpy as np, tifffile
from scipy import ndimage as ndi
D = os.path.expanduser('~/.atlas-cache/dem/srtm_39_04'); T = os.path.dirname(os.path.abspath(__file__))
r = 1 / 1200; z = tifffile.imread(D + '.tif')[int((45 - 43.95) / r):int((45 - 43.3) / r), int(.2 / r):int(1.95 / r)].astype(np.float32); z[z < -100] = -5
rc = lambda la, lo: (int((43.95 - la) / r), int((lo - 10.2) / r))
ne = [c for f in json.load(open(sys.argv[1]))['features'] if f['geometry'] for c in ([f['geometry']['coordinates']] if f['geometry']['type'] == 'LineString' else f['geometry']['coordinates'])]
arno = [(y, x) for x, y in [c for c in ne if abs(c[0][0] - 11.6605) < .01 and abs(c[0][1] - 43.339) < .01][0]]
fl = json.load(open(T + '/florence-rivers.json'))['arno']; fl = [p for p in fl if p[1] > 10.95]
if fl[0][1] < fl[-1][1]: fl = fl[::-1]
def snap(pts, stick=.8):
    m = np.ones(z.shape, bool); P = []
    for a, b in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, 80): P.append(rc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    for i, j in P:
        if 0 <= i < z.shape[0] and 0 <= j < z.shape[1]: m[i, j] = False
    far = ndi.distance_transform_edt(m) * .08
    low = z - ndi.minimum_filter(z, 25); cost = np.where(far < 2.5, 1 + 1.2 * np.maximum(low, 0) + far * stick, 1e6)
    s, e = rc(*pts[0]), rc(*pts[-1]); s, e = [tuple(np.clip(q, 0, np.array(z.shape) - 1)) for q in (s, e)]
    dist = np.full(z.shape, np.inf); prev = {}; dist[s] = 0; h = [(0, s)]
    while h:
        c, (i, j) = heapq.heappop(h)
        if (i, j) == e: break
        if c > dist[i, j]: continue
        for di, dj in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, b = i + di, j + dj
            if 0 <= a < z.shape[0] and 0 <= b < z.shape[1] and cost[a, b] < 1e6:
                n = c + cost[a, b] * (1.41 if di and dj else 1)
                if n < dist[a, b]: dist[a, b] = n; prev[(a, b)] = (i, j); heapq.heappush(h, (n, (a, b)))
    o = [e]
    while o[-1] != s: o.append(prev[o[-1]])
    return [[round(43.95 - (i + .5) * r, 4), round(10.2 + (j + .5) * r, 4)] for i, j in o[::-1]][::2]
arno = arno[17:]   # the first points in Natural Earth follow the Chiana; the Arno proper starts here at Ponte Buriano
i0 = next(i for i, p in enumerate(arno) if p[1] < 11.45); j0 = next(i for i, p in enumerate(arno) if p[1] < 10.93)
# west of Empoli the plain is flat, so the line sticks to Natural Earth, moved onto the bridge in Pisa
west = [(43.7157, 10.4017) if abs(p[1] - 10.405) < .001 else p for p in arno[j0:] if abs(p[1] - 10.388) > .001]
out = snap(arno[:i0] + [tuple(fl[0])]) + fl + snap([tuple(fl[-1])] + west, 6)
json.dump({'arno': out}, open(T + '/arno-full.json', 'w')); print(len(out), out[0], out[-1])
for n, la, lo in [('Pisa, Ponte di Mezzo', 43.7157, 10.4017), ('Empoli', 43.718, 10.9476), ('Pontassieve', 43.775, 11.435), ('Cascina', 43.6756, 10.5549), ('Montevarchi', 43.5252, 11.5724), ('Ponte Buriano', 43.500, 11.803)]:
    k = min(out, key=lambda p: (p[0] - la) ** 2 + ((p[1] - lo) * .72) ** 2); print(n, 'nearest', k, 'km', round(111 * ((k[0] - la) ** 2 + ((k[1] - lo) * .72) ** 2) ** .5, 2))
