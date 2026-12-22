"""The one permanent terrain of the 3D atlas: Europe, the Mediterranean and the Middle East.
Every tile is two 512 px pictures, Web Mercator:
  "z/x/y"  height, grey JPEG. 0 = water; land = 14 + 241*sqrt(height_m/4800), so low land keeps ~1 m steps.
  "rz/x/y" relief, grey WebP. Light, cast shadows and hollows worked out here from the full heights; 128 = flat open ground.
They are kept in the cache and packed into 3d/w/*.js (2x2 tiles in a pack, all of level 4 in one). 3d/w/index.js lists them.
Levels: 4 = whole region (always loaded), 6 = whole region, 7 and 8 = the AREAS, 9 = the CLOSE boxes.
A new area with fine detail: add its box to AREAS (and CLOSE) and run again (existing tiles are skipped).
Heights: Terrain Tiles on AWS (SRTM, GMTED, ETOPO1). Coast inland check, lakes and rivers: Natural Earth 10m.
usage: python3 tools/terrain/world3d.py        needs numpy scipy pillow"""
import base64, json, math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); PACKS = os.path.join(ROOT, '3d/w'); CACHE = os.path.expanduser(os.environ.get('ATLAS_CACHE', '~/.atlas-cache')) + '/world3d/'; OUT = CACHE + 'tiles'
BOX = (22, -12, 60, 62)                       # south, west, north, east
AREAS = {'italy':(36.5, 6.6, 46.9, 18.6), 'greece':(36.3, 20.6, 40.4, 26.6), 'israel':(29.4, 34.1, 33.6, 36.4), 'bosphorus':(40.4, 28.0, 41.4, 29.6), 'nile delta':(29.7, 29.6, 31.6, 32.6)}
CLOSE = {'central italy':(41.2, 9.9, 44.7, 13.6), 'attica':(36.7, 22.0, 38.5, 24.2), 'israel':(31.0, 34.4, 33.2, 35.9)}
SRC = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/%d/%d/%d.png'; NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/%s.geojson'
def get(url, name):
    p = CACHE + name
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        for k in range(4):
            try: d = urllib.request.urlopen(url, timeout=60).read(); break
            except Exception:
                if k == 3: raise
        open(p + '.t', 'wb').write(d); os.replace(p + '.t', p)
    return p
fx = lambda lo, z: (lo + 180) / 360 * 2 ** z
fy = lambda la, z: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2 ** z
def tiles(z, b): return [(z, x, y) for x in range(int(fx(b[1], z)), int(fx(b[3], z)) + 1) for y in range(int(fy(b[2], z)), int(fy(b[0], z)) + 1)]
def rings(name, keep=lambda p: True):
    out = []
    for f in json.load(open(get(NE % name, 'ne/' + name + '.json')))['features']:
        g = f['geometry']
        if not g or not keep(f['properties']): continue
        for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
            for i, r in enumerate(poly):
                a = np.array(r)[:, :2]
                if a[:, 0].max() > BOX[1] - 3 and a[:, 0].min() < BOX[3] + 3 and a[:, 1].max() > BOX[0] - 3 and a[:, 1].min() < BOX[2] + 3: out.append((a, i > 0))
    return out
def merc(a, z): la = np.radians(np.clip(a[:, 1], -85, 85)); return np.c_[(a[:, 0] + 180) / 360 * 2 ** z, (1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * 2 ** z]
PAD = 24
def mask(R, z, x, y):
    im = Image.new('L', (512 + 2 * PAD,) * 2); d = ImageDraw.Draw(im)
    for a, hole in R:
        p = (merc(a, z) - (x, y)) * 512 + PAD
        if p[:, 0].max() < 0 or p[:, 1].max() < 0 or p.min() > 560 or p[:, 0].min() > 560 or p[:, 1].min() > 560: continue
        d.polygon([tuple(q) for q in p], fill=0 if hole else 255)
    return np.array(im) > 0
RP, VE = 64, {4:16, 6:8, 7:5.5, 8:4, 9:3.2}        # margin of the relief; how much it stretches heights, about as the page does
def raw(z, x, y):                                                # one source tile; the map has no ground outside the world
    a = np.asarray(Image.open(get(SRC % (z, x, y), f't/{z}/{x}/{y}.png')).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def relief(h, m, ve):
    """h with a margin of RP pixels, m = metres per pixel. Light from the north-west, like the page"""
    q = h * ve / m; L = np.array([-.58, -.47, .62]); L /= np.linalg.norm(L)
    def lamb(f): gy, gx = np.gradient(f); return (-gx * L[0] - gy * L[1] + L[2]) / np.sqrt(gx * gx + gy * gy + 1)
    big, mid = nd.gaussian_filter(q, 9), nd.gaussian_filter(q, 3); lit = .5 * lamb(nd.gaussian_filter(q, .6)) + .3 * lamb(mid) + .2 * lamb(big)
    top = np.full_like(q, -9e9); tan = L[2] / np.hypot(L[0], L[1]); ux, uy = L[0] / np.hypot(L[0], L[1]), L[1] / np.hypot(L[0], L[1])
    for k in range(1, 40): d = k * 1.5; top = np.maximum(top, nd.shift(q, (-uy * d, -ux * d), order=1, mode='nearest') - d * tan)
    shadow = nd.gaussian_filter(np.clip((top - q) / 2.5, 0, 1), 1.1)
    hollow = np.clip((mid - q) * .16, -.35, .6) + np.clip((big - mid) * .07, -.35, .6)
    v = lit / L[2] * (1 - .34 * shadow) - .30 * hollow; return np.clip(128 * v, 0, 255)[RP:-RP, RP:-RP]
def make(t):
    z, x, y = t; f = f'{OUT}/{z}/{x}/{y}.jpg'; g = f'{OUT}/r{z}/{x}/{y}.webp'
    if os.path.exists(f) and os.path.exists(g): return 1
    H = np.block([[raw(z + 1, 2 * x + i, 2 * y + j) for i in range(-1, 3)] for j in range(-1, 3)]); h = H[256:768, 256:768]
    land = mask(LAND, z, x, y); inner = nd.distance_transform_edt(land)[PAD:-PAD, PAD:-PAD] > {4:1.5, 6:3, 7:6, 8:12, 9:24}[z]; lake = mask(LAKE, z, x, y)[PAD:-PAD, PAD:-PAD]
    wet = ((h <= 0) & ~inner) | lake
    if wet.all() and z > 4: return 0
    os.makedirs(os.path.dirname(f), exist_ok=True); os.makedirs(os.path.dirname(g), exist_ok=True)
    v = np.where(wet, 0, 14 + 241 * np.sqrt(np.clip(h, 0, 4800) / 4800)); Image.fromarray(np.round(v).astype(np.uint8)).save(f, quality=86 if z > 4 else 90)
    la = math.atan(math.sinh(math.pi * (1 - 2 * (y + .5) / 2 ** z))); R = relief(np.maximum(H, 0)[256 - RP:768 + RP, 256 - RP:768 + RP], 40075016 * math.cos(la) / 2 ** z / 512, VE[z])
    Image.fromarray(np.where(wet, 128, R).round().astype(np.uint8)).save(g, quality=72, method=6); return 1
if __name__ == '__main__':
    LAND, LAKE = rings('ne_10m_land') + rings('ne_10m_minor_islands'), rings('ne_10m_lakes', lambda p: p.get('scalerank', 9) <= 9 and 'Reservoir' not in str(p.get('featurecla'))); want = tiles(4, BOX) + tiles(6, BOX) + sorted({t for b in AREAS.values() for z in (7, 8) for t in tiles(z, b)}) + sorted({t for b in CLOSE.values() for t in tiles(9, b)})
    urls = [(z + 1, 2 * x + i, 2 * y + j) for z, x, y in want for i in range(-1, 3) for j in range(-1, 3)]; urls = sorted(set(urls))
    with cf.ThreadPoolExecutor(24) as ex: list(ex.map(lambda t: get(SRC % t, 't/%d/%d/%d.png' % t), urls))
    from multiprocessing import Pool
    with Pool(4) as p: ok = p.map(make, want, 2)
    have = {}
    for (z, x, y), o in zip(want, ok):
        if o: have.setdefault(z, []).append(f'{x}/{y}')
    packs = {}
    for z, l in have.items():
        for k in l:
            x, y = map(int, k.split('/')); q = packs.setdefault('4' if z == 4 else f'{z}-{x >> 1}-{y >> 1}', {})
            for n, e in ((f'{z}', 'jpg'), (f'r{z}', 'webp')): q[f'{n}/{k}'] = base64.b64encode(open(f'{OUT}/{n}/{k}.{e}', 'rb').read()).decode()
    os.makedirs(PACKS, exist_ok=True)
    for n in os.listdir(PACKS): os.remove(f'{PACKS}/{n}')
    for n, t in packs.items(): open(f'{PACKS}/{n}.js', 'w').write(f"(window.PACK ||= {{}})['{n}'] = " + json.dumps(t, separators=(',', ':')) + ';\n')
    # rivers: Natural Earth, except the ones traced for the atlas (Tiber, Aniene, Arno)
    riv = []; OWN = {'Tevere', 'Tiber', 'Arno', 'Aniene'}
    for n in ('ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe'):
        for f in json.load(open(get(NE % n, 'ne/' + n + '.json')))['features']:
            p, g = f['properties'], f['geometry']
            if not g or p.get('name') in OWN or p.get('name_en') in OWN or (p.get('scalerank') or 0) > (9 if 'lake' in n else 11): continue
            for l in (g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]):
                a = np.array(l)[:, :2]
                if a[:, 0].max() < BOX[1] or a[:, 0].min() > BOX[3] or a[:, 1].max() < BOX[0] or a[:, 1].min() > BOX[2]: continue
                keep = [0]
                for i in range(1, len(a)):
                    if np.hypot(*(a[i] - a[keep[-1]])) > .025 or i == len(a) - 1: keep.append(i)
                riv.append([int(p.get('scalerank') or 0), [[round(float(la), 3), round(float(lo), 3)] for lo, la in a[keep]]])
    own = {}
    for f in ('latium-rivers.json', 'arno-full.json'):
        for k, v in json.load(open(os.path.join(ROOT, 'tools/terrain', f))).items(): own[k] = v
    for k, v in own.items():
        if isinstance(v, list) and v and isinstance(v[0], list): riv.append([3, [[round(p[0], 4), round(p[1], 4)] for p in v]])
    open(PACKS + '/index.js', 'w').write('const WORLD = ' + json.dumps({'box':BOX, 'tiles':{z:' '.join(v) for z, v in have.items()}, 'rivers':riv}, separators=(',', ':')) + ';\n'); print(len(packs), 'packs', {z:len(v) for z, v in have.items()}, len(riv), 'rivers', list(own))
