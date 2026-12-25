"""raw/sky/modern_iau_index.json + raw/hyg.csv + src/data/deep.ts -> src/data/figures.ts: the figures of the constellations as star numbers in public/stars.bin.
Source: https://raw.githubusercontent.com/Stellarium/stellarium/master/skycultures/modern_iau/index.json (CC BY-SA 4.0; figures by Sky & Telescope and the IAU).
HYG has no distance for ten of these stars. PLX: parallaxes in mas from the new Hipparcos reduction and Gaia DR3 (ESA Gaia archive), averaged by their errors; GUESS: distances in pc
for the three without a usable parallax, from their brightness (Beta Phe, Mu Sgr) or from the cluster around them (Mu Cep, Davies & Beasor 2020)."""
import csv,json,math,re
PLX={54463:(.52,.17,.223,.100),31216:(.83,.46,1.216,.111),37677:(.59,.17,.973,.163),33152:(.22,.43,1.287,.121),54751:(-.02,.30,.393,.088),56243:(.57,.32,.325,.073),22783:(.52,.19,.592,.133)}
GUESS={5165:60,89341:1000,107259:940}
rows=list(csv.DictReader(open('raw/hyg.csv'))); ix={int(r['hip']):i for i,r in enumerate(rows) if r['hip']}
ix[55203]=next(i for i,r in enumerate(rows) if r['proper']=='Alula Australis')   # a double star, listed in HYG without its Hipparcos number
fig={}; far={}
for c in json.load(open('raw/sky/modern_iau_index.json'))['constellations']:
    fig[c['id'].split()[-1]]=[[ix[h] for h in l] for l in c['lines']]
    for h in {h for l in c['lines'] for h in l}:
        if float(rows[ix[h]]['dist'])<100000: continue
        if h in GUESS: far[ix[h]]=GUESS[h]; continue
        a,ea,b,eb=PLX[h]; p=(a/ea**2+b/eb**2)/(1/ea**2+1/eb**2); far[ix[h]]=round(1000/p/10)*10
assert len(fig)==88
# constellation of every nebula, galaxy and black hole of the app: that of the nearest catalogued stars
U=lambda ra,de:(math.cos(ra)*math.cos(de),math.sin(ra)*math.cos(de),math.sin(de)); R=math.radians
S=[(U(R(float(r['ra'])*15),R(float(r['dec']))),r['con']) for r in rows if r['con']]; deep={}
for i,ra,de in re.findall(r"^  \['(\w+)', '(?:galaxy|nebula|hole)', .*?, (-?[\d.]+), (-?[\d.]+), ",open('src/data/deep.ts').read(),re.M):
    if i=='milkyway': continue
    u=U(R(float(ra)),R(float(de))); n=sorted(S,key=lambda s:-sum(a*b for a,b in zip(u,s[0])))[:5]; k=[x[1] for x in n]; con=max(set(k),key=k.count); deep[i]=con; print(i,con,k)
o=open('src/data/figures.ts','w'); o.write('// Made by scripts/constellations.py\n/** Broken lines of each figure, as star numbers in stars.bin. */\nexport const FIGURES: Record<string, number[][]> = '+json.dumps(fig,separators=(',',':')).replace('],"','],\n"')+'\n')
o.write('/** Stars without a distance in the catalogue: a rough one, in parsecs. */\nexport const FAR: Record<number, number> = '+json.dumps(far,separators=(',',':'))+'\n')
o.write('/** Constellation of the objects of the deep sky. */\nexport const DEEP_CON: Record<string, string> = '+json.dumps(deep,separators=(',',':'))+'\n'); print(far)
# the official borders (Delporte 1930), arcs of right ascension and declination of 1875; + means eastwards or northwards, the first constellation lies on the right: south of a parallel, east of a meridian
H=lambda s:round(sum(abs(float(x))/60**i for i,x in enumerate(s.split(':'))),5); sg=lambda s:-H(s) if s[0]=='-' else H(s); N={k.upper():k for k in fig}; B=[]
for l in json.load(open('raw/sky/modern_iau_index.json'))['edges']:
    _,k,a,d,b,e,p,q=l.split(); a,b,d,e=H(a),H(b),sg(d),sg(e); assert k in('P+','M+') and (d==e if k=='P+' else a==b and e>d),l
    if k=='P+' and b<=a: b+=24
    assert b-a<14,l; B.append([a,d,round(b,5),e,N[p[:3]],N[q[:3]]])
o=open('src/data/borders.ts','w'); o.write('// Made by scripts/constellations.py\n/** Borders of the constellations: hours and degrees of 1875 from one end to the other, then who lies south or east and who north or west. */\nexport const BORDERS: [number, number, number, number, string, string][] = '+json.dumps(B,separators=(',',':')).replace('],[','],\n[')+'\n'); print('borders',len(B))
