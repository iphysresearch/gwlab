"""Aggregate LVK BBH mixture weights and catalog FAR. See static/events/selection.md."""
from pathlib import Path
import hashlib
import json
import sys
import h5py
import numpy as np
from scipy.integrate import cumulative_trapezoid

if not __debug__:
    raise RuntimeError('Checks require assertions')
raw, catalogs, out = map(Path, sys.argv[1:])
name = 'o1+o2+o3_bbhpop_real+semianalytic-LIGO-T2100377-v2.hdf5'
digest = hashlib.sha256((raw/name).read_bytes()).hexdigest()
assert digest == '81883c571a9fe0b30747c7bc9daca6d358fcd68ef375c7ace0b93aa9ea2e74fe'
with h5py.File(raw/name) as h:
    d = {k: v[:] for k, v in h['injections'].items()}
    generated = float(h.attrs['total_generated'])
    assert int(h.attrs['n_accepted']) == len(d['name']) == 289620
m = d['mass1_source']
q = d['mass2_source']/m
z = d['redshift']
spin = [np.sqrt(sum(d['spin'+i+j]**2 for j in 'xyz')) for i in '12']
domain = (m >= 10) & (m < 70) & (q >= .5) & (q <= 1) & (z < 1) & (spin[0] < .95) & (spin[1] < .95)
assert (z >= 0).all() and (d['sampling_pdf'] > 0).all()
# Flat LCDM and constant source-frame comoving merger rate, normalized on [0,1).
x = np.linspace(0,1,65537)
expansion = np.sqrt(.31*(1+x)**3+.69)
distance = cumulative_trapezoid(1/expansion,x,initial=0)
density = distance**2/expansion/(1+x)
density /= cumulative_trapezoid(density,x)[-1]
# Uniform mass within 5 solar mass bins, uniform q on [.5,1].
# The archived draw density uses m1,m2,z and Cartesian spin coordinates.
target = np.interp(z,x,density)/(m*.5*5)
for a in spin:
    target /= 4*np.pi*.95*a**2
w = (target/d['sampling_pdf']) * d['mixture_weight']/generated
assert np.isfinite(w[domain]).all()
far = np.min([v for k,v in d.items() if k.startswith('far_')],axis=0)
result = dict(schema='gwlab.selection/1',source='https://doi.org/10.5281/zenodo.5636816',
              file=name,sha256=digest,totalGenerated=generated,retained=len(m),
              inDomain=int(domain.sum()),runs={},catalogFAR={})
# Keep separate sums, never estimate efficiency as detected/retained.
for run in ('o1','o2','o3'):
    by_cut = result['runs'][run] = {}
    run_mask = domain & (d['name']==run.encode())
    for cut in ([.1,1,10] if run=='o3' else [9,10,11]):
        detected = run_mask & (far < cut if run=='o3' else d['optimal_snr_net'] >= cut)
        rows = []
        for left in range(10,70,5):
            u = w[detected & (m >= left) & (m < left+5)]
            rows.append([len(u),float(u.sum()),float((u**2).sum())])
        assert sum(row[0] for row in rows) == int(detected.sum())
        by_cut[str(cut)] = rows
catalog = json.loads((out/'gwtc3.json').read_text())
for release in ('2.1','3'):
    raw_json = (catalogs/('GWTC-'+release+'-confident.json')).read_bytes()
    assert hashlib.sha256(raw_json).hexdigest() == catalog['sources'][release]['sha256']
    events = json.loads(raw_json)['events']
    for e in catalog['events']:
        if e['release'] == release and e['run'].startswith('O3'):
            v = events[e['key']]['far']
            assert v >= 0
            result['catalogFAR'][e['key']] = v
assert len(result['catalogFAR']) == 79
(out/'selection36.json').write_text(json.dumps(result,separators=(',',':'),allow_nan=False)+'\n')
print('Retained',len(m),'in-domain',int(domain.sum()),'O3 FAR',len(result['catalogFAR']))
