"""Release GW150914 CCE h22 (r/M scaled). Source license CC0 1.0.
python nr/cce.py /path/to/athenak-tutorial-gw150914/data nr/study/cce.json
"""
from pathlib import Path
import sys,hashlib,json,h5py
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
src,dest=map(Path,sys.argv[1:])
result={'source':'https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data',
        'doi':'10.1088/1361-6382/adfffa','mode':'Y_l2_m2.dat','start':200,'license':'CC0-1.0',
        'step':.5,'series':[]}
raw=[]
for n in [128,192]:
    file=src/f'GW150914_N{n}_CCE_strain.h5'
    with h5py.File(file) as data:t,r,i=data[result['mode']][:].T
    assert np.all(np.diff(t)>0) and t[0]<200 and t[-1]>2369
    h=r+1j*i
    z=CubicSpline(t,h,extrapolate=False)
    j=np.argmax(abs(h)*(t>=200))
    peak=minimize_scalar(lambda u:-abs(z(u)),bounds=(t[j-1],t[j+1]),method='bounded',options={'xatol':1e-8}).x
    p=float(np.angle(z(peak)))
    u=np.arange(200,2369.01,.5)
    hz=z(u)
    raw.append((z,peak))
    result['series'].append(dict(nx=n,dx=2/n,peak=peak,phase=p,absPeak=float(abs(z(peak))),file=file.name,samples=len(t),limits=[t[0],t[-1]],sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
       re=np.round(hz.real,9).tolist(),im=np.round(hz.imag,9).tolist()))
(z1,p1),(z2,p2)=raw
result['atFinePeak']={'dt':p1-p2,'phase128minus192':float(np.angle(z1(p2)/z2(p2)))}
print(result['atFinePeak'])
dest.write_text(json.dumps(result,separators=(',',':'),allow_nan=False))
