"""raw/geonames -> public/names/cities.bin (gzip): towns to choose from in tonight's sky, largest first, one per line: name, Italian name if different, country, province or state, latitude, longitude.
World: over 15,000 people. Italy: every place in the list of those over 500. Source: https://download.geonames.org/export/dump/ (CC BY 4.0): cities15000.zip, cities500.zip, alternateNamesV2.zip."""
import zipfile,io,gzip,re
G='raw/geonames/'; rd=lambda z,f:io.TextIOWrapper(zipfile.ZipFile(G+z).open(f),encoding='utf8',newline='\n')
P={}
for f in('cities15000','cities500'):
    for l in rd(f+'.zip',f+'.txt'):
        r=l.rstrip('\n').split('\t')
        if r[7] in('PPLX','PPLQ','PPLH','PPLW','PPLCH') or f=='cities500' and r[8]!='IT': continue   # no city districts, no abandoned places
        P[r[0]]=r
it={}
for l in rd('alternateNamesV2.zip','alternateNamesV2.txt'):
    r=l.rstrip('\n').split('\t')
    if r[2]!='it' or r[1] not in P or r[6]=='1' or r[7]=='1': continue   # neither colloquial nor historic
    k=(r[4]!='1',r[5]=='1'); 
    if r[1] not in it or k<it[r[1]][0]: it[r[1]]=(k,r[3])
out=[]
for i,r in sorted(P.items(),key=lambda x:-int(x[1][14] or 0)):
    n=r[1]; t=it[i][1] if i in it else ''
    adm=r[11] if r[8]=='IT' else r[10] if r[8] in('US','CA','AU') and re.fullmatch('[A-Z]{2}',r[10]) else ''
    out.append('\t'.join((n,'' if t==n else t,r[8],adm,f'{float(r[4]):.2f}',f'{float(r[5]):.2f}')))
b='\n'.join(out).encode(); open('public/names/cities.bin','wb').write(gzip.compress(b,9,mtime=0)); print(len(out),len(b),len(gzip.compress(b,9)))
for q in('Torino','Firenze','Parigi','Monaco di Baviera','Londra','New York','Siracusa','Bergamo','Pechino'): print([x for x in out if q in x.split('\t')[:2]][:3])
