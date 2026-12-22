#!/usr/bin/env python3
"""Borders for 217 BC, approximate: the peninsula (Rome and its allies) and the land of Capua inside it.
Coast: Natural Earth 10m. North line: from the coast by Pisae to Ariminum. Facts: facts/ch47.md, claims 13-15.
usage: python3 tools/borders/italy217.py   (writes 3d/borders/italy-217.js)"""
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); NE = os.path.expanduser(os.environ.get('ATLAS_CACHE', '~/.atlas-cache')) + '/world3d/ne/ne_10m_land.json'
def inside(p):
    lon, lat = p
    return lat < 43.75 + (lon - 9) * .1 and lon < 13.2 + (45 - lat) * 1.2 and lon > 9.6 and lat > 37.8
best = []
for f in json.load(open(NE))['features']:
    g = f['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        ring = poly[0][:-1]
        if not any(inside(p) for p in ring): continue
        start = next((i for i, p in enumerate(ring) if not inside(p)), 0); run = []
        for p in ring[start:] + ring[:start + 1]:
            if inside(p): run.append(p)
            else:
                if len(run) > len(best): best = run
                run = []
        if len(run) > len(best): best = run
out = [best[0]]
for p in best[1:]:
    if abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1]) > .02: out.append(p)
rome = [[round(b, 3), round(a, 3)] for a, b in out]
capua = [[41.13, 14.08], [41.115, 14.15], [41.12, 14.21], [41.135, 14.28], [41.10, 14.36], [41.05, 14.42], [40.985, 14.40], [40.94, 14.30], [40.935, 14.20], [40.97, 14.10], [41.04, 14.05]]
data = {'rm': {'n': 'רומא ובעלות הברית שלה', 'p': [rome, capua]}, 'cp': {'n': 'קפואה', 'p': [capua]}}
open(os.path.join(R, '3d/borders/italy-217.js'), 'w').write('(window.BORDERS=window.BORDERS||{})["italy-217"]=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(rome), rome[0], rome[-1], min(p[0] for p in rome))
