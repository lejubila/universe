#!/usr/bin/env python3
"""Asteroid and Kuiper belts from the JPL Small-Body Database: public/belts.bin (orbits) and public/belts.txt (names).
Inside Jupiter's orbit and among its Trojans: every object brighter than H 13.5 (about 8 km and more). Beyond: every object followed for over a year.
Usage: python3 scripts/belts.py [cache folder]"""
import json, math, os, struct, sys, time, urllib.parse, urllib.request
API, EPOCH, HERE = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api', 2461200.5, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cache = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw', 'belts'); os.makedirs(cache, exist_ok=True)
FIELDS = 'pdes,name,class,epoch,a,e,i,om,w,ma,H,diameter'
def ask(name, classes, cond):
    p = os.path.join(cache, name + '.json')
    if not os.path.exists(p):
        q = urllib.parse.urlencode({'fields': FIELDS, 'sb-class': classes, 'sb-cdata': json.dumps({'AND': cond}), 'sb-kind': 'a'})
        with urllib.request.urlopen(urllib.request.Request(API + '?' + q, headers={'User-Agent': 'data-prep/1.0'}), timeout=300) as r: open(p, 'wb').write(r.read())
        time.sleep(1)
    d = json.load(open(p)); assert d['fields'] == FIELDS.split(','); assert int(d['count']) == len(d['data']); return d['data']
rows = ask('inner', 'IEO,ATE,APO,AMO,MCA,IMB,MBA,OMB,TJN,AST', ['H|LT|13.5']) + ask('outer', 'TNO,CEN', ['data_arc|GT|365'])
OWN = {'1', '4', '433', '134340', '136199', '136108', '136472', '486958', '101955', '162173'}  # drawn by the app as bodies of their own
# Measured sizes the database lacks, km: Pal et al. 2012 (Sedna), Kiss et al. 2019 (Gonggong), Fornasier et al. 2013 (Orcus), Kiss et al. 2024 (Quaoar), Santos-Sanz et al. 2022 (Huya), Souami et al. 2020 (Varda), Rommel et al. 2023 (Mani)
SIZES = {'90377': 995, '225088': 1230, '90482': 958, '50000': 1090, '38628': 411, '174567': 740, '307261': 797}
# groups: 0 main belt, 1 Jupiter's Trojans, 2 classical Kuiper belt, 3 plutinos, 4 scattered and detached, 5 centaurs, 6 crossing the inner planets
def group(c, a, e):
    if c == 'TJN': return 1
    if c == 'CEN': return 5
    if c == 'TNO': return 3 if 39 < a < 39.9 else 2 if 40 <= a < 48.5 and e < .24 else 4
    return 0 if c in ('IMB', 'MBA', 'OMB') or c == 'AST' else 6
out = []
for d, name, c, ep, a, e, i, om, w, ma, H, dm in rows:
    if d in OWN or not a or not H or ma is None: continue
    a, e = float(a), float(e)
    if not 0 <= e < .995 or a <= 0: continue
    n = 360 / (365.256898 * a ** 1.5); M = (float(ma) + n * (EPOCH - float(ep))) % 360
    out.append((group(c, a, e), float(H), a, e, float(i), float(om) % 360, float(w) % 360, M, min(1300, float(dm)) if dm else SIZES.get(d, 0), d + (' ' + name if name else '')))
out.sort(key=lambda r: (r[0], r[1])); N = len(out); col = lambda k: [r[k] for r in out]; u16 = lambda v: struct.pack('<%dH' % N, *(min(65535, round(x)) for x in v)); ang = lambda k: struct.pack('<%dH' % N, *(round(x / 360 * 65536) % 65536 for x in col(k)))
b = struct.pack('<If', N, EPOCH - 2451545) + struct.pack('<%df' % N, *col(2)) + u16(x * 65535 for x in col(3)) + ang(4) + ang(5) + ang(6) + ang(7) + u16(x * 50 for x in col(8)) + bytes(max(0, min(255, round((x + 2) * 12))) for x in col(1)) + bytes(col(0))
open(os.path.join(HERE, 'public', 'belts.bin'), 'wb').write(b); open(os.path.join(HERE, 'public', 'belts.txt'), 'w').write('\n'.join(col(9)))
print(N, len(b), [col(0).count(g) for g in range(7)], 'measured', sum(1 for x in col(8) if x))
