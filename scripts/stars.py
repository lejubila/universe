"""HYG v4.1 -> public/stars.bin (float32 x,y,z[pc], absmag, B-V) + public/stars.json (named stars).
Axes: x = vernal equinox, y = ecliptic north, z = -(ecliptic y); same frame as the renderer."""
import csv,json,array,math
e=math.radians(23.4392911); c,s=math.cos(e),math.sin(e)
a=array.array('f'); named=[]
for r in csv.DictReader(open('raw/hyg.csv')):
    x,y,z=(float(r[k]) for k in 'xyz')
    if r['id']=='0': x=y=z=0.0
    p=(x, -s*y+c*z, -(c*y+s*z)); ci=float(r['ci'] or .65)
    if r['proper'] and r['id']!='0':
        named.append(dict(i=len(a)//5,n=r['proper'],p=[round(v,7) for v in p],m=float(r['mag']),M=float(r['absmag']),bv=ci,s=r['spect'],c=r['con'],
                          far=float(r['dist'])>=100000))
    a.extend((*p,float(r['absmag']),ci))
a.tofile(open('public/stars.bin','wb')); named=[n for n in named if not n.pop('far')]
json.dump(named,open('public/stars.json','w'),separators=(',',':')); print(len(a)//5,len(named))
