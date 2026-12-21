"""Terrain stage for the 3D atlas (3d/). One stage = one region, built once and shared by every chapter that plays there.
Output: 3d/stage/<name>.js -> STAGE.<name> = {bbox, w, h, png (data URI: height = R*256+G - 100 in half-metres... see below; B: 255 sea, 128 lake), rivers}
  height in metres = (R*256 + G) / 2 - 50
usage: python3 tools/terrain/stage3d.py latium 11.7 13.6 41.2 42.5 0.0012 [--rivers file.json ...]
       DEM: every srtm tile in ~/.atlas-cache/dem that touches the bbox (get_dem.sh); lakes: WBD tiles if present."""
import argparse, base64, glob, io, json, os, re
import numpy as np, tifffile
from PIL import Image
from scipy import ndimage as ndi
ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('bb', nargs=4, type=float); ap.add_argument('res', type=float)
ap.add_argument('--rivers', nargs='*', default=[]); a = ap.parse_args()
lo0, lo1, la0, la1 = a.bb; W, H = int((lo1 - lo0) / a.res), int((la1 - la0) / a.res)
C = os.path.expanduser(os.environ.get('ATLAS_CACHE', '~/.atlas-cache')) + '/dem'
lon = lo0 + (np.arange(W) + .5) * a.res; lat = la1 - (np.arange(H) + .5) * a.res
z = np.zeros((H, W), np.float32); sea = np.ones((H, W), bool)
for f in glob.glob(C + '/srtm_*.tif'):
    t = [float(x) for x in open(f[:-3] + 'tfw').read().split()]; r = t[0]; x0, y0 = t[4], t[5]
    ci, ri = (lon - x0) / r, (y0 - lat) / r; d = None
    cs, rs = (ci > -.5) & (ci < 5999.5), (ri > -.5) & (ri < 5999.5)
    if not (cs.any() and rs.any()): continue
    d = tifffile.imread(f); c0, c1 = int(max(ci[cs][0] - 4, 0)), int(ci[cs][-1] + 5); r0, r1 = int(max(ri[rs][0] - 4, 0)), int(ri[rs][-1] + 5)
    s = d[r0:r1, c0:c1].astype(np.float32); nd = s < -1000; s[nd] = 0
    k = max(1, a.res / r); s = ndi.uniform_filter(s, round(k)) if k > 1.4 else s
    G = np.meshgrid(ri[rs] - r0, ci[cs] - c0, indexing='ij')
    z[np.ix_(rs, cs)] = ndi.map_coordinates(s, G, order=1, mode='nearest'); sea[np.ix_(rs, cs)] = ndi.map_coordinates(nd.astype(np.float32), G, order=1, mode='nearest') > .5
lb, n = ndi.label(sea); sz = ndi.sum(sea, lb, range(n + 1)); sea = (sz > 400)[lb] & sea     # small no-data holes are not sea
lake = np.zeros_like(sea)
for f in glob.glob(C + '/wbd/*_att.tif'):
    m = re.search(r'N(\d+)E(\d+)', os.path.basename(f)); fa, fo = int(m[1]) + 1, int(m[2])
    cs, rs = (lon >= fo) & (lon < fo + 1), (lat <= fa) & (lat > fa - 1)
    if cs.any() and rs.any(): v = tifffile.imread(f); lake[np.ix_(rs, cs)] |= v[np.ix_(((fa - lat[rs]) * 3600).astype(int), ((lon[cs] - fo) * 3600).astype(int))] == 3
v = np.clip((np.maximum(z, -40) + 50) * 2, 0, 65535).round().astype(np.uint16); v[sea] = 100
q = np.where(z > 300, 8, np.where(z > 80, 4, 2)); v = np.where(sea, 100, v // q * q).astype(np.uint16)       # coarser steps up high: smaller file
im = np.dstack([v >> 8, v & 255, np.where(sea, 255, np.where(lake, 128, 0))]).astype(np.uint8)
b = io.BytesIO(); Image.fromarray(im).save(b, 'PNG', compress_level=9)
riv = {}
for f in a.rivers:
    for k, p in json.load(open(f)).items(): riv[k] = [[round(x, 4), round(y, 4)] for x, y in p]
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); o = f'{root}/3d/stage/{a.name}.js'
open(o, 'w').write('(window.STAGE=window.STAGE||{}).%s=%s;\n' % (a.name, json.dumps({'bbox': [la0, lo0, la1, lo1], 'w': W, 'h': H, 'rivers': riv, 'png': 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()}, separators=(',', ':'))))
print(o, W, H, os.path.getsize(o) // 1024, 'KB', 'max', z.max(), 'sea', sea.mean().round(2), 'lake', lake.mean().round(4))
