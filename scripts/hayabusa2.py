# Path of Hayabusa2 round Ryugu, from JAXA's own navigation files (SPICE kernels, CC BY 4.0, https://doi.org/10.17597/isas.darts/hyb2-00600): JPL Horizons only follows the asteroid there.
# Put in raw/hyb2: spk/hyb2_hpk_20180627_20191119_v01.bsp, spk/2162173_ryugu_hpk_proximity_v01.bsp, spk/hyb2_de430.bsp (as de.bsp), fk/hyb2_hp_v01.tf, lsk/naif0012.tls. Then: pip install spiceypy && python scripts/hayabusa2.py
import spiceypy as s
D = 'raw/hyb2/'
for f in ['naif0012.tls', 'hyb2_hp_v01.tf', 'de.bsp', '2162173_ryugu_hpk_proximity_v01.bsp', 'hyb2_hpk_20180627_20191119_v01.bsp']: s.furnsh(D + f)
c = s.spkcov(D + 'hyb2_hpk_20180627_20191119_v01.bsp', -37, s.cell_double(2000)); n = 0
with open(D + 'path.txt', 'w') as o:
    for i in range(s.wncard(c)):
        a, b = s.wnfetd(c, i); t = a + 1; print(s.et2utc(a, 'C', 0), '->', s.et2utc(b, 'C', 0))
        while t < b - 1:
            q = s.spkezr('-37', t, 'J2000', 'NONE', '2162173')[0]; o.write(','.join([repr(t / 86400 + 2451545), ''] + ['%.9g' % x for x in q]) + '\n'); t += 600; n += 1
print(n, 'samples')
