"""Independently check conditioned strain, mixture moments and fit maxima."""
from fractions import Fraction
from hashlib import sha256
from pathlib import Path
import json
import runpy
import subprocess
import sys

import h5py
import numpy as np
from scipy.integrate import quad, cumulative_trapezoid
from scipy.optimize import minimize_scalar

if not __debug__:
    raise RuntimeError('Audit requires assertions')
here = Path(__file__).resolve().parent
raw = Path(sys.argv[1])
static = here.parent/'static/events'
events = json.loads((static/'gwtc3.json').read_text())['events']
reference = runpy.run_path(str(here/'gwtc35-audit.py'))['reference']
sources = json.loads((here/'gwtc36-inputs.json').read_text())
residuals = []
for e in events:
    if e['name'] not in sources:
        continue
    record = e['strain']
    exported = json.loads((static/'records'/(e['name']+'.json')).read_text())
    for site,meta in record['files'].items():
        assert meta == sources[e['name']][site]
        path = raw/meta.get('file',meta['url'].split('/')[-1])
        with h5py.File(path) as h:
            if record.get('gwpy'):
                blocks = h['Strain'][:].reshape(1032,4096)
                begin = float(h['Strain'].attrs['x0']) + meta['offset']
                x = (blocks[-32:] if meta['offset'] else blocks[:32]).astype('<f8').ravel()
                assert sha256(x.tobytes()).hexdigest()==meta['sha256']
                single = 5 if meta['offset'] else 9
            else:
                assert sha256(path.read_bytes()).hexdigest()==meta['sha256']
                x = h['strain/Strain'][:]
                begin = int(h['meta/GPSstart'][()])
                single = None
            k = round((Fraction(e['gps'])-Fraction(begin))*4096)
            assert k == record['zero']-record.get('phase',0)
        ref = reference(x,k,single)
        delta = {key: float(max(abs(exported['streams'][site][key]-a))/max(abs(a))) for key,a in ref.items()}
        assert max(delta.values())<1e-6, (e['name'],site,delta)
        residuals.append(dict(event=e['name'],site=site,relative_sup_error=delta))
assert len(residuals)==12

# Re-evaluate the injection aggregates on a four-times-denser cosmology grid,
# with an adaptive quadrature normalization and alternate bin accumulation.
summary = json.loads((static/'selection36.json').read_text())
E = lambda z: np.sqrt(.31*(1+z)**3+.69)
radius = lambda z: quad(lambda x:1/E(x),0,z)[0]
norm = quad(lambda z:radius(z)**2/E(z)/(1+z),0,1)[0]
zgrid = np.linspace(0,1,262145)
with h5py.File(raw/summary['file']) as h:
    d = {k:v[:] for k,v in h['injections'].items()}
    generated = h.attrs['total_generated']
m = d['mass1_source']
n = d['mass2_source']
z = d['redshift']
r = np.interp(z,zgrid,cumulative_trapezoid(1/E(zgrid),zgrid,initial=0))
spin = [np.linalg.norm([d['spin'+i+j] for j in 'xyz'],axis=0) for i in '12']
domain = (m>=10)&(m<70)&(n>=m*.5)&(n<=m)&(z<1)&(np.maximum(*spin)<.95)
density = r*r/(E(z)*(1+z)*norm)/(5*(m-.5*m))/(4*np.pi*.95*spin[0]*spin[1])**2
weights = density*d['mixture_weight']/(d['sampling_pdf']*generated)
far = np.minimum.reduce([v for k,v in d.items() if k.startswith('far_')])
edges = np.arange(10,71,5)
js = json.loads(subprocess.check_output(['node',str(here/'selection36-model.cjs')]))
moments = []
for row in js['results']:
    early,late = row['early'],row['late']
    use = domain & np.where(d['name']==b'o3',far<late,d['optimal_snr_net']>=early)
    assert int(use.sum())==row['recovered']
    stored = sum(np.array(summary['runs'][k][str(cut)]) for k,cut in [('o1',early),('o2',early),('o3',late)])
    for j in [0,1,2]:
        totals = np.histogram(m[use],edges,weights=weights[use]**j)[0]
        error = float(max(abs(totals/stored[:,j]-1)))
        assert error<5e-7
        moments.append(error)
    selected = []
    for e in events:
        a,b,_,_,_,snr,red = [field[0] for field in e['fields']]
        eligible = snr>=early if e['run'] in ('O1','O2') else summary['catalogFAR'][e['key']]<late
        if eligible and a>=10 and a<70 and b>=a*.5 and red<1:
            selected.append(a)
    counts = np.histogram(selected,edges)[0]
    assert sum(counts)==row['count']
    for k in ['naive','folded']:
        def nll(alpha):
            p = np.array([quad(lambda u:u**(-alpha),lo,lo+5)[0] for lo in edges[:-1]])
            if k=='folded':
                p *= stored[:,1]
            return -np.dot(counts,np.log(p/p.sum()))
        optimum = minimize_scalar(nll,method='bounded',bounds=(-4,6))
        assert optimum.success and abs(optimum.x-row[k])<.0051
print(json.dumps(dict(passed=True,streams=residuals,moment_checks=len(moments)*12,
                      maximum_relative_error=max(moments),fits=18),indent=2))
