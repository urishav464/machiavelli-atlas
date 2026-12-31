#!/usr/bin/env python3
"""Borders of Florence in 1505 and 1512, approximate, joined from the checked set tuscany-1502.
1505: Arezzo is back under Florence, Pisa still in revolt. 1512: Pisa is Florentine too (since 1509). Facts: facts/ch52.md, facts/ch53.md.
usage: python3 tools/borders/tuscany1505.py   (writes 3d/borders/tuscany-1505.js, tuscany-1512.js, and tuscany-1512r.js: 1512 with Siena and Lucca, facts/ch55.md)"""
import json, os, re
from shapely.geometry import Polygon
from shapely.ops import unary_union
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../3d/borders/')
S = json.loads(re.search(r'\]=(\{.*\});', open(R + 'tuscany-1502.js').read(), re.S)[1])
def join(ids):
    g = unary_union([Polygon(p).buffer(.008) for i in ids for p in S[i]['p'] if len(p) > 3]).buffer(-.008)
    return [[[round(a, 3), round(b, 3)] for a, b in q.exterior.coords] for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.area > .001]
def out(tag, d): open(R + tag + '.js', 'w').write('(window.BORDERS=window.BORDERS||{})["%s"]=%s;\n' % (tag, json.dumps(d, ensure_ascii=False, separators=(',', ':')))); print(tag, {k: [len(p) for p in v['p']] for k, v in d.items()})
fi = 'הרפובליקה של פירנצה'
out('tuscany-1505', {'fi': {'n': fi, 'p': join(['fi', 'ar'])}, 'pi': S['pi']})
out('tuscany-1512', {'fi': {'n': fi, 'p': join(['fi', 'ar', 'pi'])}})
out('tuscany-1512r', {'fi': {'n': fi, 'p': join(['fi', 'ar', 'pi'])}, 'si': S['si'], 'lu': S['lu']})
