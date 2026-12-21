"""Places on the surfaces -> public/names/<body>.json: [name, type, lat, lon (east), size km, dedication (English)], and on Earth also [..., Italian name or "", height m or population].
Other bodies: IAU Gazetteer of Planetary Nomenclature (USGS, public domain), raw/names/<BODY>.zip from
  https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/<BODY>_nomenclature_center_pts.zip ; lettered satellite craters are left out.
Earth: Natural Earth 10m (public domain), raw/names/ne/ from https://naciscdn.org/naturalearth/10m/ : physical/ne_10m_geography_marine_polys,
  physical/ne_10m_geography_regions_polys, physical/ne_10m_geography_regions_elevation_points, physical/ne_10m_lakes, cultural/ne_10m_populated_places.
Size is the diameter for IAU features; on Earth it is estimated from the outline, the height of peaks or the population of cities, and only ranks the labels."""
import struct,json,math,os,zipfile,io
BODIES='MERCURY VENUS MOON MARS CERES IO EUROPA GANYMEDE CALLISTO ENCELADUS RHEA TITAN IAPETUS TRITON PLUTO CHARON'.split()
OUT='public/names'; os.makedirs(OUT,exist_ok=True)

def dbf(b):
    n,hl,rl=struct.unpack('<IHH',b[4:12]); fl=[]; o=32
    while b[o]!=13: fl.append((b[o:o+11].split(b'\0')[0].decode().lower(),b[o+16])); o+=32
    rows=[]
    for i in range(n):
        r=b[hl+i*rl:hl+(i+1)*rl]; p=1; rec={}
        for k,l in fl: rec[k]=r[p:p+l].decode('utf8','replace').strip(); p+=l
        rows.append(rec)
    return rows
def shp(b):
    """Polygons: for each record the largest ring as (area in deg2 scaled by cos lat, centroid lon, lat)."""
    o=100; out=[]
    while o<len(b):
        _,cl=struct.unpack('>ii',b[o:o+8]); r=b[o+8:o+8+cl*2]; o+=8+cl*2; t=struct.unpack('<i',r[:4])[0]
        if t==0: out.append(None); continue
        np_,npt=struct.unpack('<ii',r[36:44]); parts=list(struct.unpack(f'<{np_}i',r[44:44+4*np_]))+[npt]; pts=struct.unpack(f'<{npt*2}d',r[44+4*np_:44+4*np_+16*npt]); best=(0,0,0)
        for a,z in zip(parts,parts[1:]):
            A=cx=cy=0
            for i in range(a,z-1):
                x0,y0,x1,y1=pts[2*i],pts[2*i+1],pts[2*i+2],pts[2*i+3]; c=x0*y1-x1*y0; A+=c; cx+=(x0+x1)*c; cy+=(y0+y1)*c
            if abs(A)>abs(best[0]): best=(A,cx/(3*A),cy/(3*A))
        A,x,y=best; out.append((abs(A)/2*math.cos(math.radians(y)),x,y))
    return out
r1=lambda v:round(v,2)
# sizes for features without a diameter; landing sites are tiny but worth a label
DEFAULT={'RE':1500,'TA':1500,'AL':600,'LG':600,'PL':800,'PM':500,'CH':200,'MA':150,'FA':60,'PE':60,'ER':60,'PU':60,'ST':20}

total=0
for B in BODIES:
    z=zipfile.ZipFile(f'raw/names/{B}.zip'); rows=dbf(z.read(f'{B}_nomenclature_center_pts.dbf')); out=[]
    for r in rows:
        if r['code']=='SF' or not r['approval'].startswith('Adopted'): continue
        d=float(r['diameter'] or 0) or DEFAULT.get(r['code'],40); d=max(d,.05,20 if r['code']=='ST' else 0); lon=float(r['center_lon']); lon=lon-360 if lon>180 else lon
        out.append([r['clean_name'],r['code'],r1(float(r['center_lat'])),r1(lon),round(d,2 if d<1 else 1),r['origin'].strip()])
    out.sort(key=lambda p:-p[4]); json.dump(out,open(f'{OUT}/{B.lower()}.json','w'),separators=(',',':'),ensure_ascii=False); total+=len(out); print(B.lower(),len(out))

N='raw/names/ne/ne_10m_'; earth=[]
def add(it,en,t,lat,lon,d,x=0):
    en=en.strip(); it=(it or en).strip(); it=it[:1].upper()+it[1:]
    if en: earth.append([en,t,r1(lat),r1(lon),max(30,round(d)),'',it if it!=en else '',round(x)])
km=lambda A:math.sqrt(A)*111.2
MARINE={'ocean':'oc','sea':'se','gulf':'gu','bay':'gu','strait':'st','channel':'st','sound':'st','fjord':'gu','lagoon':'la','inlet':'gu'}
for r,g in zip(dbf(open(N+'geography_marine_polys.dbf','rb').read()),shp(open(N+'geography_marine_polys.shp','rb').read())):
    t=MARINE.get(r['featurecla'])
    if t and g: add(r['name_it'],r['name_en'] or r['name'],t,g[2],g[1],km(g[0])*(3 if t=='oc' else 1))
REG={'Range/mtn':'mt','Desert':'de','Plateau':'pl','Plain':'pl','Lowland':'pl','Basin':'ba','Peninsula':'pe','Pen/cape':'pe','Island':'is','Island group':'is','Continent':'co','Delta':'dl','Tundra':'pl','Valley':'va','Wetlands':'pl','Geoarea':'rg'}
for r,g in zip(dbf(open(N+'geography_regions_polys.dbf','rb').read()),shp(open(N+'geography_regions_polys.shp','rb').read())):
    t=REG.get(r['featurecla']); d=g and km(g[0])
    if t and g and (t not in ('is','pe') or d>150): add(r['name_it'],r['name_en'] or r['name'],t,g[2],g[1],d*(4 if t=='co' else 1))
for r in dbf(open(N+'geography_regions_elevation_points.dbf','rb').read()):
    if r['featurecla'] in ('mountain','depression') and r['name']: h=float(r['elevation'] or 0); add(r['name_it'],r['name_en'] or r['name'],'pk' if r['featurecla']=='mountain' else 'dp',float(r['lat_y']),float(r['long_x']),60+abs(h)/25,h)
for r,g in zip(dbf(open(N+'lakes.dbf','rb').read()),shp(open(N+'lakes.shp','rb').read())):
    it=r['name_it']; it=it if not it or it.lower().startswith('lag') else 'Lago '+it
    if g and r['name'] and r['featurecla']!='Reservoir' and float(r['scalerank'])<=7 and km(g[0])>30: add(it,r['name'],'la',g[2],g[1],km(g[0])*1.5)
for r in dbf(open(N+'populated_places.dbf','rb').read()):
    pop=float(r['pop_max'] or 0); cap=r['adm0cap']=='1'
    if cap or pop>=2e6 or r['featurecla']=='Scientific station' and float(r['scalerank'])<=6: add(r['name_it'],r['name_en'] or r['name'],'cc' if cap else 'sb' if r['featurecla']=='Scientific station' else 'ci',float(r['latitude']),float(r['longitude']),40+30*math.sqrt(pop/1e6),pop)
seen=set(); earth=[p for p in sorted(earth,key=lambda p:-p[4]) if not (p[0],p[1]) in seen and not seen.add((p[0],p[1]))]
json.dump(earth,open(f'{OUT}/earth.json','w'),separators=(',',':'),ensure_ascii=False); print('earth',len(earth),'total',total+len(earth))
