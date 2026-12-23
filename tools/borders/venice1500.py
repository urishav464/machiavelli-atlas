#!/usr/bin/env python3
"""Borders for about 1500, approximate: Venice on the mainland, and Florence (copied from tuscany-1500).
Every spot of land goes to the nearest town in the list; coast from Natural Earth 10m. Facts: facts/ch49.md.
usage: python3 tools/borders/venice1500.py   (writes 3d/borders/venice-1500.js)"""
import json, os, re
import contourpy, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); NE = os.path.expanduser(os.environ.get('ATLAS_CACHE', '~/.atlas-cache')) + '/world3d/ne/ne_10m_land.json'
VENICE = {'Venezia':(45.437, 12.333), 'Chioggia':(45.219, 12.278), 'Padova':(45.408, 11.886), 'Este':(45.223, 11.664), 'Rovigo':(45.07, 11.79), 'Legnago':(45.194, 11.302), 'Vicenza':(45.547, 11.548), 'Verona':(45.439, 10.994), 'Rovereto':(45.89, 11.041), 'Salo':(45.607, 10.521), 'Brescia':(45.536, 10.215), 'Breno':(45.959, 10.307), 'Bergamo':(45.696, 9.667), 'Crema':(45.363, 9.682), 'Treviglio':(45.521, 9.591), 'Cremona':(45.133, 10.021), 'Treviso':(45.667, 12.242), 'Bassano':(45.767, 11.727), 'Feltre':(46.021, 11.9), 'Belluno':(46.143, 12.216), 'Cadore':(46.425, 12.364), 'Tolmezzo':(46.4, 13.02), 'Udine':(46.069, 13.237), 'Portogruaro':(45.781, 12.84), 'Monfalcone':(45.805, 13.533), 'Capodistria':(45.548, 13.73), 'Pirano':(45.528, 13.571), 'Parenzo':(45.226, 13.595), 'Rovigno':(45.083, 13.635), 'Pola':(44.868, 13.848), 'Ravenna':(44.413, 12.201), 'Cervia':(44.262, 12.348)}
OTHERS = [(46.068, 11.121), (46.491, 11.34), (46.799, 11.934), (46.829, 12.769), (46.61, 13.856), (46.506, 13.587), (46.183, 13.733), (45.941, 13.622), (45.65, 13.777), (45.774, 14.215), (45.239, 13.94), (45.327, 14.442), (45.16, 10.798), (45.07, 11.135), (44.838, 11.621), (44.831, 12.111), (44.695, 12.182), (44.494, 11.339), (44.29, 11.88), (44.222, 12.041), (44.058, 12.565), (44.648, 10.925), (44.799, 10.326), (45.052, 9.693), (45.31, 9.501), (45.464, 9.19), (45.856, 9.397), (46.169, 9.871)]
la0, la1, lo0, lo1, s = 43.8, 47.0, 8.8, 14.8, .01; H, W = round((la1 - la0) / s), round((lo1 - lo0) / s)
mask = Image.new('L', (W, H)); d = ImageDraw.Draw(mask)
for f in json.load(open(NE))['features']:
    g = f['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        p = np.array(poly[0])[:, :2]
        if p[:, 0].max() < lo0 or p[:, 0].min() > lo1 or p[:, 1].max() < la0 or p[:, 1].min() > la1: continue
        d.polygon([((a - lo0) / s, (la1 - b) / s) for a, b in p], fill=1)
land = np.asarray(mask) > 0; la = la1 - (np.arange(H) + .5) * s; lo = lo0 + (np.arange(W) + .5) * s
near = lambda pts: np.min([np.hypot(la[:, None] - a, (lo[None] - b) * .7) for a, b in pts], 0)
f = np.where(near(VENICE.values()) < near(OTHERS), 1., -1.); f = nd.gaussian_filter(f, 5); f = nd.gaussian_filter(np.where(land, f, -1.), 1.2)
polys = [[[round(la1 - (y + .5) * s, 3), round(lo0 + (x + .5) * s, 3)] for x, y in c[::3]] for c in contourpy.contour_generator(z=np.pad(f, 1, constant_values=-1)[1:-1, 1:-1]).lines(0) if len(c) > 60]
fi = json.loads(re.match(r'.*?\]=(\{.*\});', open(R + '/3d/borders/tuscany-1500.js').read(), re.S)[1])['fi']
out = {'vn': {'n': 'שטח ונציה', 'p': polys}, 'fi': fi}
open(R + '/3d/borders/venice-1500.js', 'w').write('(window.BORDERS=window.BORDERS||{})["venice-1500"]=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'); print([len(p) for p in polys])
