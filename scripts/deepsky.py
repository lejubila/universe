"""raw/cat + raw/hyg.csv -> public/{galaxies,quasars}.{bin,txt}, systems.json, stars2.bin (motion + HIP ids). Same axes as stars.py.
Sources: https://vizier.cfa.harvard.edu/viz-bin/asu-tsv (2mrs.tsv = J/ApJS/199/26, qso.tsv = VII/289);
https://exoplanetarchive.ipac.caltech.edu/TAP/sync (exo.csv = pscomppars)."""
import csv,json,math,array,re
e=math.radians(23.4392911); CE,SE=math.cos(e),math.sin(e)
w=lambda x,y,z:(x,-SE*y+CE*z,-(CE*y+SE*z))
def unit(ra,de): a,d=math.radians(ra),math.radians(de); return math.cos(a)*math.cos(d),math.sin(a)*math.cos(d),math.sin(d)
H0,OM=67.66,.3111; CK=299792.458
N=12000; ZM=8.0; tab=[0.0]; E=lambda z:1/math.sqrt(OM*(1+z)**3+1-OM)
for i in range(N): z=ZM*i/N; h=ZM/N; tab.append(tab[-1]+h/6*(E(z)+4*E(z+h/2)+E(z+h)))
def dc(z): k=z/ZM*N; i=int(k); return CK/H0*(tab[i]+(tab[i+1]-tab[i])*(k-i))
def rows(f):
    head=None
    for l in open(f,encoding='latin1'):
        if l[0]=='#' or not l.strip(): continue
        c=l.rstrip('\n').split('\t')
        if head is None: head=c; skip=2; continue
        if skip: skip-=1; continue
        yield dict(zip(head,(s.strip() for s in c)))
named=[(10.685,41.269),(23.462,30.66),(148.888,69.065),(148.97,69.68),(201.365,-43.019),(202.47,47.195),(210.802,54.349),(189.998,-11.623),(187.706,12.391),(49.921,-19.411),(11.888,-25.288),(24.174,15.783),(227.734,5.745),(9.421,-33.716)]
cmb=unit(167.94,-6.94); a=array.array('f'); names=[]
for r in rows('raw/cat/2mrs.tsv'):
    if not r['cz']: continue
    ra,de=float(r['RAJ2000']),float(r['DEJ2000']); u=unit(ra,de)
    if any(abs(de-d)<.06 and abs(ra-q)*math.cos(math.radians(de))<.06 for q,d in named): continue
    cz=float(r['cz'])+369.8*sum(p*q for p,q in zip(u,cmb))
    if cz<600: continue
    D=dc(cz/CK); t=(r['type']+'  ')[:2].strip(); T=int(t) if re.fullmatch(r'-?\d+',t) else 99
    M=float(r['Ktmag'])-5*math.log10(D*1e5)+2.9                       # K -> roughly V
    R=min(60,max(3,10**float(r['Riso'] or 1.2)/206265*D*1000*1.35))    # kpc
    a.extend((*w(*(c*D for c in u)),M,R,float(r['b/a'] or .7),T))
    n=re.sub(r'_0*',' ',r['CAT']) if r['CAT'] else ''
    n=re.sub(r'^MESSIER ','M ',n).replace('_',' ').strip(); names.append(n if re.match(r'(NGC|IC|M|UGC|ESO|MCG|Mrk|MRK|CGCG|ARP|PGC|UGCA)',n) else '2MASX J'+r['ID'])
a.tofile(open('public/galaxies.bin','wb')); open('public/galaxies.txt','w').write('\n'.join(names)); print('galaxies',len(names),names[:4],names[20000])
q=array.array('f'); qn=[]
for i,r in enumerate(rows('raw/cat/qso.tsv')):
    z=float(r['z'] or 0)
    if i%18 or not .5<z<7.5: continue
    D=dc(z); q.extend((*w(*(c*D for c in unit(float(r['RAJ2000']),float(r['DEJ2000'])))),z)); qn.append(r['SDSS'])
q.tofile(open('public/quasars.bin','wb')); open('public/quasars.txt','w').write('\n'.join(qn)); print('quasars',len(qn),'zmax',max(q[3::4]))
# stars: motion (pc/yr) and Hipparcos number
s=array.array('f'); hip=array.array('I'); grid={}
for i,r in enumerate(csv.DictReader(open('raw/hyg.csv'))):
    far=float(r['dist'])>=100000 or r['id']=='0'; s.extend((0,0,0) if far else w(*(float(r[k]) for k in('vx','vy','vz')))); hip.append(int(r['hip'] or 0))
    ra,de=float(r['ra'])*15,float(r['dec']); grid.setdefault((int(ra*4),int((de+90)*4)),[]).append((ra,de,float(r['dist']),i))
f=open('public/stars2.bin','wb'); s.tofile(f); hip.tofile(f); f.close()
F=lambda v:float(v) if v else None; sy={}
for r in csv.DictReader(open('raw/cat/exo.csv')):
    if r['sy_dist'] and r['hostname']!='Proxima Cen': sy.setdefault(r['hostname'],[]).append(r)
out=[];miss=0
g=lambda v,n=4:None if v is None else float(f'{v:.{n}g}')
for h,ps in sy.items():
    r=ps[0]; ra,de,d=F(r['ra']),F(r['dec']),F(r['sy_dist']); best=-1; bd=.012
    for i in(-1,0,1):
        for j in(-1,0,1):
            for R,D2,ds,k in grid.get((int(ra*4)+i,int((de+90)*4)+j),()):
                x=math.hypot((R-ra)*math.cos(math.radians(de)),D2-de)
                if x<bd and (.7<ds/d<1.4): bd,best=x,k
    pl=[]
    for p in ps:
        P,A,Ms=F(p['pl_orbper']),F(p['pl_orbsmax']),F(p['st_mass']) or 1
        if P is None and A is None: continue
        if A is None: A=(Ms*(P/365.25)**2)**(1/3)
        if P is None: P=365.25*math.sqrt(A**3/Ms)
        pl.append([p['pl_name'][len(h):].strip() or p['pl_name'],g(P,6),g(A),g(F(p['pl_rade'])),g(F(p['pl_bmasse'])),g(F(p['pl_eqt']),3),int(p['disc_year']),p['discoverymethod']])
    if pl: pl.sort(key=lambda p:p[2]); out.append([h,[round(c,5) for c in w(*(c*d for c in unit(ra,de)))],g(F(r['st_teff'])),g(F(r['st_rad'])),g(F(r['st_mass'])),g(F(r['sy_vmag'])),best,pl]); miss+=best<0
json.dump(out,open('public/systems.json','w'),separators=(',',':')); print('systems',len(out),'planets',sum(len(o[7]) for o in out),'not in HYG',miss)
